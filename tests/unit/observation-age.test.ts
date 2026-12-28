import { describe, expect, it } from "vitest";
import {
  getObservationOpacity,
  OBSERVATION_MIN_OPACITY,
} from "@/lib/avalanche/observation-age";
import { normalizeRegobsObservations } from "@/lib/avalanche/regobs";
import { toMapLibreGeoJson } from "@/lib/avalanche/regobs-map-layer";

const NOW = Date.parse("2026-12-28T12:00:00+01:00");
const hoursAgo = (hours: number) => new Date(NOW - hours * 60 * 60 * 1000).toISOString();

describe("getObservationOpacity (task-055)", () => {
  it("fades from full opacity to the minimum over seven days", () => {
    expect(getObservationOpacity(hoursAgo(0), NOW)).toBe(1);
    expect(getObservationOpacity(hoursAgo(24), NOW)).toBeCloseTo(0.85);
    expect(getObservationOpacity(hoursAgo(72), NOW)).toBeCloseTo(0.55);
    expect(getObservationOpacity(hoursAgo(120), NOW)).toBeCloseTo(0.4);
    expect(getObservationOpacity(hoursAgo(168), NOW)).toBeCloseTo(0.25);
  });

  it("never drops below the minimum for older observations", () => {
    expect(getObservationOpacity(hoursAgo(14 * 24), NOW)).toBe(OBSERVATION_MIN_OPACITY);
  });

  it("treats future times as new and invalid times as old", () => {
    expect(getObservationOpacity(hoursAgo(-2), NOW)).toBe(1);
    expect(getObservationOpacity("ukjent", NOW)).toBe(OBSERVATION_MIN_OPACITY);
  });

  it("respects the UTC offset in observedAt", () => {
    expect(getObservationOpacity("2026-12-25T12:00:00+01:00", NOW)).toBeCloseTo(0.55);
  });
});

describe("toMapLibreGeoJson (task-055)", () => {
  it("adds age-based opacity and keeps the category", () => {
    const data = normalizeRegobsObservations(
      [
        {
          RegId: 1,
          GeoHazardTID: 10,
          DtObsTime: hoursAgo(72),
          ObsLocation: { Latitude: 61.28, Longitude: 7.05 },
          DangerObs: [{ DangerSignName: "Skytende sprekker" }],
        },
      ],
      { days: 3 },
    );
    const geojson = toMapLibreGeoJson(data, NOW);
    if (typeof geojson === "string" || geojson.type !== "FeatureCollection") {
      throw new Error("Forventet FeatureCollection");
    }
    expect(geojson.features).toHaveLength(1);
    expect(geojson.features[0].properties?.primaryCategory).toBe("danger_sign");
    expect(geojson.features[0].properties?.opacity).toBeCloseTo(0.55);
  });
});
