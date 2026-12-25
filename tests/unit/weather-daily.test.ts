import { describe, expect, it } from "vitest";
import {
  buildWeatherDays,
  groupByOsloDate,
  inferStepHours,
  summarizeDay,
} from "@/lib/weather/daily";
import type { WeatherHourlyEntry } from "@/types/weather";

function makeEntry(
  time: string,
  overrides: Partial<WeatherHourlyEntry> = {},
): WeatherHourlyEntry {
  return {
    time,
    temperatureC: null,
    windSpeedMs: null,
    windDirectionDeg: null,
    windGustMs: null,
    precipitation1hMm: null,
    precipitation6hMm: null,
    symbolCode: null,
    ...overrides,
  };
}

describe("weather daily aggregation", () => {
  it("avoids double-counting precipitation across 1h to 6h transition (9.5 mm fixture)", () => {
    const entries: WeatherHourlyEntry[] = [
      makeEntry("2026-12-24T08:00:00Z", {
        temperatureC: -3,
        precipitation1hMm: 0.5,
        precipitation6hMm: 9.9, // villedende next_6_hours på timesteg
        symbolCode: "lightsnow",
      }),
      makeEntry("2026-12-24T09:00:00Z", {
        temperatureC: -2,
        precipitation1hMm: 0.5,
        precipitation6hMm: 8.8, // villedende
        symbolCode: "lightsnow",
      }),
      makeEntry("2026-12-24T10:00:00Z", {
        temperatureC: -1,
        precipitation1hMm: 0.5,
        precipitation6hMm: 7.7, // villedende
        symbolCode: "snow",
      }),
      makeEntry("2026-12-24T11:00:00Z", {
        temperatureC: 0,
        precipitation1hMm: 99, // villedende på 6-timerssteg
        precipitation6hMm: 4.0,
        symbolCode: "heavysnow",
      }),
      makeEntry("2026-12-24T17:00:00Z", {
        temperatureC: -2,
        precipitation1hMm: null,
        precipitation6hMm: 4.0,
        symbolCode: "snow",
      }),
    ];

    const days = buildWeatherDays(entries);
    expect(days).toHaveLength(1);
    expect(days[0].date).toBe("2026-12-24");
    expect(days[0].stepHours).toBe(6);
    expect(days[0].summary.precipitationMm).toBe(9.5);
    expect(days[0].summary.coverageHours).toBe(15);
    expect(days[0].summary.temperatureMinC).toBe(-3);
    expect(days[0].summary.temperatureMaxC).toBe(0);
    // 11:00Z er 12:00 lokal norsk tid (vintertid CET)
    expect(days[0].summary.symbolCode).toBe("heavysnow");
  });

  it("groups entries around Oslo midnight in both winter (UTC+1) and summer (UTC+2)", () => {
    const winterEntries = [
      makeEntry("2026-12-23T22:30:00Z"), // 23:30 CET
      makeEntry("2026-12-23T23:00:00Z"), // 00:00 CET neste dag
    ];
    const winterGrouped = groupByOsloDate(winterEntries);
    expect([...winterGrouped.keys()]).toEqual(["2026-12-23", "2026-12-24"]);
    expect(winterGrouped.get("2026-12-23")).toHaveLength(1);
    expect(winterGrouped.get("2026-12-24")).toHaveLength(1);

    const summerEntries = [
      makeEntry("2026-06-23T21:30:00Z"), // 23:30 CEST
      makeEntry("2026-06-23T22:00:00Z"), // 00:00 CEST neste dag
    ];
    const summerGrouped = groupByOsloDate(summerEntries);
    expect([...summerGrouped.keys()]).toEqual(["2026-06-23", "2026-06-24"]);
    expect(summerGrouped.get("2026-06-23")).toHaveLength(1);
    expect(summerGrouped.get("2026-06-24")).toHaveLength(1);
  });

  it("attributes 6h step crossing midnight to the day it starts", () => {
    const entries = [
      makeEntry("2026-12-23T12:00:00Z", { precipitation6hMm: 1.0 }), // 13:00 CET
      makeEntry("2026-12-23T18:00:00Z", { precipitation6hMm: 3.5 }), // 19:00 CET -> krysser midnatt
      makeEntry("2026-12-24T00:00:00Z", { precipitation6hMm: 2.0 }), // 01:00 CET
      makeEntry("2026-12-24T06:00:00Z", { precipitation6hMm: 1.5 }), // 07:00 CET
    ];

    const days = buildWeatherDays(entries);
    expect(days).toHaveLength(2);
    expect(days[0].date).toBe("2026-12-23");
    expect(days[0].stepHours).toBe(6);
    expect(days[0].summary.precipitationMm).toBe(4.5);
    expect(days[0].summary.coverageHours).toBe(12);
    expect(days[1].date).toBe("2026-12-24");
    expect(days[1].summary.precipitationMm).toBe(3.5);
    expect(days[1].summary.coverageHours).toBe(12);
  });

  it("handles 23-hour spring DST and 25-hour fall DST days in Europe/Oslo", () => {
    // Vår 2026: 29. mars (02:00 CET -> 03:00 CEST) = 23 timer
    const springStartMs = Date.UTC(2026, 2, 28, 23, 0, 0); // 2026-03-29 00:00 CET
    const springEntries: WeatherHourlyEntry[] = Array.from({ length: 24 }, (_, index) =>
      makeEntry(new Date(springStartMs + index * 3_600_000).toISOString(), {
        precipitation1hMm: index < 23 ? 0.1 : 5.0,
      }),
    );

    const springDays = buildWeatherDays(springEntries);
    expect(springDays[0].date).toBe("2026-03-29");
    expect(springDays[0].entries).toHaveLength(23);
    expect(springDays[0].summary.coverageHours).toBe(23);
    expect(springDays[0].summary.precipitationMm).toBe(2.3);
    expect(springDays[0].stepHours).toBe(1);

    // Høst 2026: 25. oktober (03:00 CEST -> 02:00 CET) = 25 timer
    const fallStartMs = Date.UTC(2026, 9, 24, 22, 0, 0); // 2026-10-25 00:00 CEST
    const fallEntries: WeatherHourlyEntry[] = Array.from({ length: 26 }, (_, index) =>
      makeEntry(new Date(fallStartMs + index * 3_600_000).toISOString(), {
        precipitation1hMm: index < 25 ? 0.2 : 9.0,
      }),
    );

    const fallDays = buildWeatherDays(fallEntries);
    expect(fallDays[0].date).toBe("2026-10-25");
    expect(fallDays[0].entries).toHaveLength(25);
    expect(fallDays[0].summary.coverageHours).toBe(25);
    expect(fallDays[0].summary.precipitationMm).toBe(5);
    expect(fallDays[0].stepHours).toBe(1);
  });

  it("picks representative symbol closest to 12:00 local time inside 08-16 with fallback", () => {
    // 2026-12-24 (CET = UTC+1)
    const inWindow = [
      makeEntry("2026-12-24T06:00:00Z", { symbolCode: "fog" }), // 07:00 CET (utenfor)
      makeEntry("2026-12-24T11:00:00Z", { symbolCode: null }), // 12:00 CET (mangler)
      makeEntry("2026-12-24T14:00:00Z", { symbolCode: "clearsky_day" }), // 15:00 CET (innenfor)
    ];
    expect(summarizeDay("2026-12-24", inWindow).symbolCode).toBe("clearsky_day");

    const closestInWindow = [
      makeEntry("2026-12-24T08:00:00Z", { symbolCode: "cloudy" }), // 09:00 CET (avstand 3t)
      makeEntry("2026-12-24T10:00:00Z", { symbolCode: "partlycloudy_day" }), // 11:00 CET (avstand 1t)
      makeEntry("2026-12-24T13:00:00Z", { symbolCode: "snow" }), // 14:00 CET (avstand 2t)
    ];
    expect(summarizeDay("2026-12-24", closestInWindow).symbolCode).toBe("partlycloudy_day");

    const fallbackOnly = [
      makeEntry("2026-12-24T19:00:00Z", { symbolCode: "snow_night" }), // 20:00 CET
      makeEntry("2026-12-24T22:00:00Z", { symbolCode: "cloudy" }), // 23:00 CET
    ];
    expect(summarizeDay("2026-12-24", fallbackOnly).symbolCode).toBe("snow_night");
  });

  it("pairs windMaxDirectionDeg with the hour having highest windSpeedMs", () => {
    const entries = [
      makeEntry("2026-12-24T08:00:00Z", {
        windSpeedMs: 4.0,
        windDirectionDeg: 90,
        windGustMs: 14.5,
      }),
      makeEntry("2026-12-24T11:00:00Z", {
        windSpeedMs: 11.2,
        windDirectionDeg: 270,
        windGustMs: 13.0,
      }),
      makeEntry("2026-12-24T14:00:00Z", {
        windSpeedMs: 6.5,
        windDirectionDeg: 180,
        windGustMs: 10.0,
      }),
    ];

    const summary = summarizeDay("2026-12-24", entries);
    expect(summary.windMaxMs).toBe(11.2);
    expect(summary.windMaxDirectionDeg).toBe(270);
    expect(summary.gustMaxMs).toBe(14.5);
  });

  it("returns null (never 0) when all measurements are missing, while preserving real 0", () => {
    const missingEntries = [
      makeEntry("2026-12-24T10:00:00Z"),
      makeEntry("2026-12-24T11:00:00Z"),
    ];
    expect(summarizeDay("2026-12-24", missingEntries)).toEqual({
      date: "2026-12-24",
      temperatureMinC: null,
      temperatureMaxC: null,
      windMaxMs: null,
      windMaxDirectionDeg: null,
      gustMaxMs: null,
      precipitationMm: null,
      symbolCode: null,
      coverageHours: 1,
    });

    const zeroEntries = [
      makeEntry("2026-12-24T10:00:00Z", {
        temperatureC: 0,
        windSpeedMs: 0,
        windDirectionDeg: 0,
        precipitation1hMm: 0,
      }),
      makeEntry("2026-12-24T11:00:00Z", {
        temperatureC: 0,
        precipitation1hMm: null,
      }),
    ];
    const zeroSummary = summarizeDay("2026-12-24", zeroEntries);
    expect(zeroSummary.temperatureMinC).toBe(0);
    expect(zeroSummary.temperatureMaxC).toBe(0);
    expect(zeroSummary.windMaxMs).toBe(0);
    expect(zeroSummary.windMaxDirectionDeg).toBe(0);
    expect(zeroSummary.gustMaxMs).toBeNull();
    expect(zeroSummary.precipitationMm).toBe(0);
  });

  it("drops partial last day below 12h coverage and keeps last day at >= 12h", () => {
    // Dag 1: full 24h (4x6h). Dag 2: bare 1x6h + trailing instant-only -> 6h -> droppes
    const partialEntries = [
      makeEntry("2026-12-24T00:00:00Z", { precipitation6hMm: 0 }),
      makeEntry("2026-12-24T06:00:00Z", { precipitation6hMm: 0 }),
      makeEntry("2026-12-24T12:00:00Z", { precipitation6hMm: 0 }),
      makeEntry("2026-12-24T18:00:00Z", { precipitation6hMm: 0 }),
      makeEntry("2026-12-25T00:00:00Z", { precipitation6hMm: 2.0 }),
      makeEntry("2026-12-25T06:00:00Z", { temperatureC: -5 }), // instant-only uten next_6_hours
    ];
    const dropped = buildWeatherDays(partialEntries);
    expect(dropped.map((day) => day.date)).toEqual(["2026-12-24"]);

    // Dag 2 med 2x6h + trailing instant-only -> 12h -> beholdes
    const keptEntries = [
      ...partialEntries.slice(0, 5),
      makeEntry("2026-12-25T06:00:00Z", { precipitation6hMm: 1.5 }),
      makeEntry("2026-12-25T12:00:00Z", { temperatureC: -4 }),
    ];
    const kept = buildWeatherDays(keptEntries);
    expect(kept.map((day) => day.date)).toEqual(["2026-12-24", "2026-12-25"]);
    expect(kept[1].summary.coverageHours).toBe(12);
    expect(kept[1].summary.precipitationMm).toBe(3.5);
  });

  it("handles gaps in timeseries by picking matching resolution and reducing coverageHours", () => {
    const entries = [
      makeEntry("2026-12-24T06:00:00Z", { precipitation1hMm: 0.4, precipitation6hMm: 5.0 }), // 3t hull
      makeEntry("2026-12-24T09:00:00Z", { precipitation6hMm: 3.0 }), // 12t hull
      makeEntry("2026-12-24T21:00:00Z", { precipitation6hMm: 2.0 }), // siste steg, prev=6
    ];

    const days = buildWeatherDays(entries);
    expect(days).toHaveLength(1);
    expect(days[0].summary.precipitationMm).toBe(5.4);
    expect(days[0].summary.coverageHours).toBe(13); // 1 + 6 + 6
  });

  it("handles inferStepHours edge cases directly", () => {
    const base = makeEntry("2026-12-24T12:00:00Z", {
      precipitation1hMm: 0.5,
      precipitation6hMm: 4.0,
    });
    const plus1h = makeEntry("2026-12-24T13:00:00Z");
    const plus6h = makeEntry("2026-12-24T18:00:00Z");
    const plus3h = makeEntry("2026-12-24T15:00:00Z");
    const plus12h = makeEntry("2026-12-25T00:00:00Z");
    const plus30m = makeEntry("2026-12-24T12:30:00Z");
    const instantOnly = makeEntry("2026-12-24T12:00:00Z");

    expect(inferStepHours(base, plus1h, null)).toBe(1);
    expect(inferStepHours(base, plus6h, 1)).toBe(6);
    expect(inferStepHours(base, plus3h, 1)).toBe(1);
    expect(inferStepHours(base, plus12h, 6)).toBe(6);
    expect(inferStepHours(base, plus30m, 1)).toBeNull();
    expect(inferStepHours(base, undefined, 1)).toBe(1);
    expect(inferStepHours(base, undefined, 6)).toBe(6);
    expect(inferStepHours(instantOnly, undefined, 6)).toBeNull();
    expect(inferStepHours(makeEntry("invalid"), plus1h, null)).toBeNull();
  });

  it("respects minDate, caps at max 10 days, and sorts unsorted input", () => {
    const startMs = Date.UTC(2026, 11, 20, 0, 0, 0);
    // 13 dager (4x6h per dag), reversert rekkefølge
    const entries: WeatherHourlyEntry[] = Array.from({ length: 13 * 4 }, (_, index) =>
      makeEntry(new Date(startMs + index * 6 * 3_600_000).toISOString(), {
        precipitation6hMm: 0.5,
      }),
    ).reverse();

    const days = buildWeatherDays(entries, { minDate: "2026-12-21" });
    expect(days).toHaveLength(10);
    expect(days[0].date).toBe("2026-12-21");
    expect(days[9].date).toBe("2026-12-30");
  });
});
