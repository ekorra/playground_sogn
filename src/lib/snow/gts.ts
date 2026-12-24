import {
  NVE_GTS_BASE_URL,
  SNOW_ATTRIBUTION,
} from "@/config/snow-layers";
import { MemoryCache } from "@/lib/cache";
import { getTodayEuropeOslo, listIsoDates } from "@/lib/snow/dates";
import { utm33GridCellKey, wgs84ToUtm33 } from "@/lib/snow/utm33";
import type {
  SnowDailyPoint,
  SnowLayerTheme,
  SnowPointResponse,
} from "@/types/snow";

export const SNOW_POINT_HISTORICAL_TTL_MS = 6 * 60 * 60 * 1000;
export const SNOW_POINT_CURRENT_TTL_MS = 15 * 60 * 1000;
const MAX_CACHED_POINTS = 500;
const UPSTREAM_TIMEOUT_MS = 12_000;
const DEFAULT_NO_DATA = 65535;

export interface RawGtsResponse {
  readonly Theme?: string;
  readonly FullName?: string;
  readonly NoDataValue?: number;
  readonly X?: number;
  readonly Y?: number;
  readonly StartDate?: string;
  readonly EndDate?: string;
  readonly PrognoseStartDate?: string | null;
  readonly Unit?: string;
  readonly TimeResolution?: number;
  readonly Altitude?: number;
  readonly Data?: readonly unknown[];
  readonly Error?: string;
}

/**
 * Kastes når NVE GTS melder at ingen 1 × 1 km-celle finnes for koordinatet (f.eks. vann/fjord).
 */
export class SnowNoGridCellError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SnowNoGridCellError";
  }
}

export const snowPointCache = new MemoryCache<SnowPointResponse>();
const insertionOrder: string[] = [];

function setCachedSnowPoint(
  key: string,
  data: SnowPointResponse,
  ttlMs: number,
  now: number,
): void {
  const existing = insertionOrder.indexOf(key);
  if (existing !== -1) {
    insertionOrder.splice(existing, 1);
  }
  insertionOrder.push(key);
  snowPointCache.set(key, data, ttlMs, now);

  while (insertionOrder.length > MAX_CACHED_POINTS) {
    const oldest = insertionOrder.shift();
    if (oldest) {
      snowPointCache.delete(oldest);
    }
  }
}

export function clearSnowPointCache(): void {
  snowPointCache.clear();
  insertionOrder.length = 0;
}

function round1(value: number): number {
  const rounded = Math.round(value * 10) / 10;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Parser og validerer numerisk query-parameter (`lat` / `lon`) mot oppgitt intervall.
 */
export function parseLatLonParam(
  raw: string | null,
  min: number,
  max: number,
): number | null {
  if (raw === null || raw.trim() === "") return null;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    return null;
  }
  return parsed;
}

/**
 * Bygger NVE GTS REST-URL for ett temalag (`sd` eller `sdfsw`).
 */
export function buildGtsUrl(
  utm33X: number,
  utm33Y: number,
  from: string,
  to: string,
  theme: SnowLayerTheme,
): string {
  const x = Math.round(utm33X);
  const y = Math.round(utm33Y);
  return `${NVE_GTS_BASE_URL}/${x}/${y}/${from}/${to}/${theme}.json`;
}

/**
 * Filtrerer ut `NoDataValue` (`65535`), negative sentineller og ugyldige verdier fra GTS.
 */
export function sanitizeGtsNumber(
  value: unknown,
  noDataValue: number = DEFAULT_NO_DATA,
): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return null;
  }
  if (value === noDataValue || value >= DEFAULT_NO_DATA || value < 0) {
    return null;
  }
  return round1(value);
}

function parseGridAltitude(
  sdPayload: RawGtsResponse,
  sdfswPayload: RawGtsResponse,
): number | null {
  const candidates: Array<{ value: unknown; noData: number }> = [
    {
      value: sdPayload.Altitude,
      noData:
        typeof sdPayload.NoDataValue === "number"
          ? sdPayload.NoDataValue
          : DEFAULT_NO_DATA,
    },
    {
      value: sdfswPayload.Altitude,
      noData:
        typeof sdfswPayload.NoDataValue === "number"
          ? sdfswPayload.NoDataValue
          : DEFAULT_NO_DATA,
    },
  ];
  for (const { value, noData } of candidates) {
    if (
      typeof value === "number" &&
      Number.isFinite(value) &&
      value !== noData &&
      value >= -10 &&
      value < 3000
    ) {
      return Math.round(value);
    }
  }
  return null;
}

