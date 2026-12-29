/**
 * Sentralisert konfigurasjon for 3D-terreng (DEM) og 3D-navigasjon.
 * DEM-kilden kan enkelt byttes her (f.eks. til Mapterhorn eller egen PMTiles-kilde)
 * uten å endre UI-komponentene.
 */
export type TerrainExaggeration = 1.0 | 1.3;
export type NavigationDragMode = "pan" | "orbit";
export type PitchPresetId = "top" | "oblique" | "horizon";

export interface TerrainDemSourceConfig {
  readonly id: string;
  readonly hillshadeSourceId: string;
  readonly hillshadeLayerId: string;
  readonly label: string;
  readonly tiles: readonly string[];
  readonly encoding: "terrarium" | "mapbox";
  readonly tileSize: number;
  readonly minzoom: number;
  readonly maxzoom: number;
  readonly attribution: string;
  readonly attributionUrl: string;
}

export interface PitchPreset {
  readonly id: PitchPresetId;
  readonly label: string;
  readonly pitch: number;
}

export interface TerrainExaggerationOption {
  readonly value: TerrainExaggeration;
  readonly label: string;
  readonly description: string;
}

export const TERRAIN_DEM_SOURCE_ID = "terrain-dem-source";
/**
 * Separat raster-dem-instans for hillshade slik at MapLibre ikke deler
 * samme kildebuffer mellom setTerrain og hillshade-laget.
 */
export const TERRAIN_HILLSHADE_SOURCE_ID = "terrain-hillshade-source";
export const TERRAIN_HILLSHADE_LAYER_ID = "terrain-hillshade-layer";

/**
 * Gratis åpen høydemodell (AWS Open Data / Mapzen Terrarium DEM, ingen API-nøkkel).
 * Overzoomes automatisk av MapLibre over zoom 14.
 */
export const TERRAIN_DEM_CONFIG: TerrainDemSourceConfig = {
  id: TERRAIN_DEM_SOURCE_ID,
  hillshadeSourceId: TERRAIN_HILLSHADE_SOURCE_ID,
  hillshadeLayerId: TERRAIN_HILLSHADE_LAYER_ID,
  label: "Mapzen / AWS Open Data Terrarium DEM",
  tiles: [
    "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",
  ],
  encoding: "terrarium",
  tileSize: 256,
  minzoom: 0,
  maxzoom: 14,
  attribution: "Terreng: Mapzen / AWS Open Data",
  attributionUrl: "https://registry.opendata.aws/terrain-tiles/",
};

/** MapLibre-protokoll for terrengfliser: Mapterhorn først, dagens terreng som reserve. */
export const TERRAIN_TILE_PROTOCOL = "terrain-dem";
export const TERRAIN_HIGH_RES_TILE_URL = "https://tiles.mapterhorn.com/{z}/{x}/{y}.webp";

/**
 * Terreng basert på Kartverkets DTM 1 m (Spec 27, bak `?labs=terreng`). Høydeprofilen
 * for ruter bruker fortsatt `TERRAIN_DEM_CONFIG`, så stigningstallene er like.
 */
export const TERRAIN_HIGH_RES_CONFIG: TerrainDemSourceConfig = {
  ...TERRAIN_DEM_CONFIG,
  label: "Mapterhorn / Kartverket DTM 1 m",
  tiles: [`${TERRAIN_TILE_PROTOCOL}://{z}/{x}/{y}`],
  tileSize: 512,
  maxzoom: 15,
  attribution: "Terreng: © Kartverket / Mapterhorn",
  attributionUrl: "https://mapterhorn.com/attribution",
};

export const TERRAIN_MIN_PITCH = 0;
export const TERRAIN_MAX_PITCH = 80;
export const TERRAIN_DEFAULT_PITCH_2D = 0;
export const TERRAIN_DEFAULT_ENTRY_PITCH = 58;
export const TERRAIN_ENTRY_PITCH_THRESHOLD = 15;
export const TERRAIN_DEFAULT_EXAGGERATION: TerrainExaggeration = 1.0;

export const TERRAIN_EXAGGERATION_OPTIONS: readonly TerrainExaggerationOption[] = [
  {
    value: 1.0,
    label: "1.0x",
    description: "Ekte proporsjoner (anbefalt for bratthet)",
  },
  {
    value: 1.3,
    label: "1.3x",
    description: "Forsterket relieff",
  },
];

export const TERRAIN_PITCH_PRESETS: readonly PitchPreset[] = [
  { id: "top", label: "Topp 0°", pitch: 0 },
  { id: "oblique", label: "Skrå 55°", pitch: 55 },
  { id: "horizon", label: "Horisont 75°", pitch: 75 },
];

export const TERRAIN_DEFAULT_HILLSHADE_EXAGGERATION = 0.35;
export const TERRAIN_ORBIT_DEGREES_PER_SECOND = 14;
export const TERRAIN_DRAG_BEARING_SENSITIVITY = 0.35;
export const TERRAIN_DRAG_PITCH_SENSITIVITY = 0.25;
