/**
 * Rene hjelpefunksjoner for felles dagstripe (Spec 13, `task-028`) uten React-
 * avhengighet slik at alle tilstander kan enhetstestes i Vitest og Node 22.
 */

import {
  DANGER_LEVEL_META,
  INDRE_SOGN_REGION_NAME,
  VARSOM_FORECAST_DAYS,
} from "@/config/avalanche";
import {
  addDays,
  clampDateToSeNorgeRange,
  diffDaysInclusive,
  isValidIsoDate,
} from "@/lib/snow/dates";
import type {
  AvalancheDangerLevel,
  AvalancheDayForecast,
  AvalancheForecastResponse,
} from "@/types/avalanche";
import type { SnowDailyPoint } from "@/types/snow";

/** Antall dager i dagstripen (`i dag` t.o.m. `i dag + 9`). */
export const DAY_STRIP_DAYS = 10;

/**
 * Verifisert snødøgntekst basert på `https://www.senorge.no/compare`:
 * `sd` gjelder kl. 07 denne dagen, mens `sdfsw` (nysnødybde) gjelder
 * «denne dagen (til kl 07 neste dag)».
 */
export const DAY_STRIP_SNOW_DAY_NOTE =
  "Nysnø gjelder fra kl. 07 denne dagen til kl. 07 neste dag (seNorge).";

export type DayStripDangerStatus =
  | "forecast"
  | "tendency"
  | "not-assessed"
  | "none"
  | "loading"
  | "error";

export interface DayStripItem {
  readonly date: string;
  readonly isToday: boolean;
  readonly weekdayShort: string;
  readonly mobileLabel: string;
  readonly dayOfMonth: string;
  readonly dangerStatus: DayStripDangerStatus;
  readonly dangerLevel: AvalancheDangerLevel | null;
  readonly freshSnowCm: number | null;
  readonly ariaLabel: string;
}

export interface BuildDayStripInput {
  readonly today: string;
  readonly forecast: AvalancheForecastResponse | null;
  readonly forecastLoading?: boolean;
  readonly forecastError?: boolean;
  readonly snowDaily: readonly SnowDailyPoint[] | null;
  readonly snowLoading?: boolean;
  readonly snowError?: boolean;
}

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

