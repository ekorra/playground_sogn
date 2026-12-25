import { MemoryCache } from "@/lib/cache";
import { buildWeatherDays, formatOsloDate } from "@/lib/weather/daily";
import { fetchKartverketElevation } from "@/lib/weather/elevation";
import type {
  ElevationSource,
  PointWeatherForecast,
  WeatherHourlyEntry,
} from "@/types/weather";

export const MET_LOCATIONFORECAST_URL =
  "https://api.met.no/weatherapi/locationforecast/2.0/complete";
export const DEFAULT_MET_USER_AGENT =
  "playground-sogn/0.1 (https://github.com/ekorra/playground_sogn)";
export const MET_MIN_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutter (MET-vilkår)
const MET_MAX_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 timer sikkerhetstak
const MET_FETCH_TIMEOUT_MS = 8000;
const MAX_HOURLY_ENTRIES = 24;
const MAX_LABEL_LENGTH = 80;

const GENERIC_USER_AGENT_PATTERN =
  /^(mozilla\/|curl\/|wget\/|python-requests|node|undici|postmanruntime|axios)/i;

export interface WeatherQueryParams {
  readonly lat: number;
  readonly lon: number;
  readonly altitude?: number;
  readonly label: string | null;
}

export interface WeatherFetchResult {
  readonly data: PointWeatherForecast;
  readonly cacheStatus: "HIT" | "MISS" | "STALE";
}

interface MetForecastPayload {
  geometry?: {
    coordinates?: number[];
  };
  properties?: {
    meta?: {
      updated_at?: string;
    };
    timeseries?: Array<{
      time?: string;
      data?: {
        instant?: {
          details?: {
            air_temperature?: number;
            wind_speed?: number;
            wind_from_direction?: number;
            wind_speed_of_gust?: number;
          };
        };
        next_1_hours?: {
          summary?: { symbol_code?: string };
          details?: { precipitation_amount?: number };
        };
        next_6_hours?: {
          summary?: { symbol_code?: string };
          details?: { precipitation_amount?: number };
        };
        next_12_hours?: {
          summary?: { symbol_code?: string };
        };
      };
    }>;
  };
}

const weatherCache = new MemoryCache<PointWeatherForecast>();

export function clearWeatherCache(): void {
  weatherCache.clear();
}

/**
 * Returnerer gyldig identifiserende User-Agent for MET Norway API.
 * Avviser tomme eller generiske klientstrenger og faller tilbake til prosjektets standard.
 */
export function resolveMetUserAgent(envValue: string | undefined = process.env.MET_USER_AGENT): string {
  const trimmed = envValue?.trim();
  if (!trimmed || GENERIC_USER_AGENT_PATTERN.test(trimmed)) {
    return DEFAULT_MET_USER_AGENT;
  }
  return trimmed;
}

export function roundCoordinate(value: number): number {
  return Number(value.toFixed(3));
}

function toFiniteNumberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/**
 * Validerer query-parametere til GET /api/weather.
 */
export function parseWeatherQueryParams(
  searchParams: URLSearchParams,
): { ok: true; value: WeatherQueryParams } | { ok: false; error: string } {
  const rawLat = searchParams.get("lat");
  const rawLon = searchParams.get("lon");

  if (rawLat === null || rawLon === null || rawLat.trim() === "" || rawLon.trim() === "") {
    return { ok: false, error: "Parametrene lat og lon er påkrevd." };
  }

  const lat = Number(rawLat);
  const lon = Number(rawLon);

  if (!Number.isFinite(lat) || lat < -85 || lat > 85) {
    return { ok: false, error: "Ugyldig lat (forventer tall mellom -85 og 85)." };
  }
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
    return { ok: false, error: "Ugyldig lon (forventer tall mellom -180 og 180)." };
  }

  const rawAlt = searchParams.get("altitude");
  let altitude: number | undefined;
  if (rawAlt !== null) {
    const trimmedAlt = rawAlt.trim();
    if (!/^\d+$/.test(trimmedAlt)) {
      return {
        ok: false,
        error: "Ugyldig altitude (forventer heltall mellom 0 og 3000).",
      };
    }
    const parsedAlt = Number.parseInt(trimmedAlt, 10);
    if (!Number.isFinite(parsedAlt) || parsedAlt < 0 || parsedAlt > 3000) {
      return {
        ok: false,
        error: "Ugyldig altitude (forventer heltall mellom 0 og 3000).",
      };
    }
    altitude = parsedAlt;
  }

  const rawLabel = searchParams.get("label");
  let label: string | null = null;
  if (rawLabel !== null) {
    const trimmedLabel = rawLabel.trim();
    if (trimmedLabel.length > MAX_LABEL_LENGTH) {
      return {
        ok: false,
        error: `Ugyldig label (maks ${MAX_LABEL_LENGTH} tegn).`,
      };
    }
    label = trimmedLabel.length > 0 ? trimmedLabel : null;
  }

  return {
    ok: true,
    value: {
      lat: roundCoordinate(lat),
      lon: roundCoordinate(lon),
      altitude,
      label,
    },
  };
}

