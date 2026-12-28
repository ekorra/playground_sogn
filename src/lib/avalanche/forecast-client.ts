import { VARSOM_FORECAST_DAYS } from "@/config/avalanche";
import {
  addDaysToIsoDate,
  buildVarsomDetailUrl,
  formatOsloDate,
  normalizeVarsomForecastList,
} from "@/lib/avalanche/varsom";
import { loadWithDirectFallback } from "@/lib/direct-fallback";
import type { AvalancheForecastResponse } from "@/types/avalanche";

export interface LoadAvalancheForecastOptions {
  readonly signal: AbortSignal;
  readonly noStore?: boolean;
  readonly fetchImpl?: typeof fetch;
}

async function fetchFromServer(
  regionId: number,
  signal: AbortSignal,
  noStore: boolean,
  fetchImpl: typeof fetch,
): Promise<AvalancheForecastResponse> {
  const response = await fetchImpl(`/api/avalanche/forecast?regionId=${regionId}`, {
    signal,
    ...(noStore ? { cache: "no-store" as const } : {}),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return (await response.json()) as AvalancheForecastResponse;
}

/**
 * Henter varselet rett fra Varsom i nettleseren (API-et tillater CORS) og
 * normaliserer det med samme kode som serveren.
 */
async function fetchDirectFromVarsom(
  regionId: number,
  signal: AbortSignal,
  fetchImpl: typeof fetch,
): Promise<AvalancheForecastResponse> {
  const now = new Date();
  const fromDate = formatOsloDate(now);
  const toDate = addDaysToIsoDate(fromDate, VARSOM_FORECAST_DAYS - 1);
  const response = await fetchImpl(buildVarsomDetailUrl(regionId, fromDate, toDate), {
    signal,
    cache: "no-store",
    headers: { Accept: "application/json" },
    referrerPolicy: "no-referrer",
  });
  if (!response.ok) {
    throw new Error(`Varsom HTTP ${response.status}`);
  }
  const forecast = normalizeVarsomForecastList(await response.json(), regionId, now);
  if (!forecast.days.some((day) => day.validFrom.slice(0, 10) === fromDate)) {
    throw new Error("Varsom svarte uten varsel for i dag");
  }
  return forecast;
}

/**
 * Henter skredvarsel fra egen server, med Varsom direkte som reserve
 * (`loadWithDirectFallback`). Et utdatert serversvar beholder `stale: true`.
 */
export function loadAvalancheForecast(
  regionId: number,
  { signal, noStore = false, fetchImpl = fetch }: LoadAvalancheForecastOptions,
): Promise<AvalancheForecastResponse> {
  return loadWithDirectFallback({
    signal,
    fromServer: (s) => fetchFromServer(regionId, s, noStore, fetchImpl),
    fromSource: (s) => fetchDirectFromVarsom(regionId, s, fetchImpl),
    isStale: (forecast) => forecast.stale,
  });
}
