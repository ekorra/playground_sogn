import { SOGNDAL_BBOX, type BoundingBox } from "@/config/sogndal";
import { MemoryCache } from "@/lib/cache";
import { resolveMetUserAgent } from "@/lib/weather/met";
import type { StationsApiResponse, WeatherStationObservation } from "@/types/weather";

export const FROST_BASE_URL = "https://frost.met.no";
export const FROST_ATTRIBUTION = "Måledata fra MET Norway Frost API";
export const FROST_SOURCES_CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 timer
export const FROST_OBSERVATIONS_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutter
const FROST_TIMEOUT_MS = 8000;
const MAX_BBOX_SPAN_DEG = 4.0;

const FROST_ELEMENTS = [
  "air_temperature",
  "wind_speed",
  "wind_from_direction",
  "max(wind_speed_of_gust PT1H)",
  "surface_snow_thickness",
  "sum(precipitation_amount PT1H)",
] as const;

export interface FrostSourceMeta {
  readonly id: string;
  readonly name: string;
  readonly lat: number;
  readonly lon: number;
  readonly elevationM: number | null;
}

interface FrostSourcesPayload {
  data?: Array<{
    id?: string;
    name?: string;
    masl?: number | null;
    geometry?: {
      coordinates?: number[];
    };
  }>;
}

interface FrostObservationsPayload {
  data?: Array<{
    sourceId?: string;
    referenceTime?: string;
    observations?: Array<{
      elementId?: string;
      value?: number;
      timeSeriesId?: number;
    }>;
  }>;
}

export interface StationsFetchResult {
  readonly data: StationsApiResponse;
  readonly cacheStatus: "HIT" | "MISS" | "STALE" | "UNCONFIGURED";
}

const sourcesCache = new MemoryCache<readonly FrostSourceMeta[]>();
const observationsCache = new MemoryCache<StationsApiResponse>();

export function clearFrostCaches(): void {
  sourcesCache.clear();
  observationsCache.clear();
}

/**
 * Validerer valgfri `bbox`-parameter (`minLon,minLat,maxLon,maxLat`) med maks 4.0° spenn.
 */
export function parseBboxParam(
  raw: string | null,
): { ok: true; value: BoundingBox } | { ok: false; error: string } {
  if (raw === null) {
    return { ok: true, value: SOGNDAL_BBOX };
  }

  const parts = raw.split(",").map((part) => part.trim());
  if (parts.length !== 4 || parts.some((part) => part === "")) {
    return {
      ok: false,
      error: "Ugyldig bbox (forventer minLon,minLat,maxLon,maxLat).",
    };
  }

  const [minLon, minLat, maxLon, maxLat] = parts.map(Number);
  if (
    !Number.isFinite(minLon) ||
    !Number.isFinite(minLat) ||
    !Number.isFinite(maxLon) ||
    !Number.isFinite(maxLat)
  ) {
    return { ok: false, error: "Ugyldig bbox (alle koordinater må være tall)." };
  }

  if (minLon < -180 || maxLon > 180 || minLat < -85 || maxLat > 85) {
    return { ok: false, error: "Ugyldig bbox (koordinater utenfor gyldig område)." };
  }

  if (minLon >= maxLon || minLat >= maxLat) {
    return { ok: false, error: "Ugyldig bbox (min må være mindre enn max)." };
  }

  if (maxLon - minLon > MAX_BBOX_SPAN_DEG + 1e-6 || maxLat - minLat > MAX_BBOX_SPAN_DEG + 1e-6) {
    return {
      ok: false,
      error: `Ugyldig bbox (maks ${MAX_BBOX_SPAN_DEG}° spenn i lengde- og breddegrad).`,
    };
  }

  return {
    ok: true,
    value: { minLon, minLat, maxLon, maxLat },
  };
}

function normalizeBboxKey(bbox: BoundingBox): string {
  return [
    bbox.minLon.toFixed(3),
    bbox.minLat.toFixed(3),
    bbox.maxLon.toFixed(3),
    bbox.maxLat.toFixed(3),
  ].join(",");
}

function buildFrostHeaders(clientId: string): Record<string, string> {
  const credentials = Buffer.from(`${clientId}:`, "utf8").toString("base64");
  return {
    Authorization: `Basic ${credentials}`,
    Accept: "application/json",
    "User-Agent": resolveMetUserAgent(),
  };
}

function buildPolygonWkt(bbox: BoundingBox): string {
  const { minLon, minLat, maxLon, maxLat } = bbox;
  return `POLYGON((${minLon} ${minLat}, ${minLon} ${maxLat}, ${maxLon} ${maxLat}, ${maxLon} ${minLat}, ${minLon} ${minLat}))`;
}

