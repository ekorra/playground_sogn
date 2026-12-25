import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  EMPTY_VALUE,
  MINUS_SIGN,
  formatDateTimeOslo,
  formatMeasuredTimeLabel,
  formatNumber,
  formatPrecipitation,
  formatRoadSnowDepth,
  formatShortTemperature,
  formatSnowDepthCm,
  formatSpotRowAriaLabel,
  formatTemperature,
  formatTimeOslo,
  formatVisibility,
  formatWind,
  roundNormalized,
  shouldShowWindGust,
} from "@/lib/format";

describe("Norwegian formatting helpers (src/lib/format.ts)", () => {
  it("uses Norwegian decimal comma and true minus sign (U+2212)", () => {
    expect(MINUS_SIGN).toBe("\u2212");
    expect(formatNumber(-4.2, 1)).toBe("−4,2");
    expect(formatNumber(-4.2, 1)).not.toContain("-");
    expect(formatNumber(3.5, 1, "m/s")).toBe("3,5 m/s");
    expect(formatTemperature(-4.2)).toBe("−4,2 °C");
    expect(formatTemperature(-0.5)).toBe("−0,5 °C");
    expect(formatTemperature(1.25, 1)).toBe("1,3 °C");
    expect(formatShortTemperature(-4.4)).toBe("−4°");
    expect(formatShortTemperature(2.6)).toBe("3°");
  });

  it("rounds -0.04 and -0 to positive zero without minus sign", () => {
    expect(Object.is(roundNormalized(-0.04, 1), 0)).toBe(true);
    expect(Object.is(roundNormalized(-0.04, 0), 0)).toBe(true);
    expect(Object.is(roundNormalized(-0.4, 0), 0)).toBe(true);
    expect(Object.is(roundNormalized(-0, 1), 0)).toBe(true);

    expect(formatNumber(-0.04, 1)).toBe("0,0");
    expect(formatNumber(-0.04, 0)).toBe("0");
    expect(formatTemperature(-0.04)).toBe("0,0 °C");
    expect(formatTemperature(-0.04, 0)).toBe("0 °C");
    expect(formatShortTemperature(-0.04)).toBe("0°");
    expect(formatShortTemperature(-0.4)).toBe("0°");
    expect(formatShortTemperature(-0.05)).toBe("0°");
    expect(formatTemperature(-0.06)).toBe("−0,1 °C");
  });

  it("returns en-dash and never fabricates 0 for null, undefined, NaN, or Infinity", () => {
    for (const missing of [null, undefined, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(formatNumber(missing, 1)).toBe(EMPTY_VALUE);
      expect(formatTemperature(missing)).toBe(EMPTY_VALUE);
      expect(formatShortTemperature(missing)).toBe(EMPTY_VALUE);
      expect(formatWind(missing, 12, "V")).toBe(EMPTY_VALUE);
      expect(formatSnowDepthCm(missing)).toBe(EMPTY_VALUE);
      expect(formatVisibility(missing)).toBe(EMPTY_VALUE);
      expect(formatRoadSnowDepth(missing)).toBe(EMPTY_VALUE);
    }

    expect(formatPrecipitation(null, null)).toBe(EMPTY_VALUE);
    expect(formatPrecipitation(undefined, undefined)).toBe(EMPTY_VALUE);
    expect(formatPrecipitation(0, 1.2)).toBe("0,0 mm/t");
    expect(formatPrecipitation(null, 2.1)).toBe("2,1 mm/6t");
    expect(formatSnowDepthCm(85.4)).toBe("85 cm");
    expect(formatVisibility(800)).toBe("800 m");
    expect(formatVisibility(1550)).toBe("1,6 km");
    expect(formatRoadSnowDepth(8)).toBe("8 mm");
    expect(formatRoadSnowDepth(45)).toBe("4,5 cm");
  });

  it("shows wind gust only when at least 3 m/s above mean wind (including float precision cases)", () => {
    expect(shouldShowWindGust(5, 8)).toBe(true);
    expect(shouldShowWindGust(5.1, 8.1)).toBe(true); // IEEE-754: 8.1 - 5.1 = 2.9999999999999996
    expect(shouldShowWindGust(5, 7.9)).toBe(false);
    expect(shouldShowWindGust(5, 7.99)).toBe(false);
    expect(shouldShowWindGust(5, null)).toBe(false);
    expect(shouldShowWindGust(null, 12)).toBe(false);

    expect(formatWind(5.1, 9.0, "SV")).toBe("5,1 m/s (kast 9,0) SV");
    expect(formatWind(5.1, 8.1, "SV")).toBe("5,1 m/s (kast 8,1) SV");
    expect(formatWind(5.1, 7.9, "SV")).toBe("5,1 m/s SV");
    expect(formatWind(5.1, 9.0, "SV", { compact: true })).toBe("5,1 m/s SV (kast 9,0)");
    expect(formatWind(5.1, 9.0, null, { decimals: 0 })).toBe("5 m/s (kast 9)");
  });

  it("formats Oslo times and measured-time labels cleanly", () => {
    expect(formatTimeOslo("2026-12-23T07:20:00Z")).toBe("08:20");
    expect(formatTimeOslo("2026-07-01T06:20:00Z")).toBe("08:20");
    expect(formatTimeOslo(null)).toBeNull();
    expect(formatTimeOslo("ikke-en-dato")).toBeNull();

    expect(formatMeasuredTimeLabel("2026-12-23T07:20:00Z")).toBe("Målt kl. 08:20");
    expect(formatMeasuredTimeLabel(null)).toBe("Måletid ukjent");
    expect(formatDateTimeOslo("2026-12-23T11:48:00Z", true)).toContain("23.12.2026");
    expect(formatDateTimeOslo("2026-12-23T11:48:00Z", true)).toContain("12:48");
  });

  it("builds natural Norwegian accessible names for weather spot rows", () => {
    expect(
      formatSpotRowAriaLabel({
        name: "Togga",
        elevationM: 1205,
        weatherLabel: "Tåke",
        temperatureC: -1,
        windSpeedMs: 8,
        windGustMs: 14,
        windDirection: "V",
      }),
    ).toBe("Togga, 1205 moh., tåke, minus 1 grad, vind 8 meter per sekund fra vest, kast 14");

    expect(
      formatSpotRowAriaLabel({
        name: "Hodlekve",
        elevationM: 475,
        weatherLabel: "Klarvær",
        temperatureC: -0.04,
        windSpeedMs: 5,
        windGustMs: 7.5,
        windDirection: "SØ",
      }),
    ).toBe("Hodlekve, 475 moh., klarvær, 0 grader, vind 5 meter per sekund fra sørøst");

    expect(
      formatSpotRowAriaLabel({
        name: "Rindabotn",
        elevationM: 644,
        weatherLabel: "Lett snø",
        temperatureC: 1,
        windSpeedMs: null,
        windGustMs: null,
        windDirection: null,
      }),
    ).toBe("Rindabotn, 644 moh., lett snø, 1 grad, ukjent vind");

    expect(
      formatSpotRowAriaLabel({
        name: "Anestølen",
        elevationM: 444,
        unavailable: true,
      }),
    ).toBe("Anestølen, 444 moh., ikke tilgjengelig");
  });

  it("keeps WeatherTheme aligned with task-021 design token invariants", () => {
    const weatherThemePath = path.join(process.cwd(), "src/components/themes/WeatherTheme.tsx");
    const content = fs.readFileSync(weatherThemePath, "utf8");
    expect(content).not.toMatch(/text-\[(?:9|10|11)px\]/);
    expect(content).not.toMatch(/\b(?:bg|text|border|ring|divide|decoration)-slate-/);
    expect(content).not.toMatch(/\b(?:bg|text|border|ring|divide|decoration)-sky-/);
    expect(content).toContain('aria-label="Hurtigvalg for skisteder og topper"');
    expect(content).toContain("Varsel fra MET");
    expect(content).toContain("LayerSwitch");
  });
});
