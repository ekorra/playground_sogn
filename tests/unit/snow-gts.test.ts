import { describe, expect, it } from "vitest";
import {
  aggregateSnowPointSeries,
  buildGtsUrl,
  sanitizeGtsNumber,
} from "@/lib/snow/gts";

describe("snow GTS helpers", () => {
  it("builds GTS REST URL with integer UTM 33N coordinates", () => {
    expect(buildGtsUrl(69678.4, 6819958.7, "2026-12-20", "2026-12-25", "sd")).toBe(
      "https://gts.nve.no/api/GridTimeSeries/69678/6819959/2026-12-20/2026-12-25/sd.json",
    );
  });

  it("sanitizes NoDataValue, negative sentinels, and invalid values while preserving zero", () => {
    expect(sanitizeGtsNumber(0, 65535)).toBe(0);
    expect(sanitizeGtsNumber(12.36, 65535)).toBe(12.4);
    expect(sanitizeGtsNumber(65535, 65535)).toBeNull();
    expect(sanitizeGtsNumber(70000, 65535)).toBeNull();
    expect(sanitizeGtsNumber(-999, 65535)).toBeNull();
    expect(sanitizeGtsNumber(-0.1, 65535)).toBeNull();
    expect(sanitizeGtsNumber(Number.NaN, 65535)).toBeNull();
    expect(sanitizeGtsNumber(null, 65535)).toBeNull();
  });

  it("aggregates mixed historical and forecast series with NoDataValue handling", () => {
    const result = aggregateSnowPointSeries({
      lat: 61.275,
      lon: 6.96,
      utm33X: 69678,
      utm33Y: 6819959,
      from: "2026-12-22",
      to: "2026-12-26",
      todayOslo: "2026-12-23",
      sdPayload: {
        NoDataValue: 65535,
        Altitude: 852,
        PrognoseStartDate: null,
        Data: [64.6, 63.2, 66.6, 85.1, 65535],
      },
      sdfswPayload: {
        NoDataValue: 65535,
        Altitude: 852,
        PrognoseStartDate: null,
        Data: [1.2, 0, 4.6, 19.0, 65535],
      },
      fetchedAt: "2026-12-23T12:00:00.000Z",
      stale: false,
    });

    expect(result.location.gridAltitudeM).toBe(852);
    expect(result.period.days).toBe(5);
    expect(result.daily.map((d) => d.isForecast)).toEqual([
      false,
      false,
      true,
      true,
      true,
    ]);
    expect(result.daily[4]).toEqual({
      date: "2026-12-26",
      snowDepthCm: null,
      freshSnowCm: null,
      isForecast: true,
    });
    expect(result.summary).toEqual({
      startSnowDepthCm: 64.6,
      endSnowDepthCm: 85.1,
      snowDepthChangeCm: 20.5,
      totalFreshSnowCm: 24.8,
      forecastFreshSnowCm: 23.6,
      maxSnowDepthCm: 85.1,
    });
  });

  it("returns null summary metrics when all GTS values are NoDataValue", () => {
    const result = aggregateSnowPointSeries({
      lat: 61.275,
      lon: 6.96,
      utm33X: 69678,
      utm33Y: 6819959,
      from: "2026-12-22",
      to: "2026-12-23",
      todayOslo: "2026-12-23",
      sdPayload: { NoDataValue: 65535, Altitude: 65535, Data: [65535, -1] },
      sdfswPayload: { NoDataValue: 65535, Altitude: -999, Data: [65535, 65535] },
      fetchedAt: "2026-12-23T12:00:00.000Z",
      stale: false,
    });

    expect(result.location.gridAltitudeM).toBeNull();
    expect(result.summary).toEqual({
      startSnowDepthCm: null,
      endSnowDepthCm: null,
      snowDepthChangeCm: null,
      totalFreshSnowCm: null,
      forecastFreshSnowCm: null,
      maxSnowDepthCm: null,
    });
  });
});
