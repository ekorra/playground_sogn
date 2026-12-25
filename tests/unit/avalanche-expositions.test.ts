import { describe, expect, it } from "vitest";
import {
  describeExpositions,
  formatForecastDate,
  formatOsloClockTime,
} from "@/lib/avalanche/expositions";

describe("describeExpositions", () => {
  it("handles empty and all eight directions", () => {
    expect(describeExpositions([])).toBe("ingen spesifikke himmelretninger");
    expect(
      describeExpositions(["N", "NØ", "Ø", "SØ", "S", "SV", "V", "NV"]),
    ).toBe("alle himmelretninger");
  });

  it("handles a single direction and two directions", () => {
    expect(describeExpositions(["N"])).toBe("nord");
    expect(describeExpositions(["SV"])).toBe("sørvest");
    expect(describeExpositions(["N", "NØ"])).toBe("nord og nordøst");
    expect(describeExpositions(["NV", "N"])).toBe("nordvest og nord");
    expect(describeExpositions(["N", "S"])).toBe("nord og sør");
  });

  it("describes contiguous sectors including wrap-around over north", () => {
    expect(describeExpositions(["N", "NØ", "Ø"])).toBe("fra nord til øst");
    expect(describeExpositions(["NV", "N", "NØ"])).toBe(
      "fra nordvest til nordøst",
    );
    expect(describeExpositions(["NØ", "NV", "N"])).toBe(
      "fra nordvest til nordøst",
    );
    expect(describeExpositions(["S", "SV", "V", "NV", "N"])).toBe(
      "fra sør til nord",
    );
    expect(describeExpositions(["SØ", "S", "SV", "V", "NV", "N", "NØ"])).toBe(
      "fra sørøst til nordøst",
    );
  });

  it("lists non-contiguous directions in compass order and deduplicates", () => {
    expect(describeExpositions(["N", "Ø", "S"])).toBe("nord, øst og sør");
    expect(describeExpositions(["N", "NØ", "S", "SV"])).toBe(
      "nord, nordøst, sør og sørvest",
    );
    expect(describeExpositions(["N", "NØ", "Ø", "N", "Ø"])).toBe(
      "fra nord til øst",
    );
    expect(describeExpositions(["Ø", "NV", "N"])).toBe("nord, øst og nordvest");
  });
});

describe("avalanche display formatters", () => {
  it("formats Oslo clock time with colon in CET and CEST", () => {
    expect(formatOsloClockTime("2026-12-23T07:34:00.000Z")).toBe("08:34");
    expect(formatOsloClockTime("2026-07-01T06:05:00.000Z")).toBe("08:05");
    expect(formatOsloClockTime("invalid")).toBeNull();
  });

  it("formats forecast calendar date without timezone drift", () => {
    expect(formatForecastDate("2026-12-25T00:00:00")).toBe("fredag 25. des");
    expect(formatForecastDate("2026-12-23T00:00:00")).toBe("onsdag 23. des");
    expect(formatForecastDate("2026-02-31T00:00:00")).toBe("2026-02-31");
  });
});