function capitalizeFirst(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatWeekdayShort(isoDate: string): string {
  const date = parseIsoToUtcDate(isoDate);
  if (!date) return isoDate;
  const raw = new Intl.DateTimeFormat("nb-NO", {
    timeZone: "UTC",
    weekday: "short",
  })
    .format(date)
    .replace(/\.$/, "");
  return capitalizeFirst(raw);
}

function formatWeekdayAndFullDate(isoDate: string): string {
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
 * Formaterer kort dato for historisk banner («Viser 18. desember»).
 */
export function formatNorwegianDayMonth(isoDate: string): string {
  const date = parseIsoToUtcDate(isoDate);
  if (!date) return isoDate;
  return new Intl.DateTimeFormat("nb-NO", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
  }).format(date);
}

export function formatHistoricBannerText(selectedDay: string): string {
  return `Viser ${formatNorwegianDayMonth(selectedDay)}`;
}

/**
 * Finner skredvarsel for eksakt kalenderdato (`validFrom.slice(0, 10)`).
 * Faller aldri tilbake til indeks 0, slik at dager uten varsel vises ærlig.
 */
export function findAvalancheDayForDate(
  forecast: AvalancheForecastResponse | null | undefined,
  date: string,
): AvalancheDayForecast | null {
  if (!forecast || !isValidIsoDate(date)) return null;
  return forecast.days.find((day) => day.validFrom.slice(0, 10) === date) ?? null;
}

/**
 * Formaterer nysnøverdi kompakt for dagstripen (uten «cm»-suffiks så tosifrede
 * verdier får god luft mellom cellene; enhet står i bildetekst og `ariaLabel`).
 * Manglende verdi (`null`) vises som «–», aldri «0».
 */
export function formatFreshSnowCompact(cm: number | null): string {
  if (cm === null || !Number.isFinite(cm)) {
    return "–";
  }
  const rounded = Math.round(cm * 10) / 10;
  const normalized = Object.is(rounded, -0) ? 0 : rounded;
  return Number.isInteger(normalized)
    ? String(normalized)
    : normalized.toFixed(1).replace(".", ",");
}

export function buildDayStripCaption(
  placeName: string,
  regionName: string = INDRE_SOGN_REGION_NAME,
): { readonly summary: string; readonly snowDayNote: string } {
  const safePlace = placeName.trim() || "Rindabotn";
  return {
    summary: `Faregrad for ${regionName}. Nysnø ved ${safePlace} (cm).`,
    snowDayNote: DAY_STRIP_SNOW_DAY_NOTE,
  };
}

function buildDangerAriaPart(
  status: DayStripDangerStatus,
  level: AvalancheDangerLevel | null,
): string {
  switch (status) {
    case "forecast":
      if (level === null) return "ikke varslet ennå";
      return `faregrad ${level} ${DANGER_LEVEL_META[level].label.toLowerCase()}`;
    case "tendency":
      if (level === null) return "tendens";
      return `faregrad ${level} ${DANGER_LEVEL_META[level].label.toLowerCase()}, tendens`;
    case "not-assessed":
      return "faregrad ikke vurdert";
    case "loading":
      return "faregrad laster";
    case "error":
      return "faregrad utilgjengelig";
    case "none":
    default:
      return "ikke varslet ennå";
  }
}

function buildFreshSnowAriaPart(
  cm: number | null,
  snowLoading?: boolean,
  snowError?: boolean,
): string {
  if (cm !== null && Number.isFinite(cm)) {
    return `${formatFreshSnowCompact(cm)} cm nysnø`;
  }
  if (snowLoading) return "nysnø laster";
  if (snowError) return "nysnø utilgjengelig";
  return "nysnø mangler";
}

/**
 * Bygger de 10 dagene (`i dag` .. `i dag + 9`) til felles `DayStrip`.
 * Varsom-feil viser «!» på de tre første dagene (`VARSOM_FORECAST_DAYS`).
 */
export function buildDayStrip({
  today,
  forecast,
  forecastLoading = false,
  forecastError = false,
  snowDaily,
  snowLoading = false,
  snowError = false,
}: BuildDayStripInput): DayStripItem[] {
  const snowByDate = new Map<string, SnowDailyPoint>();
  if (snowDaily) {
    for (const point of snowDaily) {
      snowByDate.set(point.date, point);
    }
  }

  const items: DayStripItem[] = [];
  for (let index = 0; index < DAY_STRIP_DAYS; index += 1) {
    const date = addDays(today, index);
    const isToday = index === 0;
    const weekdayShort = formatWeekdayShort(date);
    const dayOfMonth = String(Number.parseInt(date.slice(8, 10), 10));

    const matchedForecast = findAvalancheDayForDate(forecast, date);
    let dangerStatus: DayStripDangerStatus;
    let dangerLevel: AvalancheDangerLevel | null = null;

    if (matchedForecast) {
      if (matchedForecast.dangerLevel === 0 || matchedForecast.isNotAssessed) {
        dangerStatus = "not-assessed";
        dangerLevel = 0;
      } else if (matchedForecast.isTendency) {
        dangerStatus = "tendency";
        dangerLevel = matchedForecast.dangerLevel;
      } else {
        dangerStatus = "forecast";
        dangerLevel = matchedForecast.dangerLevel;
      }
    } else if (forecastLoading && index < VARSOM_FORECAST_DAYS) {
      dangerStatus = "loading";
    } else if (forecastError && index < VARSOM_FORECAST_DAYS) {
      dangerStatus = "error";
    } else {
      dangerStatus = "none";
    }

    const matchedSnow = snowByDate.get(date);
    const rawFresh = matchedSnow?.freshSnowCm ?? null;
    const freshSnowCm =
      rawFresh !== null && Number.isFinite(rawFresh) ? rawFresh : null;

    const dateAria = formatWeekdayAndFullDate(date);
    const dangerAria = buildDangerAriaPart(dangerStatus, dangerLevel);
    const snowAria = buildFreshSnowAriaPart(freshSnowCm, snowLoading, snowError);
    const ariaLabel = `${dateAria}, ${dangerAria}, ${snowAria}`;

    items.push({
      date,
      isToday,
      weekdayShort,
      mobileLabel: isToday ? "I dag" : weekdayShort,
      dayOfMonth,
      dangerStatus,
      dangerLevel,
      freshSnowCm,
      ariaLabel,
    });
  }

  return items;
}

export function isDayInStrip(selectedDay: string, todayOslo: string): boolean {
  if (!isValidIsoDate(selectedDay) || !isValidIsoDate(todayOslo)) return false;
  return (
    selectedDay >= todayOslo &&
    selectedDay <= addDays(todayOslo, DAY_STRIP_DAYS - 1)
  );
}

export function isHistoricDay(selectedDay: string, todayOslo: string): boolean {
  if (!isValidIsoDate(selectedDay) || !isValidIsoDate(todayOslo)) return false;
  return selectedDay < todayOslo;
}

/**
 * Ruller valgt dag over midnatt i `Europe/Oslo`:
 * sto brukeren på i dag, følger valget med; ellers beholdes datoen
 * klampet til gyldig seNorge-intervall.
 */
export function rolloverSelectedDay(
  prevSelectedDay: string,
  prevTodayOslo: string,
  nextTodayOslo: string,
): string {
  if (prevTodayOslo === nextTodayOslo) return prevSelectedDay;
  if (prevSelectedDay === prevTodayOslo) return nextTodayOslo;
  return clampDateToSeNorgeRange(prevSelectedDay, nextTodayOslo);
}

/**
 * Roving `tabindex`-tastaturnavigasjon for dagstripen.
 */
export function getNextDayStripIndex(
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

/**
 * Returnerer `true` dersom et eksisterende snøpunkt-svar dekker alle
 * 10 dagene i dagstripen (`[todayOslo, todayOslo + 9]`).
 */
export function doesSnowDataCoverStrip(
  daily: readonly SnowDailyPoint[] | null | undefined,
  todayOslo: string,
): boolean {
  if (!daily || daily.length < DAY_STRIP_DAYS) return false;
  const end = addDays(todayOslo, DAY_STRIP_DAYS - 1);
  let matched = 0;
  for (const point of daily) {
    if (point.date >= todayOslo && point.date <= end) {
      matched += 1;
    }
  }
  return matched >= DAY_STRIP_DAYS;
}

/**
 * Finner antall dager fra `todayOslo` til `selectedDay` (0 for i dag, negativt bakover).
 */
export function getDayOffsetFromToday(selectedDay: string, todayOslo: string): number {
  if (!isValidIsoDate(selectedDay) || !isValidIsoDate(todayOslo)) return 0;
  return diffDaysInclusive(todayOslo, selectedDay) - 1;
}
