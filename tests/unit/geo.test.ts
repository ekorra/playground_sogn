import { describe, expect, it } from "vitest";
import { distanceKm } from "@/lib/geo";

describe("distanceKm", () => {
  it("returns 0 for identical coordinates", () => {
    expect(distanceKm(61.285, 6.993, 61.285, 6.993)).toBe(0);
  });

  it("matches known great-circle distance between Oslo and Bergen", () => {
    const d = distanceKm(59.9139, 10.7522, 60.3913, 5.3221);
    expect(d).toBeGreaterThan(300);
    expect(d).toBeLessThan(310);
  });

  it("is symmetric", () => {
    const aToB = distanceKm(61.285, 6.993, 61.33508, 6.89296);
    const bToA = distanceKm(61.33508, 6.89296, 61.285, 6.993);
    expect(aToB).toBeCloseTo(bToA, 10);
  });

  it("satisfies the triangle inequality", () => {
    const ab = distanceKm(61.285, 6.993, 61.29176, 6.9646);
    const bc = distanceKm(61.29176, 6.9646, 61.33508, 6.89296);
    const ac = distanceKm(61.285, 6.993, 61.33508, 6.89296);
    expect(ac).toBeLessThanOrEqual(ab + bc);
  });

  it("handles antipodal coordinates without returning NaN", () => {
    const d = distanceKm(0, 0, 0, 180);
    expect(Number.isFinite(d)).toBe(true);
    expect(d).toBeCloseTo(Math.PI * 6371, 3);
  });
});
