import { describe, expect, it, vi, type Mock } from "vitest";
import {
  TERRAIN_DEFAULT_ENTRY_PITCH,
  TERRAIN_DEFAULT_EXAGGERATION,
  TERRAIN_DEM_CONFIG,
  TERRAIN_DEM_SOURCE_ID,
  TERRAIN_HILLSHADE_LAYER_ID,
  TERRAIN_HILLSHADE_SOURCE_ID,
  TERRAIN_MAX_PITCH,
  TERRAIN_PITCH_PRESETS,
} from "@/config/terrain";
import {
  bearingToAzimuth,
  bearingToCompassDirection,
  bearingToCompassLabel,
  clampPitch,
  computeNext3DEntryPitch,
  computeOrbitDragCamera,
  isTerrainExaggerated,
  normalizeBearing,
  syncTerrain3D,
  type TerrainMapLike,
} from "@/lib/map/terrain-3d";

interface MockMapState {
  readonly sources: Map<string, unknown>;
  readonly layers: string[];
  readonly layerVisibility: Map<string, unknown>;
  terrain: { source: string; exaggeration?: number } | null;
}

function createMockTerrainMap(initialLayers: string[] = []): {
  map: TerrainMapLike;
  state: MockMapState;
  addSource: ReturnType<typeof vi.fn>;
  addLayer: ReturnType<typeof vi.fn>;
  setLayoutProperty: ReturnType<typeof vi.fn>;
  moveLayer: Mock<(id: string, beforeId?: string) => void>;
  setTerrain: ReturnType<typeof vi.fn>;
} {
  const state: MockMapState = {
    sources: new Map(),
    layers: [...initialLayers],
    layerVisibility: new Map(),
    terrain: null,
  };

  const addSource = vi.fn((id: string, spec: unknown) => {
    state.sources.set(id, spec);
  });

  const addLayer = vi.fn((layer: { id: string }, beforeId?: string) => {
    if (beforeId) {
      const idx = state.layers.indexOf(beforeId);
      if (idx >= 0) {
        state.layers.splice(idx, 0, layer.id);
        return;
      }
    }
    state.layers.push(layer.id);
  });

  const setLayoutProperty = vi.fn((layerId: string, _name: string, value: unknown) => {
    state.layerVisibility.set(layerId, value);
  });

  const moveLayer = vi.fn((id: string, beforeId?: string) => {
    const from = state.layers.indexOf(id);
    if (from >= 0) state.layers.splice(from, 1);
    if (beforeId) {
      const to = state.layers.indexOf(beforeId);
      if (to >= 0) {
        state.layers.splice(to, 0, id);
        return;
      }
    }
    state.layers.push(id);
  });

  const setTerrain = vi.fn((options: { source: string; exaggeration?: number } | null) => {
    state.terrain = options;
  });

  const map: TerrainMapLike = {
    getSource: (id) => state.sources.get(id),
    addSource,
    getLayer: (id) => (state.layers.includes(id) ? { id } : undefined),
    addLayer,
    setLayoutProperty,
    moveLayer,
    setTerrain,
    getTerrain: () => state.terrain,
  };

  return { map, state, addSource, addLayer, setLayoutProperty, moveLayer, setTerrain };
}

describe("terrain config", () => {
  it("configures free AWS Open Data Terrarium DEM with expected defaults", () => {
    expect(TERRAIN_DEM_CONFIG.id).toBe(TERRAIN_DEM_SOURCE_ID);
    expect(TERRAIN_DEM_CONFIG.hillshadeSourceId).toBe(TERRAIN_HILLSHADE_SOURCE_ID);
    expect(TERRAIN_DEM_CONFIG.hillshadeLayerId).toBe(TERRAIN_HILLSHADE_LAYER_ID);
    expect(TERRAIN_DEM_CONFIG.id).not.toBe(TERRAIN_DEM_CONFIG.hillshadeSourceId);
    expect(TERRAIN_DEM_CONFIG.tiles[0]).toBe(
      "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",
    );
    expect(TERRAIN_DEM_CONFIG.encoding).toBe("terrarium");
    expect(TERRAIN_DEM_CONFIG.tileSize).toBe(256);
    expect(TERRAIN_DEM_CONFIG.maxzoom).toBe(14);
    expect(TERRAIN_DEM_CONFIG.attribution).toContain("Mapzen / AWS Open Data");
    expect(TERRAIN_DEFAULT_EXAGGERATION).toBe(1.0);
    expect(TERRAIN_MAX_PITCH).toBe(80);
    expect(TERRAIN_PITCH_PRESETS.map((p) => p.pitch)).toEqual([0, 55, 75]);
  });
});

