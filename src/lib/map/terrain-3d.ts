import type maplibregl from "maplibre-gl";
import {
  TERRAIN_DEFAULT_ENTRY_PITCH,
  TERRAIN_DEFAULT_HILLSHADE_EXAGGERATION,
  TERRAIN_DEM_CONFIG,
  TERRAIN_DRAG_BEARING_SENSITIVITY,
  TERRAIN_DRAG_PITCH_SENSITIVITY,
  TERRAIN_ENTRY_PITCH_THRESHOLD,
  TERRAIN_HIGH_RES_CONFIG,
  TERRAIN_MAX_PITCH,
  TERRAIN_MIN_PITCH,
  type TerrainDemSourceConfig,
} from "@/config/terrain";
import type { CompassDirection } from "@/types/avalanche";

const COMPASS_DIRECTIONS: readonly CompassDirection[] = [
  "N",
  "NØ",
  "Ø",
  "SØ",
  "S",
  "SV",
  "V",
  "NV",
];

/**
 * Klamper kameravinkel (pitch) til støttet område [0, maxPitch].
 */
export function clampPitch(
  pitch: number,
  maxPitch: number = TERRAIN_MAX_PITCH,
): number {
  if (!Number.isFinite(pitch)) return TERRAIN_MIN_PITCH;
  return Math.min(maxPitch, Math.max(TERRAIN_MIN_PITCH, pitch));
}

/**
 * Normaliserer bearing til [-180, 180] og unngår -0.
 */
export function normalizeBearing(bearing: number): number {
  if (!Number.isFinite(bearing)) return 0;
  let normalized = ((((bearing + 180) % 360) + 360) % 360) - 180;
  if (normalized === -180 && bearing > 0) {
    normalized = 180;
  }
  return normalized === 0 ? 0 : normalized;
}

/**
 * Konverterer bearing til heltalls-asimut [0, 359].
 */
export function bearingToAzimuth(bearing: number): number {
  if (!Number.isFinite(bearing)) return 0;
  return Math.round(((bearing % 360) + 360) % 360) % 360;
}

/**
 * Mapper bearing til norsk 8-punkts kompassretning som kameraet ser mot.
 */
export function bearingToCompassDirection(bearing: number): CompassDirection {
  const azimuth = bearingToAzimuth(bearing);
  const index = Math.floor(((azimuth + 22.5) % 360) / 45);
  return COMPASS_DIRECTIONS[index] ?? "N";
}

/**
 * Formaterer lesbar kameraretning, f.eks. "Ser mot NØ · 42°".
 */
export function bearingToCompassLabel(bearing: number): string {
  const azimuth = bearingToAzimuth(bearing);
  const direction = bearingToCompassDirection(bearing);
  return `Ser mot ${direction} · ${azimuth}°`;
}

/**
 * Beregner ønsket pitch ved overgang fra 2D til 3D-visning.
 */
export function computeNext3DEntryPitch(currentPitch: number): number {
  if (!Number.isFinite(currentPitch) || currentPitch < TERRAIN_ENTRY_PITCH_THRESHOLD) {
    return TERRAIN_DEFAULT_ENTRY_PITCH;
  }
  return clampPitch(currentPitch);
}

/**
 * Sjekker om høydeoverdrivelsen forsterker terrenget (> 1.0x).
 */
export function isTerrainExaggerated(exaggeration: number): boolean {
  return Number.isFinite(exaggeration) && exaggeration > 1;
}

/**
 * Beregner ny bearing/pitch ved draing i «Roter & vipp»-modus.
 * Matcher retningen til MapLibres innebygde MouseRotate-/MousePitchHandler.
 */
export function computeOrbitDragCamera(
  current: { readonly bearing: number; readonly pitch: number },
  delta: { readonly dx: number; readonly dy: number },
): { readonly bearing: number; readonly pitch: number } {
  return {
    bearing: normalizeBearing(current.bearing - delta.dx * TERRAIN_DRAG_BEARING_SENSITIVITY),
    pitch: clampPitch(current.pitch - delta.dy * TERRAIN_DRAG_PITCH_SENSITIVITY),
  };
}

/**
 * Minimal strukturell kontrakt for MapLibre-operasjoner slik at synkronisering
 * kan enhetstestes uten WebGL.
 */
export interface TerrainMapLike {
  getSource: (id: string) => unknown;
  addSource: (id: string, source: maplibregl.RasterDEMSourceSpecification) => unknown;
  getLayer: (id: string) => unknown;
  addLayer: (layer: maplibregl.AddLayerObject, beforeId?: string) => unknown;
  setLayoutProperty: (
    layerId: string,
    name: "visibility",
    value: "visible" | "none",
  ) => unknown;
  setPaintProperty?: (layerId: string, name: string, value: unknown) => unknown;
  setSky?: (sky: maplibregl.SkySpecification) => unknown;
  moveLayer?: (id: string, beforeId?: string) => unknown;
  setTerrain: (options: maplibregl.TerrainSpecification | null) => unknown;
  getTerrain?: () => maplibregl.TerrainSpecification | null | undefined;
}