function parseTimeseriesEntry(
  raw: NonNullable<NonNullable<MetForecastPayload["properties"]>["timeseries"]>[number],
): WeatherHourlyEntry | null {
  if (!raw.time) return null;
  const instant = raw.data?.instant?.details;
  const next1h = raw.data?.next_1_hours;
  const next6h = raw.data?.next_6_hours;
  const next12h = raw.data?.next_12_hours;

  return {
    time: raw.time,
    temperatureC: toFiniteNumberOrNull(instant?.air_temperature),
    windSpeedMs: toFiniteNumberOrNull(instant?.wind_speed),
    windDirectionDeg: toFiniteNumberOrNull(instant?.wind_from_direction),
    windGustMs: toFiniteNumberOrNull(instant?.wind_speed_of_gust),
    precipitation1hMm: toFiniteNumberOrNull(next1h?.details?.precipitation_amount),
    precipitation6hMm: toFiniteNumberOrNull(next6h?.details?.precipitation_amount),
    symbolCode:
      next1h?.summary?.symbol_code ??
      next6h?.summary?.symbol_code ??
      next12h?.summary?.symbol_code ??
      null,
  };
}

export function computeCacheTtlMs(expiresHeader: string | null, now: number): number {
  if (!expiresHeader) {
    return MET_MIN_CACHE_TTL_MS;
  }
  const expiresMs = Date.parse(expiresHeader);
  if (!Number.isFinite(expiresMs)) {
    return MET_MIN_CACHE_TTL_MS;
  }
  const delta = expiresMs - now;
  return Math.min(MET_MAX_CACHE_TTL_MS, Math.max(MET_MIN_CACHE_TTL_MS, delta));
}

function withLabel(
  forecast: PointWeatherForecast,
  label: string | null,
  stale: boolean,
  todayOslo: string,
): PointWeatherForecast {
  const days =
    forecast.days.length > 0 && forecast.days[0].date < todayOslo
      ? forecast.days.filter((day) => day.date >= todayOslo)
      : forecast.days;

  return {
    ...forecast,
    days,
    stale,
    location: {
      ...forecast.location,
      label: label ?? forecast.location.label,
    },
  };
}

/**
 * Henter og normaliserer høydekorrigert timesvarsel fra MET Norway Locationforecast 2.0.
 */
export async function fetchPointWeatherForecast(
  params: WeatherQueryParams,
  options: {
    readonly fetchFn?: typeof fetch;
    readonly now?: number;
    readonly userAgent?: string;
  } = {},
): Promise<WeatherFetchResult> {
  const fetchFn = options.fetchFn ?? fetch;
  const now = options.now ?? Date.now();
  const todayOslo = formatOsloDate(now);
  const userAgent = options.userAgent ?? resolveMetUserAgent();

  const latStr = params.lat.toFixed(3);
  const lonStr = params.lon.toFixed(3);
  const cacheKey = `${latStr},${lonStr},${params.altitude !== undefined ? params.altitude : "auto"}`;

  const cached = weatherCache.get(cacheKey, now);
  if (cached && !cached.stale) {
    return {
      data: withLabel(cached.value, params.label, false, todayOslo),
      cacheStatus: "HIT",
    };
  }

  let elevationM: number | null = null;
  let elevationSource: ElevationSource = "unknown";

  if (params.altitude !== undefined) {
    elevationM = params.altitude;
    elevationSource = "provided";
  } else {
    const kartverketZ = await fetchKartverketElevation(params.lat, params.lon, fetchFn, now);
    if (kartverketZ !== null) {
      elevationM = kartverketZ;
      elevationSource = "kartverket";
    }
  }

  const query = new URLSearchParams({
    lat: latStr,
    lon: lonStr,
  });
  if (elevationM !== null) {
    query.set("altitude", String(elevationM));
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), MET_FETCH_TIMEOUT_MS);

  try {
    const response = await fetchFn(`${MET_LOCATIONFORECAST_URL}?${query.toString()}`, {
      headers: {
        "User-Agent": userAgent,
        Accept: "application/json",
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`MET API svarte med HTTP ${response.status}`);
    }

    const payload = (await response.json()) as MetForecastPayload;
    const rawSeries = payload.properties?.timeseries ?? [];
    const fullSeries = rawSeries
      .map(parseTimeseriesEntry)
      .filter((entry): entry is WeatherHourlyEntry => entry !== null);

    if (fullSeries.length === 0) {
      throw new Error("MET API returnerte ingen tidsserie-data");
    }

    const hourly = fullSeries.slice(0, MAX_HOURLY_ENTRIES);
    const days = buildWeatherDays(fullSeries, { minDate: todayOslo });

    let finalElevationM = elevationM;
    let finalElevationSource: ElevationSource = elevationSource;

    if (finalElevationM === null) {
      const metModelZ = payload.geometry?.coordinates?.[2];
      if (typeof metModelZ === "number" && Number.isFinite(metModelZ)) {
        finalElevationM = Math.max(0, Math.round(metModelZ));
        finalElevationSource = "met-model";
      }
    }

    const attribution =
      finalElevationSource === "kartverket"
        ? "Data fra MET Norway / Yr · Høyde: © Kartverket"
        : "Data fra MET Norway / Yr";

    const forecast: PointWeatherForecast = {
      location: {
        lat: params.lat,
        lon: params.lon,
        elevationM: finalElevationM,
        elevationSource: finalElevationSource,
        label: null,
      },
      current: hourly[0],
      hourly,
      days,
      updatedAt: payload.properties?.meta?.updated_at ?? null,
      fetchedAt: new Date(now).toISOString(),
      stale: false,
      attribution,
    };

    const ttlMs = computeCacheTtlMs(response.headers.get("expires"), now);
    weatherCache.set(cacheKey, forecast, ttlMs, now);

    return {
      data: withLabel(forecast, params.label, false, todayOslo),
      cacheStatus: "MISS",
    };
  } catch (error) {
    if (cached) {
      return {
        data: withLabel(cached.value, params.label, true, todayOslo),
        cacheStatus: "STALE",
      };
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}
