import { describe, expect, it } from "vitest";
import { buildLegendEntries } from "@/lib/map/legend";

describe("legend pure builder", () => {
  it("returns empty array when no raster layers are active", () => {
    expect(
      buildLegendEntries({
        activeLayers: [],
        snowEnabled: false,
        snowTheme: "sd",
      }),
    ).toEqual([]);
  });

  it("builds steepness scale preserving desktop intervals, mobile ticks, and >45° screen reader label", () => {
    const [entry] = buildLegendEntries({
      activeLayers: ["steepness"],
      snowEnabled: false,
      snowTheme: "sd",
    });

    expect(entry.id).toBe("steepness");
    expect(entry.label).toBe("Bratthet");
    expect(entry.removeLabel).toBe("Slå av bratthetskart");
    expect(entry.swatches.map((s) => s.shortLabel)).toEqual([
      "27°",
      "30°",
      "35°",
      "40°",
      "45°",
    ]);
    expect(entry.swatches.map((s) => s.fullLabel)).toEqual([
      "27–30°",
      "30–35°",
      "35–40°",
      "40–45°",
      ">45°",
    ]);
    expect(entry.swatches[4]?.screenReaderLabel).toBe("mer enn 45°");
  });

  it("builds runout scale with short mobile words and full desktop labels", () => {
    const [entry] = buildLegendEntries({
      activeLayers: ["runout"],
      snowEnabled: false,
      snowTheme: "sd",
    });

    expect(entry.id).toBe("runout");
    expect(entry.label).toBe("Utløp");
    expect(entry.removeLabel).toBe("Slå av utløpssoner");
    expect(entry.swatches.map((s) => s.shortLabel)).toEqual([
      "Kort",
      "Middels",
      "Langt",
    ]);
    expect(entry.swatches.map((s) => s.fullLabel)).toEqual([
      "Kort utløp",
      "Middels utløp",
      "Langt utløp",
    ]);
  });

  it("builds seNorge snow depth (sd) and fresh snow (sdfsw) scales in canonical order", () => {
    const sdEntries = buildLegendEntries({
      activeLayers: ["steepness", "runout"],
      snowEnabled: true,
      snowTheme: "sd",
    });
    expect(sdEntries.map((e) => e.id)).toEqual(["snow", "steepness", "runout"]);
    expect(sdEntries[0]?.label).toBe("Snødybde, cm");
    expect(sdEntries[0]?.swatches.map((s) => s.shortLabel)).toEqual([
      "0",
      "1",
      "25",
      "50",
      "100",
      "150",
      "200",
      "300",
    ]);

    const sdfswEntries = buildLegendEntries({
      activeLayers: [],
      snowEnabled: true,
      snowTheme: "sdfsw",
    });
    expect(sdfswEntries[0]?.label).toBe("Nysnø, cm");
    expect(sdfswEntries[0]?.swatches.map((s) => s.shortLabel)).toEqual([
      "0",
      "0,5",
      "2",
      "5",
      "10",
      "25",
      "50",
      "100",
    ]);
  });
});
