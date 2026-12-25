import {
  SNOW_FORECAST_HORIZON_DAYS,
  SNOW_MAX_PERIOD_DAYS,
  SNOW_MIN_DATE,
  SNOW_SLIDER_DAYS,
} from "@/config/snow-layers";

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const OSLO_TIME_ZONE = "Europe/Oslo";

export interface SnowDateState {
  readonly periodFrom: string;
  readonly periodTo: string;
  readonly selectedDate: string;
  readonly tileDate: string;
}

export interface SnowPeriodValidationOk {
  readonly ok: true;
  readonly from: string;
  readonly to: string;
  readonly days: number;
}

export interface SnowPeriodValidationError {
  readonly ok: false;
  readonly error: string;
}

export type SnowPeriodValidationResult =
  | SnowPeriodValidationOk
  | SnowPeriodValidationError;

function parseIsoDateToUtcMs(isoDate: string): number {
  const match = ISO_DATE_RE.exec(isoDate);
  if (!match) {
    throw new RangeError(`Ugyldig ISO-dato: ${isoDate}`);
  }
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  return Date.UTC(year, month - 1, day);
}

function getOsloOffsetMs(utcMs: number): number {
  const truncatedMs = Math.floor(utcMs / 1000) * 1000;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: OSLO_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(truncatedMs));

  const read = (type: Intl.DateTimeFormatPartTypes): number => {
    const raw = parts.find((part) => part.type === type)?.value;
    if (!raw) {
      throw new Error(`Kunne ikke lese ${type} for Europe/Oslo`);
    }
    return Number.parseInt(raw, 10);
  };

  const year = read("year");
  const month = read("month");
  const day = read("day");
  const hour = read("hour") % 24;
  const minute = read("minute");
  const second = read("second");

  const osloAsUtcMs = Date.UTC(year, month - 1, day, hour, minute, second);
  return osloAsUtcMs - truncatedMs;
}

/**
 * Returnerer dagens dato (`YYYY-MM-DD`) i norsk tidssone (`Europe/Oslo`).
 */
export function getTodayEuropeOslo(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: OSLO_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    throw new Error("Kunne ikke formatere dato for Europe/Oslo");
  }
  return `${year}-${month}-${day}`;
}

/**
 * Returnerer antall millisekunder til neste midnatt (`00:00:00.000`) i `Europe/Oslo`.
 * Håndterer 23-, 24- og 25-timersdøgn ved overgang mellom normaltid og sommertid.
 */
export function msUntilNextOsloMidnight(now: Date = new Date()): number {
  const todayOslo = getTodayEuropeOslo(now);
  const tomorrowOslo = addDays(todayOslo, 1);
  const targetWallUtcMs = parseIsoDateToUtcMs(tomorrowOslo);

  let nextMidnightUtcMs = targetWallUtcMs - getOsloOffsetMs(targetWallUtcMs);
  nextMidnightUtcMs = targetWallUtcMs - getOsloOffsetMs(nextMidnightUtcMs);

  return Math.max(0, nextMidnightUtcMs - now.getTime());
}

/**
 * Streng validering av kalenderdato på formatet `YYYY-MM-DD` (avviser f.eks. 2026-02-30).
 */
export function isValidIsoDate(value: string): boolean {
  const match = ISO_DATE_RE.exec(value);
  if (!match) return false;

  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return (
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day
  );
}

/**
 * Legger til heltall antall dager på en `YYYY-MM-DD`-dato via ren UTC-aritmetikk (immun mot sommertid).
 */
