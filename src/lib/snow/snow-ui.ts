/**
 * Rene hjelpefunksjoner for Snø-temaet og `SnowBars` uten React-avhengighet,
 * slik at skala, manglende verdier, tastaturnavigasjon og auto-aktivering kan
 * enhetstestes direkte i Vitest (Node-miljø) og Node 22.
 */

import type { MapThemeId } from "@/lib/map-url";
import { isValidIsoDate } from "@/lib/snow/dates";
import type { SnowDailyPoint } from "@/types/snow";

export const SNOW_BARS_MAX_BUTTONS = 40;
export const SNOW_DEFAULT_PAST_OFFSET_DAYS = -9;
export const SNOW_DEFAULT_FORECAST_OFFSET_DAYS = 6;

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseIsoToUtcDate(isoDate: string): Date | null {
  if (!isValidIsoDate(isoDate)) return null;
  const match = ISO_DATE_RE.exec(isoDate);
  if (!match) return null;
  return new Date(
    Date.UTC(
      Number.parseInt(match[1], 10),
      Number.parseInt(match[2], 10) - 1,
      Number.parseInt(match[3], 10),
    ),
  );
}

function roundToDecimals(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Formaterer snøverdi i cm med norsk desimalkomma.
 * Returnerer «—» når verdien mangler (`null`), aldri «0 cm».
 */
export function formatSnowCm(
  value: number | null,
  options?: { readonly decimals?: number; readonly unit?: boolean },
): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const includeUnit = options?.unit ?? true;
  const fixedDecimals = options?.decimals;
  let formatted: string;

  if (typeof fixedDecimals === "number") {
    const rounded = roundToDecimals(value, fixedDecimals);
    formatted = rounded.toFixed(fixedDecimals).replace(".", ",");
  } else {
    const rounded = roundToDecimals(value, 1);
    formatted = Number.isInteger(rounded)
      ? String(rounded)
      : rounded.toFixed(1).replace(".", ",");
  }

  return includeUnit ? `${formatted} cm` : formatted;
}

/**
 * Formaterer endring i snødybde med «+» eller ekte minustegn «−».
 */
export function formatSnowDeltaCm(
  value: number | null,
  options?: { readonly decimals?: number },
): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const decimals = options?.decimals ?? 1;
  const rounded = roundToDecimals(value, decimals);
  const absText = formatSnowCm(Math.abs(rounded), {
    decimals: options?.decimals,
    unit: true,
  });
  if (rounded > 0) return `+${absText}`;
  if (rounded < 0) return `−${absText}`;
  return absText;
}

/**
 * Formaterer koordinat med norsk desimalkomma og himmelretning (`61,292°N`).
 */
export function formatSnowCoord(value: number, pos: string, neg: string): string {
  const dir = value >= 0 ? pos : neg;
  return `${Math.abs(value).toFixed(3).replace(".", ",")}°${dir}`;
}

/**
 * Formaterer ISO-dato som ukedag og dato på norsk (`søndag 27. desember`).
 */
