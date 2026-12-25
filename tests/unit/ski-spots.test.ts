import { describe, expect, it } from "vitest";
import {
  DAY_STRIP_REFERENCE_SPOT_ID,
  SOGNDAL_SKI_SPOTS,
  getDayStripReferenceSpot,
} from "@/config/ski-spots";
import { SOGNDAL_BBOX, isWithinBbox } from "@/config/sogndal";
import { distanceKm } from "@/lib/geo";

interface ReferenceSpot {
  readonly lat: number;
  readonly lon: number;
  readonly elevationM: number;
}

/**
 * Kontrollverdier fra Spec 11 (Kartverket stedsnavn og høydedata, 2026-12-25)
 * samt brukerbeslutning for Rindabotn («Rindabotnen») og uendret Hodlekve skisenter.
 */
const REFERENCE_SPOTS: Readonly<Record<string, ReferenceSpot>> = {
  hodlekve: { lat: 61.285, lon: 6.993, elevationM: 475 },
  rindabotn: { lat: 61.29176, lon: 6.9646, elevationM: 644 },
  togga: { lat: 61.33508, lon: 6.89296, elevationM: 1203 },
  storehaugfjellet: { lat: 61.17275, lon: 7.12073, elevationM: 1146 },
  anestolen: { lat: 61.36539, lon: 6.90802, elevationM: 444 },
  gunvordalsbreen: { lat: 61.31104, lon: 6.80099, elevationM: 1548 },
  frudalshesten: { lat: 61.35819, lon: 6.82303, elevationM: 1550 },
};

describe("SOGNDAL_SKI_SPOTS coordinates and elevations", () => {
  it("contains all 7 unique spots inside SOGNDAL_BBOX with non-empty sourceNote", () => {
    expect(SOGNDAL_SKI_SPOTS).toHaveLength(7);
    const ids = new Set<string>();
    for (const spot of SOGNDAL_SKI_SPOTS) {
      expect(ids.has(spot.id)).toBe(false);
      ids.add(spot.id);
      expect(isWithinBbox(spot.lon, spot.lat, SOGNDAL_BBOX)).toBe(true);
      expect(spot.sourceNote.trim().length).toBeGreaterThan(0);
    }
    expect(Array.from(ids).sort()).toEqual(Object.keys(REFERENCE_SPOTS).sort());
  });

  it("keeps every spot within 1 km and ±40 m of its verified reference position", () => {
    for (const spot of SOGNDAL_SKI_SPOTS) {
      const ref = REFERENCE_SPOTS[spot.id];
      expect(ref, `Missing reference for ${spot.id}`).toBeDefined();
      const driftKm = distanceKm(spot.lat, spot.lon, ref.lat, ref.lon);
      expect(driftKm, `${spot.id} drifted ${driftKm.toFixed(3)} km`).toBeLessThan(1);
      const elevationDiff = Math.abs(spot.elevationM - ref.elevationM);
      expect(
        elevationDiff,
        `${spot.id} elevation differs by ${elevationDiff} m`,
      ).toBeLessThanOrEqual(40);
    }
  });

  it("keeps Hodlekve unchanged at altitude 475 for weather E2E compatibility", () => {
    const hodlekve = SOGNDAL_SKI_SPOTS.find((spot) => spot.id === "hodlekve");
    expect(hodlekve).toMatchObject({
      lat: 61.285,
      lon: 6.993,
      elevationM: 475,
    });
  });

  it("places Rindabotn at Kartverket Rindabotnen coordinates and uses it as DayStrip reference", () => {
    expect(DAY_STRIP_REFERENCE_SPOT_ID).toBe("rindabotn");
    const rindabotn = getDayStripReferenceSpot();
    expect(rindabotn).toMatchObject({
      id: "rindabotn",
      name: "Rindabotn",
      lat: 61.29176,
      lon: 6.9646,
      elevationM: 644,
    });
  });
});
