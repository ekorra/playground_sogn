import type {
  WeatherDay,
  WeatherDaySummary,
  WeatherHourlyEntry,
} from "@/types/weather";

const OSLO_TIME_ZONE = "Europe/Oslo";
const MS_PER_HOUR = 60 * 60 * 1000;
const STEP_EPSILON = 1e-6;
const NOON_MINUTES = 12 * 60;
const DAY_SYMBOL_WINDOW_START_MINUTES = 8 * 60;
const DAY_SYMBOL_WINDOW_END_MINUTES = 16 * 60;

export const MAX_WEATHER_DAYS = 10;
export const MIN_LAST_DAY_COVERAGE_HOURS = 12;

export type WeatherStepHours = 1 | 6 | null;

export interface BuildWeatherDaysOptions {
  /** Utelat dager før denne `YYYY-MM-DD`-datoen i `Europe/Oslo`. */
  readonly minDate?: string;
  /** Maks antall dager i resultatet (standard: 10). */
  readonly maxDays?: number;
}

interface OsloDateTimeParts {
  readonly date: string;
  readonly hour: number;
  readonly minute: number;
}

interface TimedEntry {
  readonly entry: WeatherHourlyEntry;
  readonly timeMs: number;
  readonly oslo: OsloDateTimeParts;
}

const osloDateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: OSLO_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function parseOsloDateTimeFromMs(timeMs: number): OsloDateTimeParts {
  const parts = osloDateTimeFormatter.formatToParts(new Date(timeMs));
  const read = (type: Intl.DateTimeFormatPartTypes): string => {
    const value = parts.find((part) => part.type === type)?.value;
    if (!value) {
      throw new Error(`Kunne ikke lese ${type} for Europe/Oslo`);
    }
    return value;
  };

  const year = read("year");
  const month = read("month");
  const day = read("day");
  const hour = Number.parseInt(read("hour"), 10) % 24;
  const minute = Number.parseInt(read("minute"), 10);

  return {
    date: `${year}-${month}-${day}`,
    hour,
    minute,
  };
}

/**
 * Formaterer et tidspunkt (epoch-ms) som `YYYY-MM-DD` i `Europe/Oslo`.
 */
export function formatOsloDate(timeMs: number): string {
  return parseOsloDateTimeFromMs(timeMs).date;
}

function toFiniteNumber(value: number | null | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return null;
  }
  return Object.is(value, -0) ? 0 : value;
}

function roundPrecipitation(value: number): number {
  const rounded = Math.round(value * 100) / 100;
  return rounded === 0 ? 0 : rounded;
}

function toSortedTimedEntries(entries: readonly WeatherHourlyEntry[]): TimedEntry[] {
  const timed: TimedEntry[] = [];
  for (const entry of entries) {
    const timeMs = Date.parse(entry.time);
    if (!Number.isFinite(timeMs)) continue;
    timed.push({
      entry,
      timeMs,
      oslo: parseOsloDateTimeFromMs(timeMs),
    });
  }
  timed.sort((a, b) => a.timeMs - b.timeMs);
  return timed;
}

/**
 * Grupperer tidsseriesteg etter lokal kalenderdato (`YYYY-MM-DD`) i `Europe/Oslo`.
 * Returnerer et `Map` sortert kronologisk på tidspunkt.
 */
export function groupByOsloDate(
  entries: readonly WeatherHourlyEntry[],
): Map<string, WeatherHourlyEntry[]> {
  const grouped = new Map<string, WeatherHourlyEntry[]>();
  for (const { entry, oslo } of toSortedTimedEntries(entries)) {
    const bucket = grouped.get(oslo.date);
    if (bucket) {
      bucket.push(entry);
    } else {
      grouped.set(oslo.date, [entry]);
    }
  }
  return grouped;
}

/**
 * Bestemmer hvilken nedbøroppløsning (`1`, `6` eller `null`) et steg skal bruke
 * ut fra avstanden til neste steg i serien, for å unngå dobbelttelling i overgangen
 * mellom 1-timers- og 6-timerssteg.
 */
