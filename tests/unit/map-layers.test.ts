import { describe, expect, it } from "vitest";
import {
  BASEMAP_LAYERS,
  BASEMAP_ORDER,
  DEFAULT_BASEMAP,
  DEFAULT_OVERLAY_OPACITY,
  OVERLAY_LAYERS,
  OVERLAY_ORDER,
  RUNOUT_LEGEND,
  STEEPNESS_LEGEND,
  isBasemapId,
  isOverlayLayerId,
} from "@/config/map-layers";

describe("map-layers config", () => {
  it("defines expected basemaps with Kartverket WMTS URLs", () => {
    expect(DEFAULT_BASEMAP).toBe("topo");
    expect(BASEMAP_ORDER).toEqual(["topo", "graatone", "toporaster"]);

    for (const id of BASEMAP_ORDER) {
      const cfg = BASEMAP_LAYERS[id];
      expect(cfg.tiles[0]).toContain("https://cache.kartverket.no/v1/wmts/1.0.0/");
      expect(cfg.tiles[0]).toContain("{z}/{y}/{x}.png");
      expect(cfg.attribution).toContain("Kartverket");
    }
  });

  it("defines steepness (WMTS) and runout (proxy) overlay layers", () => {
    expect(DEFAULT_OVERLAY_OPACITY).toBe(70);
    expect(OVERLAY_ORDER).toEqual(["steepness", "runout"]);

    expect(OVERLAY_LAYERS.steepness.tiles[0]).toContain("Bratthet_2024/MapServer/tile/{z}/{y}/{x}");
    expect(OVERLAY_LAYERS.steepness.minzoom).toBe(5);
    expect(OVERLAY_LAYERS.steepness.maxzoom).toBe(16);

    expect(OVERLAY_LAYERS.runout.tiles[0]).toBe("/api/tiles/nve-runout/{z}/{x}/{y}.png");
    expect(OVERLAY_LAYERS.runout.minzoom).toBe(5);
    expect(OVERLAY_LAYERS.runout.maxzoom).toBe(16);
  });

  it("provides legends for steepness and KAST runout classes", () => {
    expect(STEEPNESS_LEGEND.map((item) => item.color)).toEqual([
      "#38a800",
      "#ffff00",
      "#ffaa00",
      "#ff5500",
      "#ff0000",
      "#730000",
    ]);
    expect(STEEPNESS_LEGEND[0].label).toBe("27–30°");
    expect(STEEPNESS_LEGEND[5].label).toBe(">50°");

    expect(RUNOUT_LEGEND.map((item) => item.color)).toEqual([
      "#004da8",
      "#4c9bff",
      "#9ab1e6",
    ]);
    expect(RUNOUT_LEGEND.map((item) => item.label)).toEqual([
      "Kort utløp",
      "Middels utløp",
      "Langt utløp",
    ]);
  });

  it("validates basemap and overlay layer ids", () => {
    expect(isBasemapId("topo")).toBe(true);
    expect(isBasemapId("graatone")).toBe(true);
    expect(isBasemapId("toporaster")).toBe(true);
    expect(isBasemapId("satellite")).toBe(false);

    expect(isOverlayLayerId("steepness")).toBe(true);
    expect(isOverlayLayerId("runout")).toBe(true);
    expect(isOverlayLayerId("weather")).toBe(false);
  });
});
