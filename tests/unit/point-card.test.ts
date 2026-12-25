import { describe, expect, it } from "vitest";
import {
  POINT_WATER_SNOW_ERROR,
  SNOW_GRID_ALTITUDE_DIFF_THRESHOLD_M,
  TOUCH_HITBOX_PX,
  computePointSnowPeriod,
  computeRevealPanDeltaY,
  doesPeriodCoverDate,
  doesPeriodCoverDayStrip,
  doesPeriodCoverRange,
  formatPointCoordinates,
  formatPointElevation,
  formatSnowGridAltitudeNote,
  formatWeatherStepLabel,
  getVisibleStepPrecipitationMm,
} from "@/lib/point-card";
import type { WeatherHourlyEntry } from "@/types/weather";

function makeEntry(overrides: Partial<WeatherHourlyEntry> = {}): WeatherHourlyEntry {
  return {
    time: "2026-12-28T05:00:00Z", // 06:00 Europe/Oslo (CET)
    temperatureC: -3,
    windSpeedMs: 4,
    windDirectionDeg: 270,
    windGustMs: null,
    precipitation1hMm: null,
    precipitation6hMm: 1.5,
    symbolCode: "snow",
    ...overrides,
  };
}

describe("point-card snow period helpers", () => {
  it("computes selectedDay-9 .. today+9 for today and recent historic dates", () => {
    expect(computePointSnowPeriod("2026-12-25", "2026-12-25")).toEqual({
      from: "2026-12-16",
      to: "2027-01-03",
    });

    // Future day inside DayStrip still spans selectedDay-9 .. today+9
    expect(computePointSnowPeriod("2026-12-29", "2026-12-25")).toEqual({
      from: "2026-12-20",
      to: "2027-01-03",
    });

    // Moderate historic day keeps both selectedDay-9 and today+9 within 366 days
    expect(computePointSnowPeriod("2026-10-25", "2026-12-25")).toEqual({
      from: "2026-10-16",
      to: "2027-01-03",
    });
  });

  it("caps snow period at 366 days and clamps to SNOW_MIN_DATE when selected day is far back", () => {
    const farBack = computePointSnowPeriod("2020-02-01", "2026-12-25");
    expect(farBack.from).toBe("2020-01-23");
    expect(farBack.to).toBe("2021-01-22"); // 366 days inclusive (2020 is leap year)
    expect(doesPeriodCoverDate(farBack, "2020-02-01")).toBe(true);

    const nearMin = computePointSnowPeriod("1960-01-04", "2026-12-25");
    expect(nearMin.from).toBe("1960-01-01");
    expect(nearMin.to).toBe("1960-12-31"); // 366 days inclusive (1960 is leap year)
  });

  it("checks coverage accurately for date, range, and DayStrip window", () => {
    const period = { from: "2026-12-16", to: "2027-01-03" };
    expect(doesPeriodCoverDate(period, "2026-12-25")).toBe(true);
    expect(doesPeriodCoverDate(period, "2026-12-15")).toBe(false);
    expect(doesPeriodCoverRange(period, { from: "2026-12-25", to: "2027-01-03" })).toBe(
      true,
    );
    expect(doesPeriodCoverRange(period, { from: "2026-12-01", to: "2026-12-25" })).toBe(
      false,
    );
    expect(doesPeriodCoverDayStrip(period, "2026-12-25")).toBe(true);
    expect(
      doesPeriodCoverDayStrip({ from: "2026-12-16", to: "2026-12-31" }, "2026-12-25"),
    ).toBe(false);
  });
});

describe("point-card formatting and weather step helpers", () => {
  it("formats coordinates with Norwegian comma and Ø/V (never E)", () => {
    expect(formatPointCoordinates(61.355, 6.94)).toBe("61,355°N 6,940°Ø");
    expect(formatPointCoordinates(61.355, -2.5)).toBe("61,355°N 2,500°V");
  });

  it("formats elevation with ca. prefix only for met-model", () => {
    expect(formatPointElevation(842, "kartverket")).toBe("842 moh.");
    expect(formatPointElevation(475.4, "provided")).toBe("475 moh.");
    expect(formatPointElevation(1258, "met-model")).toBe("ca. 1258 moh.");
    expect(formatPointElevation(null, "unknown")).toBeNull();
  });

  it("surfaces snow grid altitude note strictly when difference exceeds 150m", () => {
    expect(SNOW_GRID_ALTITUDE_DIFF_THRESHOLD_M).toBe(150);
    expect(formatSnowGridAltitudeNote(980, 1130)).toBeNull(); // exactly 150m
    expect(formatSnowGridAltitudeNote(980, 1131)).toBe(
      "Snømodellen regner for 980 moh. i denne ruten (1 × 1 km).",
    );
    expect(formatSnowGridAltitudeNote(null, 1200)).toBeNull();
    expect(formatSnowGridAltitudeNote(980, null)).toBeNull();
    expect(POINT_WATER_SNOW_ERROR).toBe("Ingen snødata her. Prøv et punkt på land.");
  });

  it("formats 6h steps as period ranges and hides zero/missing precipitation", () => {
    const e0 = makeEntry({ time: "2026-12-28T05:00:00Z", precipitation6hMm: 1.5 });
    const e1 = makeEntry({ time: "2026-12-28T11:00:00Z", precipitation6hMm: 0 });
    const e2 = makeEntry({ time: "2026-12-28T17:00:00Z", precipitation6hMm: null });

    expect(formatWeatherStepLabel(e0, e1)).toEqual({ label: "06–12", stepHours: 6 });
    expect(formatWeatherStepLabel(e1, e2)).toEqual({ label: "12–18", stepHours: 6 });
    expect(formatWeatherStepLabel(e2, undefined, 6)).toEqual({
      label: "18–00",
      stepHours: 6,
    });

    expect(getVisibleStepPrecipitationMm(e0, 6)).toBe(1.5);
    expect(getVisibleStepPrecipitationMm(e1, 6)).toBeNull();
    expect(getVisibleStepPrecipitationMm(e2, 6)).toBeNull();

    const h0 = makeEntry({
      time: "2026-12-25T11:00:00Z",
      precipitation1hMm: 0.4,
      precipitation6hMm: 2.0,
    });
    const h1 = makeEntry({
      time: "2026-12-25T12:00:00Z",
      precipitation1hMm: 0,
      precipitation6hMm: 1.2,
    });
    expect(formatWeatherStepLabel(h0, h1)).toEqual({ label: "12:00", stepHours: 1 });
    expect(getVisibleStepPrecipitationMm(h0, 1)).toBe(0.4);
    expect(getVisibleStepPrecipitationMm(h1, 1)).toBeNull();
  });

  it("exposes 16px touch hit-box constant and pans only when point is occluded", () => {
    expect(TOUCH_HITBOX_PX).toBe(16);

    // Clearly visible in upper half of 800px map with 300px bottom card
    expect(
      computeRevealPanDeltaY({
        pointY: 250,
        containerHeight: 800,
        occludedBottomPx: 300,
      }),
    ).toBe(0);

    // Behind bottom card -> pan down (positive deltaY)
    expect(
      computeRevealPanDeltaY({
        pointY: 600,
        containerHeight: 800,
        occludedBottomPx: 300,
      }),
    ).toBeGreaterThan(0);

    // Under top bar -> pan up (negative deltaY)
    expect(
      computeRevealPanDeltaY({
        pointY: 20,
        containerHeight: 800,
        occludedBottomPx: 300,
      }),
    ).toBeLessThan(0);
  });
});