export interface AggregateSnowPointInput {
  readonly lat: number;
  readonly lon: number;
  readonly utm33X: number;
  readonly utm33Y: number;
  readonly from: string;
  readonly to: string;
  readonly todayOslo: string;
  readonly sdPayload: RawGtsResponse;
  readonly sdfswPayload: RawGtsResponse;
  readonly fetchedAt: string;
  readonly stale: boolean;
}

/**
 * Slår sammen `sd`- og `sdfsw`-tidsserier fra NVE GTS og beregner sammendrag.
 * Prognosedager klassifiseres strengt med `date > todayOslo` (siden `PrognoseStartDate` ofte er `null`).
 */
export function aggregateSnowPointSeries(
  input: AggregateSnowPointInput,
): SnowPointResponse {
  const {
    lat,
    lon,
    utm33X,
    utm33Y,
    from,
    to,
    todayOslo,
    sdPayload,
    sdfswPayload,
    fetchedAt,
    stale,
  } = input;

  const dates = listIsoDates(from, to);
  const sdData = Array.isArray(sdPayload.Data) ? sdPayload.Data : [];
  const sdfswData = Array.isArray(sdfswPayload.Data) ? sdfswPayload.Data : [];
  const sdNoData =
    typeof sdPayload.NoDataValue === "number"
      ? sdPayload.NoDataValue
      : DEFAULT_NO_DATA;
  const sdfswNoData =
    typeof sdfswPayload.NoDataValue === "number"
      ? sdfswPayload.NoDataValue
      : DEFAULT_NO_DATA;

  const daily: SnowDailyPoint[] = dates.map((date, idx) => ({
    date,
    snowDepthCm: idx < sdData.length ? sanitizeGtsNumber(sdData[idx], sdNoData) : null,
    freshSnowCm:
      idx < sdfswData.length ? sanitizeGtsNumber(sdfswData[idx], sdfswNoData) : null,
    isForecast: date > todayOslo,
  }));

  let startSnowDepthCm: number | null = null;
  let endSnowDepthCm: number | null = null;
  let maxSnowDepthCm: number | null = null;
  let freshSnowSum = 0;
  let hasFreshSnow = false;
  let forecastFreshSum = 0;
  let hasForecastFresh = false;

  for (const point of daily) {
    if (point.snowDepthCm !== null) {
      if (startSnowDepthCm === null) {
        startSnowDepthCm = point.snowDepthCm;
      }
      endSnowDepthCm = point.snowDepthCm;
      if (maxSnowDepthCm === null || point.snowDepthCm > maxSnowDepthCm) {
        maxSnowDepthCm = point.snowDepthCm;
      }
    }
    if (point.freshSnowCm !== null) {
      freshSnowSum += point.freshSnowCm;
      hasFreshSnow = true;
      if (point.isForecast) {
        forecastFreshSum += point.freshSnowCm;
        hasForecastFresh = true;
      }
    }
  }

  const snowDepthChangeCm =
    startSnowDepthCm !== null && endSnowDepthCm !== null
      ? round1(endSnowDepthCm - startSnowDepthCm)
      : null;

  return {
    location: {
      lat,
      lon,
      utm33X,
      utm33Y,
      gridAltitudeM: parseGridAltitude(sdPayload, sdfswPayload),
    },
    period: {
      from,
      to,
      days: dates.length,
    },
    summary: {
      startSnowDepthCm,
      endSnowDepthCm,
      snowDepthChangeCm,
      totalFreshSnowCm: hasFreshSnow ? round1(freshSnowSum) : null,
      forecastFreshSnowCm: hasForecastFresh ? round1(forecastFreshSum) : null,
      maxSnowDepthCm,
    },
    daily,
    fetchedAt,
    stale,
    attribution: SNOW_ATTRIBUTION,
  };
}