export function formatNorwegianWeekdayDate(isoDate: string): string {
  const date = parseIsoToUtcDate(isoDate);
  if (!date) return isoDate;
  return new Intl.DateTimeFormat("nb-NO", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}

/**
 * Tilgjengelig knappenavn for én dag i `SnowBars`:
 * f.eks. «søndag 27. desember, 88 cm, 22 cm nysnø, prognose».
 */
export function buildSnowBarAriaLabel(day: SnowDailyPoint): string {
  const dateLabel = formatNorwegianWeekdayDate(day.date);
  const depthLabel =
    day.snowDepthCm === null ? "snødybde mangler" : formatSnowCm(day.snowDepthCm);
  const freshLabel =
    day.freshSnowCm === null
      ? "nysnø mangler"
      : `${formatSnowCm(day.freshSnowCm)} nysnø`;
  const kindLabel = day.isForecast ? "prognose" : "beregnet";
  return `${dateLabel}, ${depthLabel}, ${freshLabel}, ${kindLabel}`;
}

export interface SnowBarItem {
  readonly date: string;
  readonly index: number;
  readonly snowDepthCm: number | null;
  readonly freshSnowCm: number | null;
  readonly isForecast: boolean;
  readonly isMissing: boolean;
  readonly isZeroDepth: boolean;
  readonly heightPercent: number;
  readonly freshHeightPercent: number;
  readonly ariaLabel: string;
}

export type SnowPeriodKind = "empty" | "past-only" | "forecast-only" | "mixed";

export interface SnowBarLayout {
  readonly bars: readonly SnowBarItem[];
  readonly maxDepthCm: number | null;
  readonly maxFreshCm: number | null;
  readonly scaleMax: number;
  readonly maxLabel: string;
  readonly useSliderFallback: boolean;
  readonly periodKind: SnowPeriodKind;
  readonly allZero: boolean;
  readonly hasMissingDepth: boolean;
}

/**
 * Klassifiserer om perioden bare har historikk, bare prognose, eller begge deler.
 */
export function getSnowPeriodKind(daily: readonly SnowDailyPoint[]): SnowPeriodKind {
  if (daily.length === 0) return "empty";
  let hasPast = false;
  let hasForecast = false;
  for (const day of daily) {
    if (day.isForecast) {
      hasForecast = true;
    } else {
      hasPast = true;
    }
    if (hasPast && hasForecast) return "mixed";
  }
  return hasForecast ? "forecast-only" : "past-only";
}

/**
 * Returnerer `true` når perioden har minst én ikke-manglende verdi og alle er 0 cm.
 */
export function isAllZeroSnowPeriod(daily: readonly SnowDailyPoint[]): boolean {
  let hasAnyValue = false;
  for (const day of daily) {
    if (day.snowDepthCm !== null) {
      hasAnyValue = true;
      if (day.snowDepthCm > 0) return false;
    }
    if (day.freshSnowCm !== null) {
      hasAnyValue = true;
      if (day.freshSnowCm > 0) return false;
    }
  }
  return hasAnyValue;
}

/**
 * Beregner søylehøyder (fra 0 til maksverdi), manglende-verdier-flagg og fallback
 * til én skyvekontroll når perioden har flere enn 40 dager.
 */
export function computeSnowBarLayout(daily: readonly SnowDailyPoint[]): SnowBarLayout {
  let maxDepthCm: number | null = null;
  let maxFreshCm: number | null = null;
  let hasMissingDepth = false;

  for (const day of daily) {
    if (day.snowDepthCm === null) {
      hasMissingDepth = true;
    } else if (maxDepthCm === null || day.snowDepthCm > maxDepthCm) {
      maxDepthCm = day.snowDepthCm;
    }
    if (day.freshSnowCm !== null && (maxFreshCm === null || day.freshSnowCm > maxFreshCm)) {
      maxFreshCm = day.freshSnowCm;
    }
  }

  const rawScaleMax = Math.max(maxDepthCm ?? 0, maxFreshCm ?? 0);
  const scaleMax = rawScaleMax > 0 ? rawScaleMax : 1;
  const maxLabel =
    maxDepthCm === null && maxFreshCm === null ? "—" : formatSnowCm(rawScaleMax);

  const bars: SnowBarItem[] = daily.map((day, index) => {
    const isMissing = day.snowDepthCm === null;
    const isZeroDepth = day.snowDepthCm === 0;
    const heightPercent =
      day.snowDepthCm === null || day.snowDepthCm <= 0
        ? 0
        : Math.min(100, (day.snowDepthCm / scaleMax) * 100);
    const freshHeightPercent =
      day.freshSnowCm === null || day.freshSnowCm <= 0
        ? 0
        : Math.min(100, (day.freshSnowCm / scaleMax) * 100);

    return {
      date: day.date,
      index,
      snowDepthCm: day.snowDepthCm,
      freshSnowCm: day.freshSnowCm,
      isForecast: day.isForecast,
      isMissing,
      isZeroDepth,
      heightPercent,
      freshHeightPercent,
      ariaLabel: buildSnowBarAriaLabel(day),
    };
  });

  return {
    bars,
    maxDepthCm,
    maxFreshCm,
    scaleMax,
    maxLabel,
    useSliderFallback: daily.length > SNOW_BARS_MAX_BUTTONS,
    periodKind: getSnowPeriodKind(daily),
    allZero: isAllZeroSnowPeriod(daily),
    hasMissingDepth,
  };
}

/**
 * Finner aktiv indeks for roving `tabindex` (faller tilbake til siste dag hvis `selectedDate` er utenfor).
 */
export function resolveActiveSnowBarIndex(
  daily: readonly SnowDailyPoint[],
  selectedDate: string,
): number {
  if (daily.length === 0) return 0;
  const idx = daily.findIndex((day) => day.date === selectedDate);
  return idx >= 0 ? idx : daily.length - 1;
}

/**
 * Returnerer neste indeks for piltaster/Home/End i `SnowBars`, eller `null` for andre taster.
 */
export function getNextSnowBarIndex(
  currentIndex: number,
  key: string,
  length: number,
): number | null {
  if (length <= 0) return null;
  const safeCurrent = Math.min(length - 1, Math.max(0, currentIndex));
  switch (key) {
    case "ArrowLeft":
      return Math.max(0, safeCurrent - 1);
    case "ArrowRight":
      return Math.min(length - 1, safeCurrent + 1);
    case "Home":
      return 0;
    case "End":
      return length - 1;
    default:
      return null;
  }
}

export interface SnowAutoEnableInput {
  readonly event: "initial-url" | "theme-change" | "user-toggle-off";
  readonly nextTheme: MapThemeId;
  readonly snowEnabled: boolean;
  readonly alreadyHandled: boolean;
}

export interface SnowAutoEnableDecision {
  readonly shouldEnable: boolean;
  readonly nextHandled: boolean;
}

/**
 * Regel for automatisk påslåing av snølaget (`task-023`, Spec 12):
 * - Første besøk i temaet «Snø» slår på snølaget.
 * - Kommer brukeren via URL med `tema=sno` uten `snow` i `layers`, respekteres URL-en.
 * - Slår brukeren laget av, skal det aldri slås på igjen ved temabytte.
 */
export function evaluateSnowAutoEnable({
  event,
  nextTheme,
  snowEnabled,
  alreadyHandled,
}: SnowAutoEnableInput): SnowAutoEnableDecision {
  if (event === "user-toggle-off") {
    return { shouldEnable: false, nextHandled: true };
  }

  if (event === "initial-url") {
    if (nextTheme === "snow" || snowEnabled) {
      return { shouldEnable: false, nextHandled: true };
    }
    return { shouldEnable: false, nextHandled: alreadyHandled };
  }

  // event === "theme-change"
  if (nextTheme !== "snow") {
    return { shouldEnable: false, nextHandled: alreadyHandled };
  }
  if (snowEnabled || alreadyHandled) {
    return { shouldEnable: false, nextHandled: true };
  }
  return { shouldEnable: true, nextHandled: true };
}
