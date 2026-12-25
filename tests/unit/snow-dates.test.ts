import { describe, expect, it } from "vitest";
import {
  addDays,
  clampDateToSeNorgeRange,
  diffDaysInclusive,
  getSkiSeasonStart,
  getSliderDatesForMode,
  getTodayEuropeOslo,
  isValidIsoDate,
  listIsoDates,
  msUntilNextOsloMidnight,
  rolloverSnowDates,
  validateSnowPeriod,
} from "@/lib/snow/dates";

describe("snow date helpers", () => {
  it("formats today in Europe/Oslo timezone", () => {
    // 2026-12-23T23:30:00Z is already 2026-12-24 in Europe/Oslo (UTC+1)
    expect(getTodayEuropeOslo(new Date("2026-12-23T23:30:00Z"))).toBe("2026-12-24");
    expect(getTodayEuropeOslo(new Date("2026-12-23T12:00:00Z"))).toBe("2026-12-23");
  });

  it("computes milliseconds until next Europe/Oslo midnight across normal, 23h, and 25h days", () => {
    const HOUR_MS = 60 * 60 * 1000;

    // Normal winter day (CET, UTC+1): 2026-12-23T13:00:00+01:00 -> 11 h left
    expect(msUntilNextOsloMidnight(new Date("2026-12-23T12:00:00Z"))).toBe(11 * HOUR_MS);
    // Normal summer day (CEST, UTC+2): 2026-07-01T14:00:00+02:00 -> 10 h left
    expect(msUntilNextOsloMidnight(new Date("2026-07-01T12:00:00Z"))).toBe(10 * HOUR_MS);
    // Sub-second before midnight (CET)
    expect(msUntilNextOsloMidnight(new Date("2026-12-23T22:59:59.500Z"))).toBe(500);
    // Exact Oslo midnight (CET): 2026-12-24T00:00:00+01:00 -> 24 h left
    expect(msUntilNextOsloMidnight(new Date("2026-12-23T23:00:00Z"))).toBe(24 * HOUR_MS);

    // Spring-forward DST transition in Europe/Oslo (2026-03-29): 23-hour day
    expect(msUntilNextOsloMidnight(new Date("2026-03-28T23:00:00Z"))).toBe(23 * HOUR_MS);
    expect(msUntilNextOsloMidnight(new Date("2026-03-28T23:30:00Z"))).toBe(22.5 * HOUR_MS);

    // Fall-back DST transition in Europe/Oslo (2026-10-25): 25-hour day
    expect(msUntilNextOsloMidnight(new Date("2026-10-24T22:00:00Z"))).toBe(25 * HOUR_MS);
    expect(msUntilNextOsloMidnight(new Date("2026-10-24T22:30:00Z"))).toBe(24.5 * HOUR_MS);
  });

  it("strictly validates ISO calendar dates including leap years", () => {
    expect(isValidIsoDate("2024-02-29")).toBe(true);
    expect(isValidIsoDate("2025-02-29")).toBe(false);
    expect(isValidIsoDate("2026-02-30")).toBe(false);
    expect(isValidIsoDate("2026-13-01")).toBe(false);
    expect(isValidIsoDate("2026-1-1")).toBe(false);
    expect(isValidIsoDate("23.12.2026")).toBe(false);
  });

  it("adds days and lists ranges accurately across month, year, and leap boundaries", () => {
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2024-02-29", 1)).toBe("2024-03-01");
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2027-01-02", -3)).toBe("2026-12-30");
    expect(diffDaysInclusive("2026-12-23", "2027-01-01")).toBe(10);
    expect(listIsoDates("2026-12-30", "2027-01-02")).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
  });

  it("validates snow periods against range and 366-day max limit", () => {
    const today = "2026-12-23";

    expect(validateSnowPeriod("2025-03-01", "2025-03-10", today)).toEqual({
      ok: true,
      from: "2025-03-01",
      to: "2025-03-10",
      days: 10,
    });
    expect(validateSnowPeriod("2026-12-23", "2027-01-01", today)).toEqual({
      ok: true,
      from: "2026-12-23",
      to: "2027-01-01",
      days: 10,
    });
    // Mixed historical + forecast
    expect(validateSnowPeriod("2026-12-01", "2027-01-01", today).ok).toBe(true);
    // Max 366 days inclusive
    expect(validateSnowPeriod("2024-01-01", "2024-12-31", today).ok).toBe(true);

    expect(validateSnowPeriod(null, "2026-12-23", today).ok).toBe(false);
    expect(validateSnowPeriod("2026-12-24", "2026-12-23", today).ok).toBe(false);
    expect(validateSnowPeriod("2026-12-23", "2027-01-02", today).ok).toBe(false);
    expect(validateSnowPeriod("1959-12-31", "1960-01-05", today).ok).toBe(false);
    expect(validateSnowPeriod("2024-01-01", "2025-01-01", today).ok).toBe(false);
  });

  it("computes ski season start on October 1st", () => {
    expect(getSkiSeasonStart("2026-12-23")).toBe("2026-10-01");
    expect(getSkiSeasonStart("2026-10-01")).toBe("2026-10-01");
    expect(getSkiSeasonStart("2026-03-15")).toBe("2025-10-01");
  });

  it("builds 10-day slider ranges for both aggregated and forecast modes with clamping", () => {
    const today = "2026-12-23";
    const forecast = getSliderDatesForMode("forecast", "2025-01-01", today);
    expect(forecast).toHaveLength(10);
    expect(forecast[0]).toBe("2026-12-23");
    expect(forecast[9]).toBe("2027-01-01");

    const aggregated = getSliderDatesForMode("aggregated", "2026-12-23", today);
    expect(aggregated).toHaveLength(10);
    expect(aggregated[0]).toBe("2026-12-14");
    expect(aggregated[9]).toBe("2026-12-23");

    const clampedEarly = getSliderDatesForMode("aggregated", "1960-01-02", today);
    expect(clampedEarly).toHaveLength(10);
    expect(clampedEarly[0]).toBe("1960-01-01");
    expect(clampedEarly[9]).toBe("1960-01-10");
  });

  it("clamps dates to valid seNorge range", () => {
    expect(clampDateToSeNorgeRange("1959-12-31", "2026-12-25")).toBe("1960-01-01");
    expect(clampDateToSeNorgeRange("2027-01-10", "2026-12-25")).toBe("2027-01-03");
    expect(clampDateToSeNorgeRange("2026-12-20", "2026-12-25")).toBe("2026-12-20");
    expect(clampDateToSeNorgeRange("invalid", "2026-12-25")).toBe("2026-12-25");
  });

  it("rolls over snow dates when following today and preserves custom selections with clamping", () => {
    const default10d = {
      periodFrom: "2026-12-14",
      periodTo: "2026-12-23",
      selectedDate: "2026-12-23",
      tileDate: "2026-12-23",
    };

    // Unchanged date returns exact same object reference
    expect(rolloverSnowDates(default10d, "2026-12-23", "2026-12-23")).toBe(default10d);

    // Next day rolls 10d window, selectedDate, and tileDate forward
    expect(rolloverSnowDates(default10d, "2026-12-23", "2026-12-24")).toEqual({
      periodFrom: "2026-12-15",
      periodTo: "2026-12-24",
      selectedDate: "2026-12-24",
      tileDate: "2026-12-24",
    });

    // Default mixed window (-9..+6) rolls forward across midnight
    expect(
      rolloverSnowDates(
        {
          periodFrom: "2026-12-14",
          periodTo: "2026-12-29",
          selectedDate: "2026-12-23",
          tileDate: "2026-12-23",
        },
        "2026-12-23",
        "2026-12-24",
      ),
    ).toEqual({
      periodFrom: "2026-12-15",
      periodTo: "2026-12-30",
      selectedDate: "2026-12-24",
      tileDate: "2026-12-24",
    });

    // Multi-day jump (e.g. sleeping laptop) shifts 30d window cleanly
    expect(
      rolloverSnowDates(
        {
          periodFrom: "2026-11-24",
          periodTo: "2026-12-23",
          selectedDate: "2026-12-23",
          tileDate: "2026-12-23",
        },
        "2026-12-23",
        "2026-12-26",
      ),
    ).toEqual({
      periodFrom: "2026-11-27",
      periodTo: "2026-12-26",
      selectedDate: "2026-12-26",
      tileDate: "2026-12-26",
    });

    // Season preset keeps Oct 1 start and advances end/selected/tile
    expect(
      rolloverSnowDates(
        {
          periodFrom: "2026-10-01",
          periodTo: "2026-12-23",
          selectedDate: "2026-12-23",
          tileDate: "2026-12-23",
        },
        "2026-12-23",
        "2026-12-24",
      ),
    ).toEqual({
      periodFrom: "2026-10-01",
      periodTo: "2026-12-24",
      selectedDate: "2026-12-24",
      tileDate: "2026-12-24",
    });

    // Forecast preset shifts window forward to [nextToday, nextToday + 9]
    expect(
      rolloverSnowDates(
        {
          periodFrom: "2026-12-23",
          periodTo: "2027-01-01",
          selectedDate: "2026-12-23",
          tileDate: "2026-12-23",
        },
        "2026-12-23",
        "2026-12-24",
      ),
    ).toEqual({
      periodFrom: "2026-12-24",
      periodTo: "2027-01-02",
      selectedDate: "2026-12-24",
      tileDate: "2026-12-24",
    });

    // Custom historical selection stays untouched
    const customPast = {
      periodFrom: "2026-12-10",
      periodTo: "2026-12-20",
      selectedDate: "2026-12-18",
      tileDate: "2026-12-18",
    };
    expect(rolloverSnowDates(customPast, "2026-12-23", "2026-12-24")).toBe(customPast);

    // Out-of-range dates are clamped (e.g. clock moved backward)
    expect(
      rolloverSnowDates(
        {
          periodFrom: "2027-01-03",
          periodTo: "2027-01-05",
          selectedDate: "2027-01-04",
          tileDate: "2027-01-04",
        },
        "2026-12-27",
        "2026-12-23",
      ),
    ).toEqual({
      periodFrom: "2027-01-01",
      periodTo: "2027-01-01",
      selectedDate: "2027-01-01",
      tileDate: "2027-01-01",
    });
  });
});