async function fetchGtsTheme(
  utm33X: number,
  utm33Y: number,
  from: string,
  to: string,
  theme: SnowLayerTheme,
): Promise<RawGtsResponse> {
  const url = buildGtsUrl(utm33X, utm33Y, from, to, theme);
  const response = await fetch(url, {
    headers: {
      "User-Agent": process.env.MET_USER_AGENT ?? "playground-sogn/0.1 (nve-gts-proxy)",
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });

  if (response.status === 400) {
    let errorText = "";
    try {
      const payload = (await response.json()) as RawGtsResponse;
      errorText = typeof payload.Error === "string" ? payload.Error : "";
    } catch {
      errorText = "";
    }
    if (errorText.toLowerCase().includes("no cell exists")) {
      throw new SnowNoGridCellError(
        "Ingen snødata for dette punktet (vann eller utenfor NVE-rutenettet).",
      );
    }
    throw new Error(`Oppstrøms NVE GTS svarte HTTP 400 (${theme})`);
  }

  if (!response.ok) {
    throw new Error(`Oppstrøms NVE GTS svarte HTTP ${response.status} (${theme})`);
  }

  const payload = (await response.json()) as RawGtsResponse;
  if (typeof payload.Error === "string" && payload.Error.toLowerCase().includes("no cell exists")) {
    throw new SnowNoGridCellError(
      "Ingen snødata for dette punktet (vann eller utenfor NVE-rutenettet).",
    );
  }
  return payload;
}

export interface FetchSnowPointResult {
  readonly data: SnowPointResponse;
  readonly cacheStatus: "HIT" | "MISS" | "STALE";
  readonly isHistorical: boolean;
}

/**
 * Henter punkt-tidsserier (`sd` og `sdfsw`) parallelt fra NVE GTS med 1 × 1 km cache og stale-fallback.
 */
export async function fetchSnowPoint(
  lat: number,
  lon: number,
  from: string,
  to: string,
  options?: { readonly todayOslo?: string; readonly now?: number },
): Promise<FetchSnowPointResult> {
  const now = options?.now ?? Date.now();
  const todayOslo = options?.todayOslo ?? getTodayEuropeOslo(new Date(now));
  const isHistorical = to < todayOslo;
  const ttlMs = isHistorical ? SNOW_POINT_HISTORICAL_TTL_MS : SNOW_POINT_CURRENT_TTL_MS;

  const { x: utm33X, y: utm33Y } = wgs84ToUtm33(lat, lon);
  const cacheKey = `${utm33GridCellKey(utm33X, utm33Y)}:${from}:${to}`;
  const cached = snowPointCache.get(cacheKey, now);

  if (cached && !cached.stale) {
    return {
      data: {
        ...cached.value,
        location: {
          lat,
          lon,
          utm33X,
          utm33Y,
          gridAltitudeM: cached.value.location.gridAltitudeM,
        },
      },
      cacheStatus: "HIT",
      isHistorical,
    };
  }

  try {
    const [sdPayload, sdfswPayload] = await Promise.all([
      fetchGtsTheme(utm33X, utm33Y, from, to, "sd"),
      fetchGtsTheme(utm33X, utm33Y, from, to, "sdfsw"),
    ]);

    const data = aggregateSnowPointSeries({
      lat,
      lon,
      utm33X,
      utm33Y,
      from,
      to,
      todayOslo,
      sdPayload,
      sdfswPayload,
      fetchedAt: new Date(now).toISOString(),
      stale: false,
    });

    setCachedSnowPoint(cacheKey, data, ttlMs, now);
    return { data, cacheStatus: "MISS", isHistorical };
  } catch (error) {
    if (error instanceof SnowNoGridCellError) {
      throw error;
    }
    if (cached) {
      return {
        data: {
          ...cached.value,
          location: {
            lat,
            lon,
            utm33X,
            utm33Y,
            gridAltitudeM: cached.value.location.gridAltitudeM,
          },
          stale: true,
        },
        cacheStatus: "STALE",
        isHistorical,
      };
    }
    throw error;
  }
}