export interface SyncTerrain3DOptions {
  readonly enabled: boolean;
  readonly exaggeration: number;
  readonly hillshadeEnabled: boolean;
  readonly beforeHillshadeLayerId?: string;
  /** Skarpere terreng, tydeligere skygge og himmel (Spec 27, `?labs=terreng`). */
  readonly highRes?: boolean;
}

type HillshadePaint = NonNullable<maplibregl.HillshadeLayerSpecification["paint"]>;

const CLASSIC_HILLSHADE_PAINT: HillshadePaint = {
  "hillshade-exaggeration": TERRAIN_DEFAULT_HILLSHADE_EXAGGERATION,
  "hillshade-shadow-color": "#0f172a",
  "hillshade-highlight-color": "#f8fafc",
  "hillshade-accent-color": "#334155",
  "hillshade-illumination-anchor": "map",
  "hillshade-illumination-direction": 315,
};

/** Lys fra fire retninger viser formene uten å dekke farger og stedsnavn i 2D. */
const FLAT_HILLSHADE_PAINT: HillshadePaint = {
  "hillshade-method": "multidirectional",
  "hillshade-exaggeration": 0.35,
  "hillshade-shadow-color": Array<string>(4).fill("rgba(15, 23, 42, 0.53)"),
  "hillshade-highlight-color": Array<string>(4).fill("rgba(255, 255, 255, 0.4)"),
  "hillshade-illumination-anchor": "map",
  "hillshade-illumination-direction": [270, 315, 0, 45],
  "hillshade-illumination-altitude": [35, 35, 35, 35],
};

/** Ett lys fra nordvest og kraftigere kontrast gir dybde i 3D. */
const TERRAIN_HILLSHADE_PAINT: HillshadePaint = {
  ...CLASSIC_HILLSHADE_PAINT,
  "hillshade-method": "standard",
  "hillshade-exaggeration": 0.45,
  "hillshade-highlight-color": "#ffffff",
  "hillshade-illumination-altitude": 45,
};

const TERRAIN_SKY: maplibregl.SkySpecification = {
  "sky-color": "#7fb2e5",
  "horizon-color": "#e6eff7",
  "fog-color": "#dfe9f2",
  "sky-horizon-blend": 0.6,
  "horizon-fog-blend": 0.6,
  "fog-ground-blend": 0.7,
};

function buildDemSourceSpec(
  config: TerrainDemSourceConfig,
): maplibregl.RasterDEMSourceSpecification {
  return {
    type: "raster-dem",
    tiles: [...config.tiles],
    encoding: config.encoding,
    tileSize: config.tileSize,
    minzoom: config.minzoom,
    maxzoom: config.maxzoom,
    attribution: config.attribution,
  };
}

/**
 * Aktiverer/deaktiverer 3D-terreng og valgfri terrengskygge (hillshade).
 * Lazy-lasting: oppretter aldri DEM-kilder før 3D eller skygge faktisk slås på.
 */
export function syncTerrain3D(
  map: TerrainMapLike,
  options: SyncTerrain3DOptions,
): void {
  const {
    enabled,
    exaggeration,
    hillshadeEnabled,
    beforeHillshadeLayerId,
    highRes = false,
  } = options;
  const config = highRes ? TERRAIN_HIGH_RES_CONFIG : TERRAIN_DEM_CONFIG;
  const flatOrTerrainPaint = enabled ? TERRAIN_HILLSHADE_PAINT : FLAT_HILLSHADE_PAINT;
  const hillshadePaint = highRes ? flatOrTerrainPaint : CLASSIC_HILLSHADE_PAINT;

  if (enabled) {
    if (!map.getSource(config.id)) {
      map.addSource(config.id, buildDemSourceSpec(config));
    }
    map.setTerrain({
      source: config.id,
      exaggeration,
    });
    if (highRes) map.setSky?.(TERRAIN_SKY);
  } else if (map.getTerrain ? Boolean(map.getTerrain()) : true) {
    map.setTerrain(null);
  }

  if (hillshadeEnabled) {
    if (!map.getSource(config.hillshadeSourceId)) {
      map.addSource(config.hillshadeSourceId, buildDemSourceSpec(config));
    }

    const resolvedBefore =
      beforeHillshadeLayerId && map.getLayer(beforeHillshadeLayerId)
        ? beforeHillshadeLayerId
        : undefined;

    if (!map.getLayer(config.hillshadeLayerId)) {
      map.addLayer(
        {
          id: config.hillshadeLayerId,
          type: "hillshade",
          source: config.hillshadeSourceId,
          layout: { visibility: "visible" },
          paint: hillshadePaint,
        },
        resolvedBefore,
      );
    } else {
      map.setLayoutProperty(config.hillshadeLayerId, "visibility", "visible");
      if (highRes) {
        for (const [name, value] of Object.entries(hillshadePaint)) {
          map.setPaintProperty?.(config.hillshadeLayerId, name, value);
        }
      }
      if (resolvedBefore) {
        map.moveLayer?.(config.hillshadeLayerId, resolvedBefore);
      }
    }
  } else if (map.getLayer(config.hillshadeLayerId)) {
    map.setLayoutProperty(config.hillshadeLayerId, "visibility", "none");
  }
}
