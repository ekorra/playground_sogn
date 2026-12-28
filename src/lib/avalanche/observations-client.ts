import { REGOBS_API_BASE_URL } from "@/config/avalanche";
import {
  buildRegobsSearchBody,
  normalizeRegobsObservations,
} from "@/lib/avalanche/regobs";
import { loadWithDirectFallback } from "@/lib/direct-fallback";
import type { RegobsObservationsResponse } from "@/types/avalanche";

export interface LoadRegobsObservationsOptions {
  readonly signal: AbortSignal;
  readonly fetchImpl?: typeof fetch;
}

async function fetchFromServer(
  days: number,
  signal: AbortSignal,
  fetchImpl: typeof fetch,
): Promise<RegobsObservationsResponse> {
  const response = await fetchImpl(`/api/avalanche/observations?days=${days}`, {
    signal,
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return (await response.json()) as RegobsObservationsResponse;
}

/** Søker direkte i Regobs fra nettleseren (API-et tillater CORS). */
async function fetchDirectFromRegobs(
  days: number,
  signal: AbortSignal,
  fetchImpl: typeof fetch,
): Promise<RegobsObservationsResponse> {
  const now = new Date();
  const response = await fetchImpl(`${REGOBS_API_BASE_URL}/Search`, {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(buildRegobsSearchBody(days, now)),
    referrerPolicy: "no-referrer",
  });
  if (!response.ok) {
    throw new Error(`Regobs HTTP ${response.status}`);
  }
  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) {
    throw new Error("Uventet JSON-format fra Regobs API");
  }
  return normalizeRegobsObservations(payload, { days, now });
}

/**
 * Henter Regobs-observasjoner fra egen server, med Regobs direkte som reserve
 * (`loadWithDirectFallback`).
 */
export function loadRegobsObservations(
  days: number,
  { signal, fetchImpl = fetch }: LoadRegobsObservationsOptions,
): Promise<RegobsObservationsResponse> {
  return loadWithDirectFallback({
    signal,
    fromServer: (s) => fetchFromServer(days, s, fetchImpl),
    fromSource: (s) => fetchDirectFromRegobs(days, s, fetchImpl),
    isStale: (observations) => observations.meta.stale,
  });
}
