/**
 * Rene hjelpefunksjoner for samlet punktkort (Spec 14, `task-029`) uten
 * React-avhengighet slik at periodeberegning, koordinat-/høydeformatering,
 * 6-timersetiketter og kartsynlighet kan enhetstestes i Vitest og Node 22.
 */

import { SNOW_MAX_PERIOD_DAYS } from "@/config/snow-layers";
import { DAY_STRIP_DAYS } from "@/lib/day-strip";
import { formatTimeOslo } from "@/lib/format";
import {
  addDays,
  clampDateToSeNorgeRange,
  diffDaysInclusive,
  getMaxForecastDate,
} from "@/lib/snow/dates";
import { formatSnowCoord } from "@/lib/snow/snow-ui";
import { inferStepHours } from "@/lib/weather/daily";
import type { ElevationSource, WeatherHourlyEntry } from "@/types/weather";

export const POINT_SNOW_LOOKBACK_DAYS = 9;
export const SNOW_GRID_ALTITUDE_DIFF_THRESHOLD_M = 150;
export const POINT_WATER_SNOW_ERROR = "Ingen snødata her. Prøv et punkt på land.";
export const TOUCH_HITBOX_PX = 16;

export interface SnowQueryPeriod {
  readonly from: string;
  readonly to: string;
}

/**
 * Beregner snøperiode for punktkortet (Spec 14):
 * `valgt dag − 9` til `i dag + 9`, klampet til gyldig seNorge-intervall og
 * maks 366 dager per oppslag (slik at `selectedDay` alltid er inkludert).
 */
export function computePointSnowPeriod(
  selectedDay: string,
  todayOslo: string,
): SnowQueryPeriod {
  const maxDate = getMaxForecastDate(todayOslo);
  const clampedSelected = clampDateToSeNorgeRange(selectedDay, todayOslo);
  const rawFrom = addDays(clampedSelected, -POINT_SNOW_LOOKBACK_DAYS);
  const from = clampDateToSeNorgeRange(rawFrom, todayOslo);
  let to = maxDate;

  if (from > to) {
    return { from: to, to };
  }

  if (diffDaysInclusive(from, to) > SNOW_MAX_PERIOD_DAYS) {
    const cappedTo = addDays(from, SNOW_MAX_PERIOD_DAYS - 1);
    to = cappedTo > maxDate ? maxDate : cappedTo;
  }

  if (to < clampedSelected) {
    to = clampedSelected;
  }

  return { from, to };
}

/**
 * Returnerer `true` når en hentet periode dekker gitt kalenderdato.
 */
export function doesPeriodCoverDate(
  period: SnowQueryPeriod | null | undefined,
  date: string,
): boolean {
  if (!period) return false;
  return period.from <= date && date <= period.to;
}

/**
 * Returnerer `true` når en hentet periode dekker hele intervallet `[from, to]`.
 */
export function doesPeriodCoverRange(
  period: SnowQueryPeriod | null | undefined,
  target: SnowQueryPeriod,
): boolean {
  if (!period) return false;
  return period.from <= target.from && target.to <= period.to;
}

/**
 * Returnerer `true` når en hentet periode dekker alle dagene i `DayStrip`.
 */
export function doesPeriodCoverDayStrip(
  period: SnowQueryPeriod | null | undefined,
  todayOslo: string,
): boolean {
  return doesPeriodCoverRange(period, {
    from: todayOslo,
    to: addDays(todayOslo, DAY_STRIP_DAYS - 1),
  });
}

/**
 * Formaterer punktkoordinater med norsk komma og `°Ø`/`°V` (aldri `°E`).
 */
export function formatPointCoordinates(lat: number, lon: number): string {
  return `${formatSnowCoord(lat, "N", "S")} ${formatSnowCoord(lon, "Ø", "V")}`;
}

/**
 * Formaterer punktets høyde for hodet i punktkortet (Spec 14):
 * - Ved `met-model`: «ca. 1258 moh.»
 * - Ellers: «1258 moh.» (uten kildesuffiks i hodet)
 */
