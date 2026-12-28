import { describe, expect, it } from "vitest";
import {
  buildLegendEntries,
  getLegendContainerClassName,
  getLegendScaleLayout,
} from "@/lib/map/legend";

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

  it("builds steepness scale preserving desktop intervals, mobile ticks, and >50° screen reader label", () => {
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
      "50°",
    ]);
    expect(entry.swatches.map((s) => s.fullLabel)).toEqual([
      "27–30°",
      "30–35°",
      "35–40°",
      "40–45°",
      "45–50°",
      ">50°",
    ]);
    expect(entry.swatches[5]?.screenReaderLabel).toBe("mer enn 50°");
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

describe("legend layout helpers", () => {
  it("never subtracts width via calc(100%-...) on the aside container", () => {
    const desktopClass = getLegendContainerClassName(false);
    const mobileClass = getLegendContainerClassName(true);

    expect(desktopClass).not.toContain("calc(100%-");
    expect(mobileClass).not.toContain("calc(100%-");

    expect(desktopClass).toContain("max-w-full");
    expect(desktopClass.split(/\s+/)).toContain("w-fit");
    expect(desktopClass.split(/\s+/)).not.toContain("w-full");

    expect(mobileClass).toContain("max-w-full");
    expect(mobileClass.split(/\s+/)).toContain("w-full");
    expect(mobileClass.split(/\s+/)).toContain("sm:w-fit");
  });

  it("uses spacious desktop minimum widths (>=260px) and avoids rigid min-w on collapsible layout", () => {
    const desktopRunout = getLegendScaleLayout(3, false);
    const desktopSteepness = getLegendScaleLayout(6, false);
    const desktopSnow = getLegendScaleLayout(8, false);

    expect(desktopRunout).toEqual({
      gridClass: "grid-cols-3",
      barWidthClass: "lg:min-w-[276px]",
    });
    expect(desktopSteepness).toEqual({
      gridClass: "grid-cols-6",
      barWidthClass: "lg:min-w-[312px]",
    });
    expect(desktopSnow).toEqual({
      gridClass: "grid-cols-8",
      barWidthClass: "lg:min-w-[272px]",
    });

    for (const layout of [desktopRunout, desktopSteepness, desktopSnow]) {
      const match = /lg:min-w-\[(\d+)px\]/.exec(layout.barWidthClass);
      expect(match).not.toBeNull();
      expect(Number(match?.[1])).toBeGreaterThanOrEqual(260);
    }

    for (const count of [3, 6, 8]) {
      const mobileLayout = getLegendScaleLayout(count, true);
      expect(mobileLayout.gridClass).toBe(`grid-cols-${count}`);
      expect(mobileLayout.barWidthClass).toBe("min-w-0 flex-1");
      expect(mobileLayout.barWidthClass).not.toContain("min-w-[");
    }
  });
});