describe("terrain-3d pure helpers", () => {
  it("clamps pitch to [0, maxPitch] and falls back to 0 on non-finite values", () => {
    expect(clampPitch(-12)).toBe(0);
    expect(clampPitch(0)).toBe(0);
    expect(clampPitch(58)).toBe(58);
    expect(clampPitch(95)).toBe(80);
    expect(clampPitch(60, 45)).toBe(45);
    expect(clampPitch(Number.NaN)).toBe(0);
    expect(clampPitch(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it("normalizes bearing into [-180, 180] without negative zero", () => {
    expect(Object.is(normalizeBearing(0), 0)).toBe(true);
    expect(Object.is(normalizeBearing(-0), 0)).toBe(true);
    expect(Object.is(normalizeBearing(360), 0)).toBe(true);
    expect(Object.is(normalizeBearing(-360), 0)).toBe(true);
    expect(normalizeBearing(180)).toBe(180);
    expect(normalizeBearing(-180)).toBe(-180);
    expect(normalizeBearing(270)).toBe(-90);
    expect(normalizeBearing(-270)).toBe(90);
    expect(normalizeBearing(405)).toBe(45);
    expect(normalizeBearing(Number.NaN)).toBe(0);
  });

  it("converts bearing to azimuth, Norwegian compass sectors and label", () => {
    expect(bearingToAzimuth(0)).toBe(0);
    expect(bearingToAzimuth(-45)).toBe(315);
    expect(bearingToAzimuth(359.8)).toBe(0);
    expect(bearingToAzimuth(Number.NaN)).toBe(0);

    expect(bearingToCompassDirection(0)).toBe("N");
    expect(bearingToCompassDirection(42)).toBe("NØ");
    expect(bearingToCompassDirection(90)).toBe("Ø");
    expect(bearingToCompassDirection(135)).toBe("SØ");
    expect(bearingToCompassDirection(180)).toBe("S");
    expect(bearingToCompassDirection(-135)).toBe("SV");
    expect(bearingToCompassDirection(-90)).toBe("V");
    expect(bearingToCompassDirection(-45)).toBe("NV");

    expect(bearingToCompassLabel(42)).toBe("Ser mot NØ · 42°");
    expect(bearingToCompassLabel(-45)).toBe("Ser mot NV · 315°");
  });

  it("chooses smooth 3D entry pitch only when camera is near flat", () => {
    expect(computeNext3DEntryPitch(0)).toBe(TERRAIN_DEFAULT_ENTRY_PITCH);
    expect(computeNext3DEntryPitch(14.9)).toBe(TERRAIN_DEFAULT_ENTRY_PITCH);
    expect(computeNext3DEntryPitch(15)).toBe(15);
    expect(computeNext3DEntryPitch(62)).toBe(62);
    expect(computeNext3DEntryPitch(95)).toBe(TERRAIN_MAX_PITCH);
    expect(computeNext3DEntryPitch(Number.NaN)).toBe(TERRAIN_DEFAULT_ENTRY_PITCH);
  });

  it("computes orbit drag camera updates with bearing normalization and pitch clamping", () => {
    const moved = computeOrbitDragCamera({ bearing: 0, pitch: 50 }, { dx: 100, dy: -40 });
    expect(moved.bearing).toBeCloseTo(-35);
    expect(moved.pitch).toBeCloseTo(60);

    const clampedHigh = computeOrbitDragCamera(
      { bearing: 170, pitch: 78 },
      { dx: -100, dy: -200 },
    );
    expect(clampedHigh.bearing).toBeCloseTo(-155);
    expect(clampedHigh.pitch).toBe(80);

    const clampedLow = computeOrbitDragCamera(
      { bearing: 0, pitch: 5 },
      { dx: 0, dy: 200 },
    );
    expect(clampedLow.pitch).toBe(0);
  });

  it("identifies exaggerated terrain factors accurately", () => {
    expect(isTerrainExaggerated(1.0)).toBe(false);
    expect(isTerrainExaggerated(1.3)).toBe(true);
    expect(isTerrainExaggerated(0.8)).toBe(false);
    expect(isTerrainExaggerated(Number.NaN)).toBe(false);
    expect(isTerrainExaggerated(Number.POSITIVE_INFINITY)).toBe(false);
  });
});

describe("syncTerrain3D", () => {
  it("stays completely lazy in 2D with hillshade disabled", () => {
    const mock = createMockTerrainMap(["basemap-topo-layer"]);
    syncTerrain3D(mock.map, {
      enabled: false,
      exaggeration: 1.0,
      hillshadeEnabled: false,
    });

    expect(mock.addSource).not.toHaveBeenCalled();
    expect(mock.addLayer).not.toHaveBeenCalled();
    expect(mock.setTerrain).not.toHaveBeenCalled();
  });

  it("adds Terrarium DEM source when enabling 3D, updates exaggeration, and disables cleanly", () => {
    const mock = createMockTerrainMap(["basemap-topo-layer"]);

    syncTerrain3D(mock.map, {
      enabled: true,
      exaggeration: 1.0,
      hillshadeEnabled: false,
    });

    expect(mock.addSource).toHaveBeenCalledTimes(1);
    expect(mock.addSource).toHaveBeenCalledWith(
      TERRAIN_DEM_SOURCE_ID,
      expect.objectContaining({
        type: "raster-dem",
        encoding: "terrarium",
        tileSize: 256,
        maxzoom: 14,
      }),
    );
    expect(mock.setTerrain).toHaveBeenLastCalledWith({
      source: TERRAIN_DEM_SOURCE_ID,
      exaggeration: 1.0,
    });

    syncTerrain3D(mock.map, {
      enabled: true,
      exaggeration: 1.3,
      hillshadeEnabled: false,
    });
    expect(mock.addSource).toHaveBeenCalledTimes(1);
    expect(mock.setTerrain).toHaveBeenLastCalledWith({
      source: TERRAIN_DEM_SOURCE_ID,
      exaggeration: 1.3,
    });

    syncTerrain3D(mock.map, {
      enabled: false,
      exaggeration: 1.3,
      hillshadeEnabled: false,
    });
    expect(mock.setTerrain).toHaveBeenLastCalledWith(null);
    expect(mock.state.terrain).toBeNull();
  });

  it("uses a separate hillshade DEM source and preserves layer order across basemap switches", () => {
    const mock = createMockTerrainMap(["basemap-topo-layer", "overlay-steepness-layer"]);

    syncTerrain3D(mock.map, {
      enabled: true,
      exaggeration: 1.0,
      hillshadeEnabled: true,
      beforeHillshadeLayerId: "overlay-steepness-layer",
    });

    expect(mock.state.sources.has(TERRAIN_DEM_SOURCE_ID)).toBe(true);
    expect(mock.state.sources.has(TERRAIN_HILLSHADE_SOURCE_ID)).toBe(true);
    expect(mock.state.layers).toEqual([
      "basemap-topo-layer",
      TERRAIN_HILLSHADE_LAYER_ID,
      "overlay-steepness-layer",
    ]);

    // Simulate basemap switch moving hillshade below the overlay again
    mock.moveLayer(TERRAIN_HILLSHADE_LAYER_ID);
    syncTerrain3D(mock.map, {
      enabled: true,
      exaggeration: 1.0,
      hillshadeEnabled: true,
      beforeHillshadeLayerId: "overlay-steepness-layer",
    });

    expect(mock.state.layers).toEqual([
      "basemap-topo-layer",
      TERRAIN_HILLSHADE_LAYER_ID,
      "overlay-steepness-layer",
    ]);
    expect(mock.setLayoutProperty).toHaveBeenCalledWith(
      TERRAIN_HILLSHADE_LAYER_ID,
      "visibility",
      "visible",
    );

    syncTerrain3D(mock.map, {
      enabled: false,
      exaggeration: 1.0,
      hillshadeEnabled: false,
    });
    expect(mock.setLayoutProperty).toHaveBeenLastCalledWith(
      TERRAIN_HILLSHADE_LAYER_ID,
      "visibility",
      "none",
    );
  });

  it("uses high-res terrain, sky and separate 2D/3D shading when enabled", () => {
    const mock = createMockTerrainMap(["basemap-topo-layer"]);
    const setPaintProperty = vi.fn();
    const setSky = vi.fn();
    const map: TerrainMapLike = { ...mock.map, setPaintProperty, setSky };
    const sync = (enabled: boolean) =>
      syncTerrain3D(map, { enabled, exaggeration: 1, hillshadeEnabled: true, highRes: true });

    sync(false);
    expect(mock.addSource).toHaveBeenCalledWith(
      TERRAIN_HILLSHADE_SOURCE_ID,
      expect.objectContaining({
        tiles: ["terrain-dem://{z}/{x}/{y}"],
        tileSize: 512,
        maxzoom: 15,
      }),
    );
    expect(mock.addLayer.mock.calls[0][0].paint["hillshade-method"]).toBe("multidirectional");
    expect(setSky).not.toHaveBeenCalled();

    sync(true);
    expect(setSky).toHaveBeenCalledTimes(1);
    expect(setPaintProperty).toHaveBeenCalledWith(
      TERRAIN_HILLSHADE_LAYER_ID,
      "hillshade-method",
      "standard",
    );
  });
});
