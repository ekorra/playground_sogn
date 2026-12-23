import { SOGNDAL_BBOX, isWithinBbox, type BoundingBox } from "@/config/sogndal";
import {
  VEGVESEN_ATTRIBUTION,
  VEGVESEN_CACHE_TTL_MS,
  VEGVESEN_WEATHER_COLLECTION,
  VEGVESEN_WEATHER_PAGE_LIMIT,
  VEGVESEN_WEATHER_STALE_AFTER_MS,
  formatPrecipitationType,
  formatRoadNumber,
  formatWindBearingToCompass,
} from "@/config/vegvesen";
import type { CacheStatus } from "@/lib/avalanche/varsom";
import { MemoryCache } from "@/lib/cache";
import {
  cleanString,
  computeAgeMinutes,
  extractPointCoordinates,
  fetchOgcFeatureCollection,
  isRecord,
  parseVegvesenTimestamp,
  toFiniteNumber,
} from "@/lib/vegvesen/ogc";
import type {
  VegvesenWeatherFeature,
  VegvesenWeatherResponse,
  VegvesenWeatherStation,
  WeatherFreshness,
} from "@/types/vegvesen";

const FRESHNESS_SORT_RANK: Record<WeatherFreshness, number> = {
  fresh: 0,
  unknown: 1,
  stale: 2,
};

export const vegvesenWeatherCache = new MemoryCache<VegvesenWeatherResponse>();

export function clearVegvesenWeatherCache(): void {
  vegvesenWeatherCache.clear();
}

/**
 * Vurderer ferskhet for en vegværmåling mot `nowMs`.
 */
export function evaluateWeatherFreshness(
  measuredAt: string | null,
  nowMs: number,
): WeatherFreshness {
  if (!measuredAt) return "unknown";
  const parsedMs = Date.parse(measuredAt);
  if (!Number.isFinite(parsedMs)) return "unknown";
  if (nowMs - parsedMs > VEGVESEN_WEATHER_STALE_AFTER_MS) {
    return "stale";
  }
  return "fresh";
}

/**
 * Normaliserer én GeoJSON-feature fra `datex_3_1:WeatherSimple_v2`.
 * Bevarer `0` og negative tall uendret (f.eks. `0 °C`, `-4.5 °C`, `0 m/s`, `0 mm/t`).
 */
export function normalizeVegvesenWeatherFeature(
  raw: unknown,
  nowMs: number,
  bbox: BoundingBox = SOGNDAL_BBOX,
): VegvesenWeatherFeature | null {
  if (!isRecord(raw) || raw.type !== "Feature") return null;
  const props = raw.properties;
  if (!isRecord(props)) return null;

  const coords = extractPointCoordinates(raw.geometry);
  if (!coords || !isWithinBbox(coords.lon, coords.lat, bbox)) {
    return null;
  }

  const stationId = cleanString(props.REFERENCE_ID) ?? cleanString(props.RECORD_ID);
  if (!stationId) return null;

  const measuredAt = parseVegvesenTimestamp(props.MEASUREMENT_TIME);
  const freshness = evaluateWeatherFreshness(measuredAt, nowMs);
  const ageMinutes = computeAgeMinutes(measuredAt, nowMs);

  const roadNumber = cleanString(props.ROAD_NUMBER);
  const windDirectionDeg = toFiniteNumber(props.WIND_DIRECTION_BEARING);
  const windDirectionLabel =
    formatWindBearingToCompass(windDirectionDeg) ??
    cleanString(props.WIND_DIRECTION_COMPASS);

  const station: VegvesenWeatherStation = {
    id: stationId,
    name: cleanString(props.LOCATION_DESCRIPTION) ?? `Vegværstasjon ${stationId}`,
    roadNumber,
    roadLabel: formatRoadNumber(roadNumber),
    county: cleanString(props.COUNTY),
    lat: Math.round(coords.lat * 1e6) / 1e6,
    lon: Math.round(coords.lon * 1e6) / 1e6,
    measuredAt,
    freshness,
    ageMinutes,
    airTemperatureC: toFiniteNumber(props.AIR_TEMPERATURE),
    roadSurfaceTemperatureC: toFiniteNumber(props.ROAD_SURFACE_TEMPERATURE),
    windSpeedMs: toFiniteNumber(props.WIND_SPEED),
    maxWindSpeedMs: toFiniteNumber(props.MAXIMUM_WIND_SPEED),
    windDirectionDeg,
    windDirectionLabel,
    precipitationIntensityMmH: toFiniteNumber(props.PRECIPITATION_INTENSITY),
    precipitationType: formatPrecipitationType(cleanString(props.PRECIPITATION_TYPE)),
    relativeHumidityPct: toFiniteNumber(props.RELATIVE_HUMIDITY),
    dewPointC: toFiniteNumber(props.DEW_POINT_TEMPERATURE),
    // Statens vegvesen leverer DEPTH_OF_SNOW i millimeter (ikke meter).
    snowDepthMm: toFiniteNumber(props.DEPTH_OF_SNOW),
    visibilityM: toFiniteNumber(props.MINIMUM_VISIBILITY_DISTANCE),
    attribution: VEGVESEN_ATTRIBUTION,
  };

  return {
    type: "Feature",
    id: stationId,
    geometry: {
      type: "Point",
      coordinates: [station.lon, station.lat],
    },
    properties: station,
  };
}

