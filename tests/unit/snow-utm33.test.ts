import { describe, expect, it } from "vitest";
import { utm33GridCellKey, wgs84ToUtm33 } from "@/lib/snow/utm33";

describe("wgs84ToUtm33", () => {
  it("projects known Norwegian reference points within 5 meters of EPSG:25833", () => {
    const cases = [
      { name: "Sogndal", lat: 61.2298, lon: 7.0968, expectedX: 76365, expectedY: 6814054 },
      { name: "Hodlekve", lat: 61.275, lon: 6.96, expectedX: 69678, expectedY: 6819959 },
      { name: "Oslo", lat: 59.9139, lon: 10.7522, expectedX: 262344, expectedY: 6649154 },
      { name: "Tromsø", lat: 69.6492, lon: 18.9553, expectedX: 653415, expectedY: 7730363 },
    ];

    for (const c of cases) {
      const actual = wgs84ToUtm33(c.lat, c.lon);
      expect(Math.abs(actual.x - c.expectedX), `${c.name} easting`).toBeLessThanOrEqual(5);
      expect(Math.abs(actual.y - c.expectedY), `${c.name} northing`).toBeLessThanOrEqual(5);
    }
  });

  it("throws RangeError for non-finite or out-of-range coordinates", () => {
    expect(() => wgs84ToUtm33(Number.NaN, 7.1)).toThrow(RangeError);
    expect(() => wgs84ToUtm33(61.2, Number.POSITIVE_INFINITY)).toThrow(RangeError);
    expect(() => wgs84ToUtm33(85, 10)).toThrow(RangeError);
    expect(() => wgs84ToUtm33(-81, 10)).toThrow(RangeError);
    expect(() => wgs84ToUtm33(61.2, 181)).toThrow(RangeError);
  });
});

describe("utm33GridCellKey", () => {
  it("groups points within the same 1 km grid cell", () => {
    expect(utm33GridCellKey(76100, 6814200)).toBe("76:6814");
    expect(utm33GridCellKey(76999, 6814999)).toBe("76:6814");
    expect(utm33GridCellKey(77000, 6814000)).toBe("77:6814");
  });

  it("throws RangeError for non-finite UTM coordinates", () => {
    expect(() => utm33GridCellKey(Number.NaN, 6814000)).toThrow(RangeError);
  });
});
