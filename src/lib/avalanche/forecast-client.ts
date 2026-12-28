import { VARSOM_FORECAST_DAYS } from "@/config/avalanche";
import {
  addDaysToIsoDate,
  buildVarsomDetailUrl,
  formatOsloDate,
  normalizeVarsomForecastList,
} from "@/lib/avalanche/varsom";
import type { AvalancheForecastResponse } from "@/types/avalanche";

/** Hvor lenge vi venter på vår egen server før Varsom også spørres direkte. */
export const DIRECT_FALLBACK_DELAY_MS = 2_500;
const DIRECT_TIMEOUT_MS = 10_000;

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
 * Henter skredvarsel fra egen server, med Varsom direkte som reserve når serveren
 * feiler, svarer med et utdatert varsel (`stale`) eller bruker for lang tid.
 * Første ferske svar vinner. Et utdatert serversvar brukes bare hvis Varsom heller
 * ikke svarer direkte, og beholder da `stale: true`.
 */
export function loadAvalancheForecast(
  regionId: number,
  { signal, noStore = false, fetchImpl = fetch }: LoadAvalancheForecastOptions,
): Promise<AvalancheForecastResponse> {
  return new Promise((resolve, reject) => {
    const requests = new AbortController();
    let settled = false;
    let directStarted = false;
    let directFailed = false;
    let serverError: unknown = null;
    let staleForecast: AvalancheForecastResponse | null = null;
    let directTimeout: ReturnType<typeof setTimeout> | undefined;

    const finish = (complete: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(fallbackTimer);
      clearTimeout(directTimeout);
      signal.removeEventListener("abort", handleAbort);
      requests.abort();
      complete();
    };
    const handleAbort = () =>
      finish(() => reject(new DOMException("Avbrutt", "AbortError")));

    const settleIfBothAnswered = () => {
      if (!directFailed) return;
      if (staleForecast) {
        const forecast = staleForecast;
        finish(() => resolve(forecast));
      } else if (serverError !== null) {
        finish(() => reject(serverError));
      }
    };

    const startDirect = () => {
      if (settled || directStarted) return;
      directStarted = true;
      const direct = new AbortController();
      requests.signal.addEventListener("abort", () => direct.abort());
      directTimeout = setTimeout(() => direct.abort(), DIRECT_TIMEOUT_MS);
      fetchDirectFromVarsom(regionId, direct.signal, fetchImpl).then(
        (forecast) => finish(() => resolve(forecast)),
        () => {
          directFailed = true;
          settleIfBothAnswered();
        },
      );
    };

    const fallbackTimer = setTimeout(startDirect, DIRECT_FALLBACK_DELAY_MS);

    if (signal.aborted) {
      handleAbort();
      return;
    }
    signal.addEventListener("abort", handleAbort);

    fetchFromServer(regionId, requests.signal, noStore, fetchImpl).then(
      (forecast) => {
        if (!forecast.stale) {
          finish(() => resolve(forecast));
          return;
        }
        staleForecast = forecast;
        startDirect();
        settleIfBothAnswered();
      },
      (error: unknown) => {
        serverError = error ?? new Error("Ukjent feil");
        startDirect();
        settleIfBothAnswered();
      },
    );
  });
}
