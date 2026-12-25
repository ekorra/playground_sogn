import { addDays, isValidIsoDate, msUntilNextOsloMidnight } from "@/lib/snow/dates";
import type { AvalancheDayForecast } from "@/types/avalanche";

const OSLO_TIME_ZONE = "Europe/Oslo";
const EXPLICIT_TZ_REGEX = /(?:Z|[+-]\d{2}:\d{2})$/i;

const FORECAST_MAX_AGE_S = 900;
const FORECAST_S_MAXAGE_S = 1200;
const FORECAST_SWR_S = 3600;
const FORECAST_CACHE_WINDOW_S = FORECAST_S_MAXAGE_S + FORECAST_SWR_S;

export type ForecastFreshness = "current" | "expired" | "future";

function getOsloDateTimeParts(date: Date): {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  second: string;
} {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: OSLO_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = formatter.formatToParts(date);
  const lookup = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "00";

  return {
    year: lookup("year"),
    month: lookup("month"),
    day: lookup("day"),
    hour: lookup("hour"),
    minute: lookup("minute"),
    second: lookup("second"),
  };
}

/**
 * Formaterer tidspunkt som `YYYY-MM-DDTHH:mm:ss` i norsk lokal tid (`Europe/Oslo`)
 * for pålitelig sammenligning mot NVE sine lokale tidsstrenger uten tidssone.
 */
export function formatOsloDateTimeLocal(date: Date): string {
  const { year, month, day, hour, minute, second } = getOsloDateTimeParts(date);
  return `${year}-${month}-${day}T${hour}:${minute}:${second}`;
}

/**
 * Avgjører om et skredvarsel er utløpt. Naive NVE-tidspunkter tolkes i `Europe/Oslo`.
 */
export function isWarningExpired(validTo: string, now: Date = new Date()): boolean {
  const trimmed = validTo.trim();
  if (!trimmed) return true;

  if (EXPLICIT_TZ_REGEX.test(trimmed)) {
    const parsed = Date.parse(trimmed);
    return Number.isNaN(parsed) ? true : parsed < now.getTime();
  }

  const normalized = trimmed.length === 10 ? `${trimmed}T23:59:59` : trimmed.slice(0, 19);
  return normalized < formatOsloDateTimeLocal(now);
}

/**
 * Avgjører om et dagsvarsel er gjeldende (`current`), utløpt (`expired`) eller
 * fremtidig (`future`) ut fra `validFrom`/`validTo` i `Europe/Oslo`.
 */
export function getForecastFreshness(
  day: Pick<AvalancheDayForecast, "validFrom" | "validTo">,
  now: Date = new Date(),
): ForecastFreshness {
  if (isWarningExpired(day.validTo, now)) {
    return "expired";
  }

  const validFrom = day.validFrom.trim();
  if (!validFrom) {
    return "current";
  }

  if (EXPLICIT_TZ_REGEX.test(validFrom)) {
    const parsed = Date.parse(validFrom);
    if (!Number.isNaN(parsed) && parsed > now.getTime()) {
      return "future";
    }
    return "current";
  }

  const normalizedFrom =
    validFrom.length === 10 ? `${validFrom}T00:00:00` : validFrom.slice(0, 19);
  return normalizedFrom > formatOsloDateTimeLocal(now) ? "future" : "current";
}

/**
 * Formaterer dagsetikett ut fra kalenderdato (`validFrom.slice(0, 10)`) mot `todayOslo`,
 * aldri ut fra indeks i listen.
 */
export function formatDayLabel(validFrom: string, todayOslo: string): string {
  const datePart = validFrom.slice(0, 10);
  const parts = datePart.split("-");
  const shortNumeric =
    parts.length === 3 ? `${Number(parts[2])}.${Number(parts[1])}` : datePart;

  if (datePart === todayOslo) {
    return `I dag (${shortNumeric})`;
  }
  if (isValidIsoDate(todayOslo) && datePart === addDays(todayOslo, 1)) {
    return `I morgen (${shortNumeric})`;
  }
  if (!isValidIsoDate(datePart)) {
    return shortNumeric;
  }

  const [year, month, day] = datePart.split("-").map((part) => Number.parseInt(part, 10));
  const weekday = new Intl.DateTimeFormat("nb-NO", {
    timeZone: "UTC",
    weekday: "short",
  }).format(new Date(Date.UTC(year, month - 1, day)));

  return `${weekday} (${shortNumeric})`;
}

/**
 * Beregner `Cache-Control` for `/api/avalanche/forecast` og korter ned cache-tidene
 * nær midnatt i `Europe/Oslo`, slik at gårsdagens varsel ikke leveres etter datoskiftet.
 */
export function buildForecastCacheControl(now: Date = new Date()): string {
  const secsUntilMidnight = Math.floor(msUntilNextOsloMidnight(now) / 1000);
  if (secsUntilMidnight <= 0) {
    return "no-store";
  }

  if (secsUntilMidnight < FORECAST_CACHE_WINDOW_S) {
    const maxAge = Math.min(FORECAST_MAX_AGE_S, secsUntilMidnight);
    const sMaxAge = Math.min(FORECAST_S_MAXAGE_S, secsUntilMidnight);
    const swr = Math.max(0, Math.min(FORECAST_SWR_S, secsUntilMidnight - sMaxAge));
    return `public, max-age=${maxAge}, s-maxage=${sMaxAge}, stale-while-revalidate=${swr}`;
  }

  return `public, max-age=${FORECAST_MAX_AGE_S}, s-maxage=${FORECAST_S_MAXAGE_S}, stale-while-revalidate=${FORECAST_SWR_S}`;
}
