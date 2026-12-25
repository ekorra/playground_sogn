/**
 * Delte norske tall-, vær- og tidsformateringshjelpere for hele appen (Spec 12 / task-024).
 *
 * Regler:
 * - Norsk desimalkomma (`,`), aldri desimalpunktum.
 * - Ekte minustegn (`−`, U+2212), aldri ASCII bindestrek (`-`).
 * - Normaliserer verdier som avrundes til null (f.eks. `-0.04` -> `0`, aldri `−0`).
 * - Returnerer tankestrek (`–`) når tallverdi mangler — fabrikerer aldri `0`.
 * - Vindkast vises kun når det er minst `WIND_GUST_THRESHOLD_MS` (3 m/s) over middelvinden.
 */

export const MINUS_SIGN = "\u2212";
export const EMPTY_VALUE = "–";
export const WIND_GUST_THRESHOLD_MS = 3;

const FLOAT_EPSILON = 1e-9;

const COMPASS_WORDS_NB: Readonly<Record<string, string>> = {
  N: "nord",
  NØ: "nordøst",
  Ø: "øst",
  SØ: "sørøst",
  S: "sør",
  SV: "sørvest",
  V: "vest",
  NV: "nordvest",
};

function isFiniteNumber(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/**
 * Avrunder et tall til `decimals` desimaler og normaliserer `-0` / små negative
 * verdier som avrundes til null (f.eks. `-0.04` -> `0`).
 */
export function roundNormalized(value: number, decimals = 0): number {
  const safeDecimals = Math.max(0, Math.trunc(decimals));
  const factor = 10 ** safeDecimals;
  const rounded = Math.round(value * factor) / factor;
  return rounded === 0 ? 0 : rounded;
}

/**
 * Formaterer tall med norsk desimalkomma og ekte minustegn (`−`).
 * Returnerer `–` når verdien er `null`, `undefined`, `NaN` eller uendelig.
 */
export function formatNumber(
  value: number | null | undefined,
  decimals = 1,
  unit?: string,
): string {
  if (!isFiniteNumber(value)) {
    return EMPTY_VALUE;
  }
  const safeDecimals = Math.max(0, Math.trunc(decimals));
  const rounded = roundNormalized(value, safeDecimals);
  const fixed =
    rounded === 0
      ? (0).toFixed(safeDecimals)
      : rounded.toFixed(safeDecimals).replace("-", MINUS_SIGN);
  const formatted = fixed.replace(".", ",");
  return unit ? `${formatted} ${unit}` : formatted;
}

/**
 * Formaterer temperatur i °C (standard 1 desimal, f.eks. `−4,2 °C`).
 */
export function formatTemperature(
  value: number | null | undefined,
  decimals = 1,
): string {
  return formatNumber(value, decimals, "°C");
}

/**
 * Formaterer kompakt temperatur med gradtegn (f.eks. `−4°` eller `0°`).
 */
export function formatShortTemperature(
  value: number | null | undefined,
  decimals = 0,
): string {
  if (!isFiniteNumber(value)) {
    return EMPTY_VALUE;
  }
  return `${formatNumber(value, decimals)}°`;
}

/**
 * Returnerer `true` kun når både middelvind og vindkast er gyldige tall og
 * kastet er minst `thresholdMs` (standard 3 m/s) høyere enn middelvinden.
 */
export function shouldShowWindGust(
  windSpeedMs: number | null | undefined,
  windGustMs: number | null | undefined,
  thresholdMs = WIND_GUST_THRESHOLD_MS,
): boolean {
  if (!isFiniteNumber(windSpeedMs) || !isFiniteNumber(windGustMs)) {
    return false;
  }
  return windGustMs - windSpeedMs >= thresholdMs - FLOAT_EPSILON;
}

export interface FormatWindOptions {
  readonly decimals?: number;
  readonly compact?: boolean;
}

/**
 * Formaterer vindstyrke, retning og vindkast (kun når kast er >= 3 m/s over middelvind).
 */
export function formatWind(
  windSpeedMs: number | null | undefined,
  windGustMs: number | null | undefined,
  direction?: string | null,
  options: FormatWindOptions = {},
): string {
  if (!isFiniteNumber(windSpeedMs)) {
    return EMPTY_VALUE;
  }
  const decimals = options.decimals ?? 1;
  const speedText = formatNumber(windSpeedMs, decimals, "m/s");
  const showGust = shouldShowWindGust(windSpeedMs, windGustMs);
  const gustText = showGust ? formatNumber(windGustMs, decimals) : null;
  const dirPart = direction ? ` ${direction}` : "";

  if (options.compact) {
    return gustText ? `${speedText}${dirPart} (kast ${gustText})` : `${speedText}${dirPart}`;
  }
  return gustText ? `${speedText} (kast ${gustText})${dirPart}` : `${speedText}${dirPart}`;
}

/**
 * Formaterer nedbør (1t eller 6t) uten å fabrikere `0` når begge verdier mangler.
 */
export function formatPrecipitation(
  mm1h: number | null | undefined,
  mm6h?: number | null,
): string {
  if (isFiniteNumber(mm1h)) {
    return formatNumber(mm1h, 1, "mm/t");
  }
  if (isFiniteNumber(mm6h)) {
    return formatNumber(mm6h, 1, "mm/6t");
  }
  return EMPTY_VALUE;
}

/**
 * Formaterer snødybde i hele centimeter, eller `–` når verdien mangler.
 */
export function formatSnowDepthCm(value: number | null | undefined): string {
  return formatNumber(value, 0, "cm");
}

/**
 * Formaterer sikt i meter eller kilometer (norsk komma over 1000 m).
 */
export function formatVisibility(meters: number | null | undefined): string {
  if (!isFiniteNumber(meters)) {
    return EMPTY_VALUE;
  }
  if (meters >= 1000) {
    return formatNumber(meters / 1000, 1, "km");
  }
  return formatNumber(meters, 0, "m");
}

/**
 * Formaterer snødybde på vegbane i mm eller cm (når >= 10 mm).
 */
export function formatRoadSnowDepth(mm: number | null | undefined): string {
  if (!isFiniteNumber(mm)) {
    return EMPTY_VALUE;
  }
  if (mm >= 10) {
    return formatNumber(mm / 10, 1, "cm");
  }
  return formatNumber(mm, 0, "mm");
}

/**
 * Formaterer ISO-tidspunkt som `HH:mm` i `Europe/Oslo`.
 * Returnerer `null` ved manglende eller ugyldig dato.
 */
export function formatTimeOslo(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("nb-NO", {
    timeZone: "Europe/Oslo",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

/**
 * Formaterer ISO-tidspunkt som dato og klokkeslett i `Europe/Oslo`.
 * Returnerer `null` ved manglende eller ugyldig dato.
 */
export function formatDateTimeOslo(
  iso: string | null | undefined,
  includeYear = false,
): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("nb-NO", {
    timeZone: "Europe/Oslo",
    day: "2-digit",
    month: "2-digit",
    ...(includeYear ? { year: "numeric" as const } : {}),
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

/**
 * Tydelig merking av måletidspunkt, f.eks. «Målt kl. 08:20».
 */
export function formatMeasuredTimeLabel(iso: string | null | undefined): string {
  const time = formatTimeOslo(iso);
  return time ? `Målt kl. ${time}` : "Måletid ukjent";
}

function formatSpokenTemperature(tempC: number | null | undefined): string {
  if (!isFiniteNumber(tempC)) {
    return "ukjent temperatur";
  }
  const rounded = roundNormalized(tempC, 0);
  const abs = Math.abs(rounded);
  const unit = abs === 1 ? "grad" : "grader";
  if (rounded < 0) {
    return `minus ${abs} ${unit}`;
  }
  return `${abs} ${unit}`;
}

export interface SpotRowAriaLabelInput {
  readonly name: string;
  readonly elevationM: number;
  readonly unavailable?: boolean;
  readonly weatherLabel?: string | null;
  readonly temperatureC?: number | null;
  readonly windSpeedMs?: number | null;
  readonly windGustMs?: number | null;
  readonly windDirection?: string | null;
}

/**
 * Bygger norsk skjermlesernavn for en stedrad i Vær-temaet:
 * «Togga, 1205 moh., tåke, minus 1 grad, vind 8 meter per sekund fra vest, kast 14».
 */
export function formatSpotRowAriaLabel({
  name,
  elevationM,
  unavailable = false,
  weatherLabel,
  temperatureC,
  windSpeedMs,
  windGustMs,
  windDirection,
}: SpotRowAriaLabelInput): string {
  const header = `${name}, ${elevationM} moh.`;
  if (unavailable) {
    return `${header}, ikke tilgjengelig`;
  }

  const parts = [header];

  const trimmedWeather = weatherLabel?.trim();
  if (trimmedWeather) {
    parts.push(trimmedWeather.toLowerCase());
  }

  parts.push(formatSpokenTemperature(temperatureC));

  if (isFiniteNumber(windSpeedMs)) {
    const roundedWind = roundNormalized(windSpeedMs, 0);
    const directionWord = windDirection
      ? COMPASS_WORDS_NB[windDirection.trim().toUpperCase()]
      : undefined;
    let windPhrase = `vind ${roundedWind} meter per sekund`;
    if (directionWord) {
      windPhrase += ` fra ${directionWord}`;
    }
    if (shouldShowWindGust(windSpeedMs, windGustMs)) {
      windPhrase += `, kast ${roundNormalized(windGustMs as number, 0)}`;
    }
    parts.push(windPhrase);
  } else {
    parts.push("ukjent vind");
  }

  return parts.join(", ");
}
