import { describe, expect, it, vi } from "vitest";
import type maplibregl from "maplibre-gl";
import { TERRAIN_HILLSHADE_LAYER_ID } from "@/config/terrain";
import { REGOBS_CLUSTER_LAYER_ID, REGOBS_POINT_LAYER_ID } from "@/lib/avalanche/regobs-map-layer";
import {
  basemapLayerId,
  ensureBasemapLayer,
  getFirstAboveBasemapLayerId,
  getFirstAboveHillshadeLayerId,
  getFirstAboveSnowRasterLayerId,
  getFirstPointOverlayLayerId,
  overlayLayerId,
  syncOverlayLayer,
} from "@/lib/map/layer-order";
import { SNOW_POINT_HALO_LAYER_ID, SNOW_RASTER_LAYER_ID } from "@/lib/snow/snow-map-layer";
import { VEGVESEN_CAMERAS_POINT_LAYER_ID } from "@/lib/vegvesen/vegvesen-map-layer";

function createFakeMap(initialLayers: string[] = []) {
  const sources = new Map<string, unknown>();
  const layers = [...initialLayers];
  const visibility = new Map<string, unknown>();
  const paint = new Map<string, Map<string, unknown>>();

  const map = {
    getSource: (id: string) => sources.get(id),
    addSource: vi.fn((id: string, spec: unknown) => {
      sources.set(id, spec);
    }),
    getLayer: (id: string) => (layers.includes(id) ? { id } : undefined),
    addLayer: vi.fn((layer: { id: string }, beforeId?: string) => {
      if (beforeId) {
        const idx = layers.indexOf(beforeId);
        if (idx >= 0) {
          layers.splice(idx, 0, layer.id);
          return;
        }
      }
      layers.push(layer.id);
    }),
    setLayoutProperty: vi.fn((layerId: string, _name: string, value: unknown) => {
      visibility.set(layerId, value);
    }),
    setPaintProperty: vi.fn((layerId: string, name: string, value: unknown) => {
      const bucket = paint.get(layerId) ?? new Map<string, unknown>();
      bucket.set(name, value);
      paint.set(layerId, bucket);
    }),
  };

  return {
    map: map as unknown as maplibregl.Map,
    raw: map,
    sources,
    layers,
    visibility,
    paint,
  };
}

describe("map layer-order helpers", () => {
  it("resolves point, snow, hillshade, and basemap insertion anchors in priority order", () => {
    const empty = createFakeMap();
    expect(getFirstPointOverlayLayerId(empty.map)).toBeUndefined();
    expect(getFirstAboveBasemapLayerId(empty.map)).toBeUndefined();

    const withAll = createFakeMap([
      TERRAIN_HILLSHADE_LAYER_ID,
      SNOW_RASTER_LAYER_ID,
      overlayLayerId("steepness"),
      SNOW_POINT_HALO_LAYER_ID,
      REGOBS_CLUSTER_LAYER_ID,
      REGOBS_POINT_LAYER_ID,
      VEGVESEN_CAMERAS_POINT_LAYER_ID,
    ]);
    expect(getFirstPointOverlayLayerId(withAll.map)).toBe(REGOBS_CLUSTER_LAYER_ID);
    expect(getFirstAboveSnowRasterLayerId(withAll.map)).toBe(overlayLayerId("steepness"));
    expect(getFirstAboveHillshadeLayerId(withAll.map)).toBe(SNOW_RASTER_LAYER_ID);
    expect(getFirstAboveBasemapLayerId(withAll.map)).toBe(TERRAIN_HILLSHADE_LAYER_ID);
  });

  it("inserts basemaps below hillshade/overlays and toggles visibility exclusively", () => {
    const fake = createFakeMap([TERRAIN_HILLSHADE_LAYER_ID, overlayLayerId("steepness")]);

    ensureBasemapLayer(fake.map, "topo");
    expect(fake.layers).toEqual([
      basemapLayerId("topo"),
      TERRAIN_HILLSHADE_LAYER_ID,
      overlayLayerId("steepness"),
    ]);
    expect(fake.visibility.get(basemapLayerId("topo"))).toBe("visible");

    ensureBasemapLayer(fake.map, "graatone");
    expect(fake.layers).toEqual([
      basemapLayerId("topo"),
      basemapLayerId("graatone"),
      TERRAIN_HILLSHADE_LAYER_ID,
      overlayLayerId("steepness"),
    ]);
    expect(fake.visibility.get(basemapLayerId("topo"))).toBe("none");
    expect(fake.visibility.get(basemapLayerId("graatone"))).toBe("visible");
  });

  it("keeps runout below steepness and both below point layers while updating opacity and visibility", () => {
    const fake = createFakeMap([basemapLayerId("topo"), SNOW_POINT_HALO_LAYER_ID]);

    syncOverlayLayer(fake.map, "steepness", true, 70);
    syncOverlayLayer(fake.map, "runout", true, 50);

    expect(fake.layers).toEqual([
      basemapLayerId("topo"),
      overlayLayerId("runout"),
      overlayLayerId("steepness"),
      SNOW_POINT_HALO_LAYER_ID,
    ]);

    syncOverlayLayer(fake.map, "runout", true, 35);
    expect(fake.visibility.get(overlayLayerId("runout"))).toBe("visible");
    expect(fake.paint.get(overlayLayerId("runout"))?.get("raster-opacity")).toBe(0.35);

    syncOverlayLayer(fake.map, "runout", false, 35);
    expect(fake.visibility.get(overlayLayerId("runout"))).toBe("none");
  });
});