export function formatPointElevation(
  elevationM: number | null | undefined,
  elevationSource?: ElevationSource | null,
): string | null {
  if (typeof elevationM !== "number" || !Number.isFinite(elevationM)) {
    return null;
  }
  const rounded = Math.round(elevationM);
  if (elevationSource === "met-model") {
    return `ca. ${rounded} moh.`;
  }
  return `${rounded} moh.`;
}

/**
 * Returnerer advarselstekst når snømodellens 1 × 1 km rute avviker mer enn 150 m
 * fra punktets høyde (Spec 14).
 */
export function formatSnowGridAltitudeNote(
  gridAltitudeM: number | null | undefined,
  pointElevationM: number | null | undefined,
): string | null {
  if (
    typeof gridAltitudeM !== "number" ||
    !Number.isFinite(gridAltitudeM) ||
    typeof pointElevationM !== "number" ||
    !Number.isFinite(pointElevationM)
  ) {
    return null;
  }
  if (Math.abs(gridAltitudeM - pointElevationM) <= SNOW_GRID_ALTITUDE_DIFF_THRESHOLD_M) {
    return null;
  }
  return `Snømodellen regner for ${Math.round(gridAltitudeM)} moh. i denne ruten (1 × 1 km).`;
}

/**
 * Formaterer tidssteg for værstripen.
 * Ved 6-timerssteg vises perioden (f.eks. «06–12», «18–00»), ikke ett klokkeslett.
 */
export function formatWeatherStepLabel(
  entry: WeatherHourlyEntry,
  nextEntry: WeatherHourlyEntry | undefined,
  prevStepHours: 1 | 6 | null = null,
): { readonly label: string; readonly stepHours: 1 | 6 } {
  const inferred = inferStepHours(entry, nextEntry, prevStepHours);
  const resolvedStepHours: 1 | 6 = inferred ?? (prevStepHours === 6 ? 6 : 1);
  const startLabel = formatTimeOslo(entry.time);
  const fallbackLabel = startLabel ?? entry.time;

  if (resolvedStepHours === 6 && startLabel) {
    const startHour = Number.parseInt(startLabel.slice(0, 2), 10);
    if (Number.isFinite(startHour)) {
      const endHour = (startHour + 6) % 24;
      const startPart = String(startHour).padStart(2, "0");
      const endPart = String(endHour).padStart(2, "0");
      return { label: `${startPart}–${endPart}`, stepHours: 6 };
    }
  }

  return { label: fallbackLabel, stepHours: resolvedStepHours };
}

/**
 * Returnerer nedbørsmengde for ett tidssteg, eller `null` når verdien mangler
 * eller er `0` (Spec 14: nedbør vises bare når den er over 0).
 */
export function getVisibleStepPrecipitationMm(
  entry: WeatherHourlyEntry,
  stepHours: 1 | 6,
): number | null {
  const raw =
    stepHours === 6
      ? (entry.precipitation6hMm ?? entry.precipitation1hMm)
      : entry.precipitation1hMm;
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw <= 0) {
    return null;
  }
  return raw;
}

/**
 * Beregner vertikal forskyvning (`deltaY` i piksler) for `easeTo` slik at valgt
 * punkt bare flyttes dersom det ellers ville havnet under punktkortet eller topplinjen.
 */
export function computeRevealPanDeltaY(params: {
  readonly pointY: number;
  readonly containerHeight: number;
  readonly occludedBottomPx: number;
  readonly occludedTopPx?: number;
  readonly clearancePx?: number;
}): number {
  const {
    pointY,
    containerHeight,
    occludedBottomPx,
    occludedTopPx = 48,
    clearancePx = 32,
  } = params;

  if (containerHeight <= 0) return 0;

  const visibleTop = occludedTopPx + clearancePx;
  const visibleBottom = containerHeight - occludedBottomPx - clearancePx;

  if (visibleBottom <= visibleTop) {
    const targetY = Math.max(24, (containerHeight - occludedBottomPx) / 2);
    return pointY > containerHeight - occludedBottomPx - 16 || pointY < 24
      ? Math.round(pointY - targetY)
      : 0;
  }

  if (pointY > visibleBottom || pointY < visibleTop) {
    const idealY = visibleTop + (visibleBottom - visibleTop) * 0.5;
    return Math.round(pointY - idealY);
  }

  return 0;
}