export function inferStepHours(
  entry: WeatherHourlyEntry,
  nextEntry: WeatherHourlyEntry | undefined,
  prevStepHours: WeatherStepHours = null,
): WeatherStepHours {
  const currMs = Date.parse(entry.time);
  if (!Number.isFinite(currMs)) {
    return null;
  }

  const has1h = toFiniteNumber(entry.precipitation1hMm) !== null;
  const has6h = toFiniteNumber(entry.precipitation6hMm) !== null;

  if (nextEntry !== undefined) {
    const nextMs = Date.parse(nextEntry.time);
    if (Number.isFinite(nextMs)) {
      const diffHours = (nextMs - currMs) / MS_PER_HOUR;

      if (Math.abs(diffHours - 1) < STEP_EPSILON) {
        return 1;
      }
      if (Math.abs(diffHours - 6) < STEP_EPSILON) {
        return 6;
      }
      if (diffHours < 1) {
        return null;
      }
      if (diffHours < 6) {
        return has1h ? 1 : null;
      }
      if (has6h) {
        return 6;
      }
      if (has1h) {
        return 1;
      }
      return null;
    }
  }

  if (prevStepHours === 1) {
    return has1h ? 1 : null;
  }
  if (prevStepHours === 6) {
    return has6h ? 6 : null;
  }
  if (has1h) {
    return 1;
  }
  if (has6h) {
    return 6;
  }
  return null;
}

function getStepPrecipitation(
  entry: WeatherHourlyEntry,
  stepHours: WeatherStepHours,
): number | null {
  if (stepHours === 1) {
    return toFiniteNumber(entry.precipitation1hMm);
  }
  if (stepHours === 6) {
    return toFiniteNumber(entry.precipitation6hMm);
  }
  return null;
}

function resolveSteps(entries: readonly WeatherHourlyEntry[]): WeatherStepHours[] {
  const steps: WeatherStepHours[] = [];
  let prevStep: WeatherStepHours = null;

  for (let i = 0; i < entries.length; i += 1) {
    const step = inferStepHours(entries[i], entries[i + 1], prevStep);
    steps.push(step);
    if (step !== null) {
      prevStep = step;
    }
  }

  return steps;
}

function pickRepresentativeSymbol(entries: readonly WeatherHourlyEntry[]): string | null {
  let bestWindowSymbol: string | null = null;
  let bestWindowDistance = Number.POSITIVE_INFINITY;
  let bestFallbackSymbol: string | null = null;
  let bestFallbackDistance = Number.POSITIVE_INFINITY;

  for (const entry of entries) {
    const symbol = entry.symbolCode?.trim();
    if (!symbol) continue;

    const timeMs = Date.parse(entry.time);
    if (!Number.isFinite(timeMs)) continue;

    const oslo = parseOsloDateTimeFromMs(timeMs);
    const localMinutes = oslo.hour * 60 + oslo.minute;
    const distance = Math.abs(localMinutes - NOON_MINUTES);

    if (
      localMinutes >= DAY_SYMBOL_WINDOW_START_MINUTES &&
      localMinutes <= DAY_SYMBOL_WINDOW_END_MINUTES
    ) {
      if (distance < bestWindowDistance) {
        bestWindowDistance = distance;
        bestWindowSymbol = symbol;
      }
    }

    if (distance < bestFallbackDistance) {
      bestFallbackDistance = distance;
      bestFallbackSymbol = symbol;
    }
  }

  return bestWindowSymbol ?? bestFallbackSymbol;
}

/**
 * Oppsummerer én dag (`YYYY-MM-DD` i `Europe/Oslo`) til `WeatherDaySummary`.
 * Manglende felter returneres alltid som `null`, aldri `0`.
 * Send inn `stepHoursByEntry` fra `buildWeatherDays` for korrekt håndtering over midnatt.
 */
