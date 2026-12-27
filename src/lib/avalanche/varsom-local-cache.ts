import { formatOsloDateTimeLocal } from "@/lib/avalanche/validity";
import { addDays, isValidIsoDate } from "@/lib/snow/dates";
import type { AvalancheForecastResponse } from "@/types/avalanche";

export const VARSOM_CACHE_KEY_PREFIX = "playground_sogn:varsom:v1:";

const MORNING_WINDOW_MAX_AGE_MS = 30 * 60 * 1000;
const TENDENCY_MAX_AGE_MS = 15 * 60 * 1000;
const SAFETY_MAX_AGE_MS = 3 * 60 * 60 * 1000;
const NAIVE_DATETIME_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;

export interface VarsomLocalCacheEntry {
  readonly version: 1;
  readonly regionId: number;
  readonly fetchedAt: string;
  readonly forecastDateOslo: string;
  readonly data: AvalancheForecastResponse;
}

export type VarsomRefetchReason =
  | "missing"
  | "date-rollover"
  | "next-warning-passed"
  | "morning-window"
  | "missed-morning-update"
  | "afternoon-window"
  | "tendency-pending"
  | "max-age";

export interface VarsomCacheDecision {
  readonly shouldRefetch: boolean;
  readonly reason: VarsomRefetchReason | null;
}

export function getVarsomCacheKey(regionId: number): string {
  return `${VARSOM_CACHE_KEY_PREFIX}${regionId}`;
}

function getStorage(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadVarsomCache(regionId: number): VarsomLocalCacheEntry | null {
  try {
    const storage = getStorage();
    if (!storage) return null;
    const raw = storage.getItem(getVarsomCacheKey(regionId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<VarsomLocalCacheEntry> | null;
    if (!parsed || typeof parsed !== "object") return null;
    if (parsed.version !== 1) return null;
    if (parsed.regionId !== regionId) return null;
    if (
      typeof parsed.fetchedAt !== "string" ||
      Number.isNaN(Date.parse(parsed.fetchedAt))
    ) {
      return null;
    }
    if (
      typeof parsed.forecastDateOslo !== "string" ||
      !isValidIsoDate(parsed.forecastDateOslo)
    ) {
      return null;
    }
    if (!parsed.data || !Array.isArray(parsed.data.days)) return null;
    return parsed as VarsomLocalCacheEntry;
  } catch {
    return null;
  }
}

export function saveVarsomCache(
  regionId: number,
  data: AvalancheForecastResponse,
  now: Date = new Date(),
): boolean {
  try {
    const storage = getStorage();
    if (!storage) return false;
    const entry: VarsomLocalCacheEntry = {
      version: 1,
      regionId,
      fetchedAt: now.toISOString(),
      forecastDateOslo: formatOsloDateTimeLocal(now).slice(0, 10),
      data,
    };
    storage.setItem(getVarsomCacheKey(regionId), JSON.stringify(entry));
    return true;
  } catch {
    return false;
  }
}

/**
 * Ren funksjon: avgjør om lagret varsel må hentes på nytt (alle tider i `Europe/Oslo`).
 */
export function shouldRefetchVarsomCache(
  entry: VarsomLocalCacheEntry | null,
  now: Date,
): VarsomCacheDecision {
  const yes = (reason: VarsomRefetchReason): VarsomCacheDecision => ({
    shouldRefetch: true,
    reason,
  });

  if (!entry) return yes("missing");
  const fetchedDate = new Date(entry.fetchedAt);
  if (Number.isNaN(fetchedDate.getTime())) return yes("missing");

  const nowOsloLocal = formatOsloDateTimeLocal(now);
  const todayOslo = nowOsloLocal.slice(0, 10);
  const nowHour = Number(nowOsloLocal.slice(11, 13));
  const fetchedOsloLocal = formatOsloDateTimeLocal(fetchedDate);
  const ageMs = now.getTime() - fetchedDate.getTime();

  if (entry.forecastDateOslo !== todayOslo) return yes("date-rollover");

  const todayForecast = entry.data.days.find(
    (d) => d.validFrom.slice(0, 10) === todayOslo,
  );
  const nextWarning = todayForecast?.nextWarningTime;
  if (typeof nextWarning === "string" && NAIVE_DATETIME_REGEX.test(nextWarning)) {
    const nextWarningLocal = nextWarning.slice(0, 19);
    if (nowOsloLocal >= nextWarningLocal && fetchedOsloLocal < nextWarningLocal) {
      return yes("next-warning-passed");
    }
  }

  if (nowHour < 10) {
    if (ageMs >= MORNING_WINDOW_MAX_AGE_MS) return yes("morning-window");
  } else if (fetchedOsloLocal < `${todayOslo}T10:00:00`) {
    return yes("missed-morning-update");
  }

  if (nowHour >= 16) {
    if (fetchedOsloLocal < `${todayOslo}T16:00:00`) return yes("afternoon-window");
    const tomorrowOslo = addDays(todayOslo, 1);
    const tomorrow = entry.data.days.find(
      (d) => d.validFrom.slice(0, 10) === tomorrowOslo,
    );
    if ((!tomorrow || tomorrow.isTendency) && ageMs >= TENDENCY_MAX_AGE_MS) {
      return yes("tendency-pending");
    }
  }

  if (ageMs >= SAFETY_MAX_AGE_MS) return yes("max-age");

  return { shouldRefetch: false, reason: null };
}