async function fetchWithTimeout(
  url: string,
  headers: Record<string, string>,
  fetchFn: typeof fetch,
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FROST_TIMEOUT_MS);
  try {
    return await fetchFn(url, { headers, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
  }
}

async function fetchFrostSources(
  bbox: BoundingBox,
  cacheKey: string,
  headers: Record<string, string>,
  fetchFn: typeof fetch,
  now: number,
): Promise<readonly FrostSourceMeta[]> {
  const cached = sourcesCache.get(cacheKey, now);
  if (cached && !cached.stale) {
    return cached.value;
  }

  const query = new URLSearchParams({
    types: "SensorSystem",
    geometry: buildPolygonWkt(bbox),
    validtime: "now",
    fields: "id,name,geometry,masl",
  });

  try {
    const response = await fetchWithTimeout(
      `${FROST_BASE_URL}/sources/v0.jsonld?${query.toString()}`,
      headers,
      fetchFn,
    );

    if (response.status === 404 || response.status === 412) {
      sourcesCache.set(cacheKey, [], FROST_SOURCES_CACHE_TTL_MS, now);
      return [];
    }

    if (!response.ok) {
      throw new Error(`Frost sources svarte med HTTP ${response.status}`);
    }

    const payload = (await response.json()) as FrostSourcesPayload;
    const sources: FrostSourceMeta[] = [];

    for (const item of payload.data ?? []) {
      const coords = item.geometry?.coordinates;
      if (
        !item.id ||
        !item.name ||
        !Array.isArray(coords) ||
        coords.length < 2 ||
        typeof coords[0] !== "number" ||
        typeof coords[1] !== "number" ||
        !Number.isFinite(coords[0]) ||
        !Number.isFinite(coords[1])
      ) {
        continue;
      }

      sources.push({
        id: item.id,
        name: item.name,
        lon: coords[0],
        lat: coords[1],
        elevationM:
          typeof item.masl === "number" && Number.isFinite(item.masl)
            ? Math.round(item.masl)
            : null,
      });
    }

    sourcesCache.set(cacheKey, sources, FROST_SOURCES_CACHE_TTL_MS, now);
    return sources;
  } catch (error) {
    if (cached) {
      return cached.value;
    }
    throw error;
  }
}

interface BestElementReading {
  readonly value: number;
  readonly timeSeriesId: number;
  readonly referenceTimeMs: number;
  readonly referenceTime: string;
}

/**
 * Dedupliserer observasjoner fra parallelle sensorer på samme stasjon
 * (foretrekker timeSeriesId === 0 og nyeste referenceTime).
 */
export function mergeFrostObservations(
  sources: readonly FrostSourceMeta[],
  payload: FrostObservationsPayload,
): WeatherStationObservation[] {
  const byStation = new Map<string, Map<string, BestElementReading>>();

  for (const row of payload.data ?? []) {
    if (!row.sourceId || !row.referenceTime) continue;
    const stationId = row.sourceId.split(":")[0];
    const refMs = Date.parse(row.referenceTime);
    const referenceTimeMs = Number.isFinite(refMs) ? refMs : 0;

    let elementMap = byStation.get(stationId);
    if (!elementMap) {
      elementMap = new Map<string, BestElementReading>();
      byStation.set(stationId, elementMap);
    }

    for (const obs of row.observations ?? []) {
      if (!obs.elementId || typeof obs.value !== "number" || !Number.isFinite(obs.value)) {
        continue;
      }
      const tsId = typeof obs.timeSeriesId === "number" ? obs.timeSeriesId : 0;
      const existing = elementMap.get(obs.elementId);

      const isBetter =
        !existing ||
        (tsId === 0 && existing.timeSeriesId !== 0) ||
        (tsId === existing.timeSeriesId && referenceTimeMs > existing.referenceTimeMs) ||
        (tsId !== 0 &&
          existing.timeSeriesId !== 0 &&
          referenceTimeMs > existing.referenceTimeMs);

      if (isBetter) {
        elementMap.set(obs.elementId, {
          value: obs.value,
          timeSeriesId: tsId,
          referenceTimeMs,
          referenceTime: row.referenceTime,
        });
      }
    }
  }

  const stations: WeatherStationObservation[] = sources.map((source) => {
    const readings = byStation.get(source.id);
    let latestTime: string | null = null;
    let latestMs = -1;

    if (readings) {
      for (const reading of readings.values()) {
        if (reading.referenceTimeMs >= latestMs) {
          latestMs = reading.referenceTimeMs;
          latestTime = reading.referenceTime;
        }
      }
    }

    return {
      id: source.id,
      name: source.name,
      lat: source.lat,
      lon: source.lon,
      elevationM: source.elevationM,
      observedAt: latestTime,
      temperatureC: readings?.get("air_temperature")?.value ?? null,
      windSpeedMs: readings?.get("wind_speed")?.value ?? null,
      windDirectionDeg: readings?.get("wind_from_direction")?.value ?? null,
      windGustMs: readings?.get("max(wind_speed_of_gust PT1H)")?.value ?? null,
      snowDepthCm: readings?.get("surface_snow_thickness")?.value ?? null,
      precipitation1hMm: readings?.get("sum(precipitation_amount PT1H)")?.value ?? null,
    };
  });

  // Vis stasjoner med faktiske målinger først, deretter alfabetisk på navn
  return stations
    .filter(
      (station) =>
        station.temperatureC !== null ||
        station.windSpeedMs !== null ||
        station.snowDepthCm !== null ||
        station.precipitation1hMm !== null,
    )
    .sort((a, b) => a.name.localeCompare(b.name, "nb"));
}

/**
 * Henter værstasjoner og siste målinger fra MET Frost API med to-trinns caching.
 */
export async function fetchFrostStations(
  bbox: BoundingBox = SOGNDAL_BBOX,
  options: {
    readonly clientId?: string;
    readonly fetchFn?: typeof fetch;
    readonly now?: number;
  } = {},
): Promise<StationsFetchResult> {
  const now = options.now ?? Date.now();
  const clientId = (options.clientId ?? process.env.FROST_CLIENT_ID ?? "").trim();

  if (!clientId) {
    return {
      data: {
        bbox,
        configured: false,
        stale: false,
        fetchedAt: new Date(now).toISOString(),
        attribution: FROST_ATTRIBUTION,
        stations: [],
      },
      cacheStatus: "UNCONFIGURED",
    };
  }

  const fetchFn = options.fetchFn ?? fetch;
  const cacheKey = normalizeBboxKey(bbox);

  const cachedObs = observationsCache.get(cacheKey, now);
  if (cachedObs && !cachedObs.stale) {
    return {
      data: { ...cachedObs.value, stale: false },
      cacheStatus: "HIT",
    };
  }

  const headers = buildFrostHeaders(clientId);

  try {
    const sources = await fetchFrostSources(bbox, cacheKey, headers, fetchFn, now);

    if (sources.length === 0) {
      const emptyResponse: StationsApiResponse = {
        bbox,
        configured: true,
        stale: false,
        fetchedAt: new Date(now).toISOString(),
        attribution: FROST_ATTRIBUTION,
        stations: [],
      };
      observationsCache.set(cacheKey, emptyResponse, FROST_OBSERVATIONS_CACHE_TTL_MS, now);
      return { data: emptyResponse, cacheStatus: "MISS" };
    }

    const sourceIds = sources.map((s) => s.id).join(",");
    const elementsParam = FROST_ELEMENTS.map((el) => encodeURIComponent(el)).join(",");
    const obsUrl = `${FROST_BASE_URL}/observations/v0.jsonld?sources=${encodeURIComponent(
      sourceIds,
    )}&referencetime=latest&elements=${elementsParam}`;

    const obsResponse = await fetchWithTimeout(obsUrl, headers, fetchFn);

    let stations: WeatherStationObservation[];
    if (obsResponse.status === 412 || obsResponse.status === 404) {
      // Frost returnerer 412/404 når ingen av stasjonene har data for elementkombinasjonen
      stations = [];
    } else if (!obsResponse.ok) {
      throw new Error(`Frost observations svarte med HTTP ${obsResponse.status}`);
    } else {
      const payload = (await obsResponse.json()) as FrostObservationsPayload;
      stations = mergeFrostObservations(sources, payload);
    }

    const responseData: StationsApiResponse = {
      bbox,
      configured: true,
      stale: false,
      fetchedAt: new Date(now).toISOString(),
      attribution: FROST_ATTRIBUTION,
      stations,
    };

    observationsCache.set(cacheKey, responseData, FROST_OBSERVATIONS_CACHE_TTL_MS, now);
    return { data: responseData, cacheStatus: "MISS" };
  } catch (error) {
    if (cachedObs) {
      return {
        data: { ...cachedObs.value, stale: true },
        cacheStatus: "STALE",
      };
    }
    throw error;
  }
}
