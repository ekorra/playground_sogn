import { describe, expect, it } from "vitest";
import { SOGNDAL_BBOX, SOGNDAL_CENTER, isWithinBbox } from "@/config/sogndal";

describe("sogndal config", () => {
  it("keeps SOGNDAL_CENTER inside SOGNDAL_BBOX", () => {
    expect(isWithinBbox(SOGNDAL_CENTER.lng, SOGNDAL_CENTER.lat, SOGNDAL_BBOX)).toBe(true);
  });

  it("returns false for coordinates outside Sogndal area", () => {
    // Oslo coordinates
    expect(isWithinBbox(10.7522, 59.9139)).toBe(false);
  });
});