function summarizeWeatherFeatures(
  features: readonly VegvesenWeatherFeature[],
  fetchedAt: string,
  stale: boolean,
  bbox: BoundingBox,
): VegvesenWeatherResponse {
  let freshCount = 0;
  let staleCount = 0;

  for (const feature of features) {
    if (feature.properties.freshness === "fresh") {
      freshCount += 1;
    } else if (feature.properties.freshness === "stale") {
      staleCount += 1;
    }
  }

  return {
    type: "FeatureCollection",
    features,
    meta: {
      totalCount: features.length,
      freshCount,
      staleCount,
      fetchedAt,
      stale,
      bbox,
      attribution: VEGVESEN_ATTRIBUTION,
    },
  };
}

/**
 * Normaliserer, dedupliserer og sorterer vegværstasjoner (ferske først, deretter navn).
 */
export function normalizeVegvesenWeatherResponse(
  rawFeatures: readonly unknown[],
  now: Date = new Date(),
  bbox: BoundingBox = SOGNDAL_BBOX,
): VegvesenWeatherResponse {
  const nowMs = now.getTime();
  const byId = new Map<string, VegvesenWeatherFeature>();

  for (const rawFeature of rawFeatures) {
    const normalized = normalizeVegvesenWeatherFeature(rawFeature, nowMs, bbox);
    if (!normalized) continue;
    if (!byId.has(normalized.id)) {
      byId.set(normalized.id, normalized);
    }
  }

  const sorted = [...byId.values()].sort((a, b) => {
    const freshDiff =
      FRESHNESS_SORT_RANK[a.properties.freshness] -
      FRESHNESS_SORT_RANK[b.properties.freshness];
    if (freshDiff !== 0) return freshDiff;

    const nameDiff = a.properties.name.localeCompare(b.properties.name, "nb-NO");
    if (nameDiff !== 0) return nameDiff;

    return a.id.localeCompare(b.id, "nb-NO");
  });

  return summarizeWeatherFeatures(sorted, now.toISOString(), false, bbox);
}

function refreshWeatherResponse(
  cached: VegvesenWeatherResponse,
  nowMs: number,
  stale: boolean,
): VegvesenWeatherResponse {
  const refreshed = cached.features.map((feature) => {
    const measuredAt = feature.properties.measuredAt;
    const freshness = evaluateWeatherFreshness(measuredAt, nowMs);
    const ageMinutes = computeAgeMinutes(measuredAt, nowMs);
    return {
      ...feature,
      properties: {
        ...feature.properties,
        freshness,
        ageMinutes,
      },
    };
  });

  return summarizeWeatherFeatures(
    refreshed,
    cached.meta.fetchedAt,
    stale,
    cached.meta.bbox,
  );
}

/**
 * Henter og cacher vegværstasjoner fra Statens vegvesen (5 min TTL) med stale-fallback.
 */
export async function fetchVegvesenWeather(
  now: Date = new Date(),
  bbox: BoundingBox = SOGNDAL_BBOX,
): Promise<{ readonly data: VegvesenWeatherResponse; readonly cacheStatus: CacheStatus }> {
  const nowMs = now.getTime();
  const cacheKey = "sogndal:weather";
  const cached = vegvesenWeatherCache.get(cacheKey, nowMs);

  if (cached && !cached.stale) {
    return {
      data: refreshWeatherResponse(cached.value, nowMs, false),
      cacheStatus: "HIT",
    };
  }

  try {
    const rawFeatures = await fetchOgcFeatureCollection(
      VEGVESEN_WEATHER_COLLECTION,
      bbox,
      VEGVESEN_WEATHER_PAGE_LIMIT,
    );
    const normalized = normalizeVegvesenWeatherResponse(rawFeatures, now, bbox);
    vegvesenWeatherCache.set(cacheKey, normalized, VEGVESEN_CACHE_TTL_MS, nowMs);

    return {
      data: normalized,
      cacheStatus: "MISS",
    };
  } catch (error) {
    if (cached) {
      return {
        data: refreshWeatherResponse(cached.value, nowMs, true),
        cacheStatus: "STALE",
      };
    }
    throw error;
  }
}