export function addDays(isoDate: string, deltaDays: number): string {
  if (!isValidIsoDate(isoDate)) {
    throw new RangeError(`Ugyldig ISO-dato: ${isoDate}`);
  }
  if (!Number.isInteger(deltaDays)) {
    throw new RangeError(`deltaDays må være heltall: ${deltaDays}`);
  }
  const utcMs = parseIsoDateToUtcMs(isoDate) + deltaDays * MS_PER_DAY;
  const next = new Date(utcMs);
  const year = String(next.getUTCFullYear()).padStart(4, "0");
  const month = String(next.getUTCMonth() + 1).padStart(2, "0");
  const day = String(next.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Antall dager i lukket intervall `[from, to]`.
 */
export function diffDaysInclusive(from: string, to: string): number {
  if (!isValidIsoDate(from) || !isValidIsoDate(to)) {
    throw new RangeError(`Ugyldig datointervall: ${from}..${to}`);
  }
  const diff = Math.round((parseIsoDateToUtcMs(to) - parseIsoDateToUtcMs(from)) / MS_PER_DAY);
  return diff + 1;
}

/**
 * Genererer alle `YYYY-MM-DD`-datoer i intervallet `[from, to]`.
 */
export function listIsoDates(from: string, to: string): string[] {
  const days = diffDaysInclusive(from, to);
  if (days <= 0) {
    return [];
  }
  const result: string[] = [];
  for (let i = 0; i < days; i += 1) {
    result.push(addDays(from, i));
  }
  return result;
}

/**
 * Returnerer siste gyldige prognosedato (`i dag + 9 dager` i Europe/Oslo).
 */
export function getMaxForecastDate(todayOslo: string = getTodayEuropeOslo()): string {
  return addDays(todayOslo, SNOW_FORECAST_HORIZON_DAYS);
}

/**
 * Sjekker om datoen ligger innenfor gyldig seNorge-intervall (`1960-01-01` .. `i dag + 9`).
 */
export function isDateInSeNorgeRange(
  date: string,
  todayOslo: string = getTodayEuropeOslo(),
): boolean {
  if (!isValidIsoDate(date)) return false;
  return date >= SNOW_MIN_DATE && date <= getMaxForecastDate(todayOslo);
}

/**
 * Validerer `from`- og `to`-periode mot seNorge-grenser og maks 366 dager per spørring.
 */
export function validateSnowPeriod(
  from: string | null,
  to: string | null,
  todayOslo: string = getTodayEuropeOslo(),
): SnowPeriodValidationResult {
  if (!from || !to) {
    return {
      ok: false,
      error: "Både fra-dato og til-dato (YYYY-MM-DD) må oppgis.",
    };
  }
  if (!isValidIsoDate(from) || !isValidIsoDate(to)) {
    return {
      ok: false,
      error: "Ugyldig datoformat. Bruk YYYY-MM-DD.",
    };
  }
  if (from > to) {
    return {
      ok: false,
      error: "Fra-dato kan ikke være etter til-dato.",
    };
  }
  const maxDate = getMaxForecastDate(todayOslo);
  if (from < SNOW_MIN_DATE) {
    return {
      ok: false,
      error: `Fra-dato kan ikke være tidligere enn ${SNOW_MIN_DATE}.`,
    };
  }
  if (to > maxDate) {
    return {
      ok: false,
      error: `Til-dato kan ikke være etter siste prognosedag (${maxDate}).`,
    };
  }
  const days = diffDaysInclusive(from, to);
  if (days > SNOW_MAX_PERIOD_DAYS) {
    return {
      ok: false,
      error: `Maks periode per oppslag er ${SNOW_MAX_PERIOD_DAYS} dager.`,
    };
  }
  return { ok: true, from, to, days };
}

/**
 * Returnerer startdato for gjeldende skisesong (1. oktober).
 */
export function getSkiSeasonStart(todayOslo: string): string {
  const match = ISO_DATE_RE.exec(todayOslo);
  if (!match) {
    throw new RangeError(`Ugyldig ISO-dato: ${todayOslo}`);
  }
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const seasonYear = month >= 10 ? year : year - 1;
  return `${seasonYear}-10-01`;
}

/**
 * Beregner datoer for snø-tidslinje/avspilling uten separat modus:
 * - Perioder opp til 40 dager returnerer alle datoer i `[periodFrom, periodTo]` (klampet).
 * - Lengre perioder (f.eks. hel sesong) returnerer de siste 10 dagene frem til `periodTo`.
 */
export function getSliderDates(
  periodFrom: string,
  periodTo: string,
  todayOslo: string,
): readonly string[] {
  const maxDate = getMaxForecastDate(todayOslo);
  const safeFrom = clampDateToSeNorgeRange(periodFrom, todayOslo);
  const safeTo = clampDateToSeNorgeRange(periodTo, todayOslo);
  const end = safeTo < safeFrom ? safeFrom : safeTo;

  if (diffDaysInclusive(safeFrom, end) <= 40) {
    return listIsoDates(safeFrom, end);
  }

  const minEnd = addDays(SNOW_MIN_DATE, SNOW_SLIDER_DAYS - 1);
  const clampedEnd = end < minEnd ? minEnd : end > maxDate ? maxDate : end;
  const start = addDays(clampedEnd, -(SNOW_SLIDER_DAYS - 1));
  return listIsoDates(start, clampedEnd);
}

/**
 * Kort norsk datoformatering (`23. des.`).
 */
export function formatNorwegianDateShort(isoDate: string): string {
  if (!isValidIsoDate(isoDate)) return isoDate;
  const date = new Date(parseIsoDateToUtcMs(isoDate));
  return new Intl.DateTimeFormat("nb-NO", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
  }).format(date);
}

/**
 * Full norsk datoformatering (`23.12.2026`).
 */
export function formatNorwegianDateFull(isoDate: string): string {
  if (!isValidIsoDate(isoDate)) return isoDate;
  const [year, month, day] = isoDate.split("-");
  return `${day}.${month}.${year}`;
}

/**
 * Klamper en dato til gyldig seNorge-intervall (`1960-01-01` .. `i dag + 9`).
 */
export function clampDateToSeNorgeRange(
  isoDate: string,
  todayOslo: string,
): string {
  const maxDate = getMaxForecastDate(todayOslo);
  if (!isValidIsoDate(isoDate)) return todayOslo;
  if (isoDate < SNOW_MIN_DATE) return SNOW_MIN_DATE;
  if (isoDate > maxDate) return maxDate;
  return isoDate;
}

/**
 * Ruller snøkartdatoer over midnatt i `Europe/Oslo`.
 * - Sto brukeren på «i dag» (`selectedDate === prevTodayOslo`), følger valgt dato og aktive rullende perioder med.
 * - Egendefinerte datovalg beholdes, men klampes til gyldig seNorge-intervall.
 */
export function rolloverSnowDates(
  prev: SnowDateState,
  prevTodayOslo: string,
  nextTodayOslo: string,
): SnowDateState {
  if (prevTodayOslo === nextTodayOslo) {
    return prev;
  }

  const deltaDays = diffDaysInclusive(prevTodayOslo, nextTodayOslo) - 1;
  const maxDate = getMaxForecastDate(nextTodayOslo);
  const wasOnToday = prev.selectedDate === prevTodayOslo;

  let { periodFrom, periodTo, selectedDate, tileDate } = prev;

  if (wasOnToday) {
    selectedDate = nextTodayOslo;
    if (prev.tileDate === prevTodayOslo) {
      tileDate = nextTodayOslo;
    }

    if (prev.periodTo === prevTodayOslo) {
      periodTo = nextTodayOslo;
      if (
        prev.periodFrom === addDays(prevTodayOslo, -9) ||
        prev.periodFrom === addDays(prevTodayOslo, -29)
      ) {
        periodFrom = addDays(prev.periodFrom, deltaDays);
      }
    } else if (
      prev.periodFrom === addDays(prevTodayOslo, -9) &&
      prev.periodTo === addDays(prevTodayOslo, 6)
    ) {
      periodFrom = addDays(prev.periodFrom, deltaDays);
      periodTo = addDays(prev.periodTo, deltaDays);
    } else if (
      prev.periodFrom === prevTodayOslo &&
      prev.periodTo === addDays(prevTodayOslo, SNOW_FORECAST_HORIZON_DAYS)
    ) {
      periodFrom = nextTodayOslo;
      periodTo = maxDate;
    }
  }

  periodFrom = clampDateToSeNorgeRange(periodFrom, nextTodayOslo);
  periodTo = clampDateToSeNorgeRange(periodTo, nextTodayOslo);
  if (periodFrom > periodTo) {
    periodFrom = periodTo;
  }
  selectedDate = clampDateToSeNorgeRange(selectedDate, nextTodayOslo);
  tileDate = clampDateToSeNorgeRange(tileDate, nextTodayOslo);

  if (
    periodFrom === prev.periodFrom &&
    periodTo === prev.periodTo &&
    selectedDate === prev.selectedDate &&
    tileDate === prev.tileDate
  ) {
    return prev;
  }

  return { periodFrom, periodTo, selectedDate, tileDate };
}