export function summarizeDay(
  date: string,
  entries: readonly WeatherHourlyEntry[],
  stepHoursByEntry?: readonly WeatherStepHours[],
): WeatherDaySummary {
  const steps = stepHoursByEntry ?? resolveSteps(entries);

  let temperatureMinC: number | null = null;
  let temperatureMaxC: number | null = null;
  let windMaxMs: number | null = null;
  let windMaxDirectionDeg: number | null = null;
  let gustMaxMs: number | null = null;
  let precipitationSum = 0;
  let hasPrecipitation = false;
  let coverageHours = 0;

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    const step = steps[i] ?? null;

    const temp = toFiniteNumber(entry.temperatureC);
    if (temp !== null) {
      if (temperatureMinC === null || temp < temperatureMinC) {
        temperatureMinC = temp;
      }
      if (temperatureMaxC === null || temp > temperatureMaxC) {
        temperatureMaxC = temp;
      }
    }

    const wind = toFiniteNumber(entry.windSpeedMs);
    if (wind !== null && (windMaxMs === null || wind > windMaxMs)) {
      windMaxMs = wind;
      windMaxDirectionDeg = toFiniteNumber(entry.windDirectionDeg);
    }

    const gust = toFiniteNumber(entry.windGustMs);
    if (gust !== null && (gustMaxMs === null || gust > gustMaxMs)) {
      gustMaxMs = gust;
    }

    if (step !== null) {
      coverageHours += step;
      const precip = getStepPrecipitation(entry, step);
      if (precip !== null) {
        precipitationSum += precip;
        hasPrecipitation = true;
      }
    }
  }

  return {
    date,
    temperatureMinC,
    temperatureMaxC,
    windMaxMs,
    windMaxDirectionDeg,
    gustMaxMs,
    precipitationMm: hasPrecipitation ? roundPrecipitation(precipitationSum) : null,
    symbolCode: pickRepresentativeSymbol(entries),
    coverageHours,
  };
}

/**
 * Bygger opptil 10 dager (`WeatherDay[]`) fra en full MET-tidsserie.
 * Steglengder beregnes på hele serien før gruppering per dato i `Europe/Oslo`,
 * slik at 6-timerssteg som krysser midnatt føres på dagen de starter og siste steg
 * i serien håndteres riktig. Siste dag droppes når det finnes flere dager og den
 * dekker mindre enn 12 timer.
 */
export function buildWeatherDays(
  entries: readonly WeatherHourlyEntry[],
  options: BuildWeatherDaysOptions = {},
): WeatherDay[] {
  const maxDays = options.maxDays ?? MAX_WEATHER_DAYS;
  if (maxDays <= 0) {
    return [];
  }

  const timedEntries = toSortedTimedEntries(entries);
  if (timedEntries.length === 0) {
    return [];
  }

  const sortedEntries = timedEntries.map((item) => item.entry);
  const globalSteps = resolveSteps(sortedEntries);

  const groupedEntries = new Map<string, WeatherHourlyEntry[]>();
  const groupedSteps = new Map<string, WeatherStepHours[]>();

  for (let i = 0; i < timedEntries.length; i += 1) {
    const { entry, oslo } = timedEntries[i];
    const step = globalSteps[i];

    const entryBucket = groupedEntries.get(oslo.date);
    const stepBucket = groupedSteps.get(oslo.date);
    if (entryBucket && stepBucket) {
      entryBucket.push(entry);
      stepBucket.push(step);
    } else {
      groupedEntries.set(oslo.date, [entry]);
      groupedSteps.set(oslo.date, [step]);
    }
  }

  const days: WeatherDay[] = [];
  for (const [date, dayEntries] of groupedEntries.entries()) {
    if (options.minDate && date < options.minDate) {
      continue;
    }

    const daySteps = groupedSteps.get(date) ?? [];
    const stepHours: 1 | 6 = daySteps.includes(6) ? 6 : 1;
    days.push({
      date,
      stepHours,
      summary: summarizeDay(date, dayEntries, daySteps),
      entries: dayEntries,
    });
  }

  if (
    days.length > 1 &&
    days[days.length - 1].summary.coverageHours < MIN_LAST_DAY_COVERAGE_HOURS
  ) {
    days.pop();
  }

  return days.slice(0, maxDays);
}
