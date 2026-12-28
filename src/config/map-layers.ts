export type BasemapId = "topo" | "graatone" | "toporaster";
export type OverlayLayerId = "steepness" | "runout";

export interface BasemapLayerConfig {
  readonly id: BasemapId;
  readonly label: string;
  readonly description: string;
  readonly tiles: readonly string[];
  readonly tileSize: number;
  readonly minzoom: number;
  readonly maxzoom: number;
  readonly attribution: string;
}

export interface OverlayLayerConfig {
  readonly id: OverlayLayerId;
  readonly label: string;
  readonly shortLabel: string;
  readonly description: string;
  readonly tiles: readonly string[];
  readonly tileSize: number;
  readonly minzoom: number;
  readonly maxzoom: number;
  readonly attribution: string;
}

export interface LegendItem {
  readonly label: string;
  readonly detail?: string;
  readonly color: string;
}

export const DEFAULT_BASEMAP: BasemapId = "topo";
export const DEFAULT_OVERLAY_OPACITY = 70;
export const OVERLAY_MIN_ZOOM = 5;
export const OVERLAY_MAX_ZOOM = 16;

/**
 * Kartverkets offentlige WMTS-tjenester (EPSG:3857).
 * Merk: Dagens tjeneste vedlikeholdes til 13. april 2027 før ny Norgeskart WMTS overtar.
 */
export const BASEMAP_LAYERS: Record<BasemapId, BasemapLayerConfig> = {
  topo: {
    id: "topo",
    label: "Topokart",
    description: "Kartverket topografisk norgeskart",
    tiles: [
      "https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/{z}/{y}/{x}.png",
    ],
    tileSize: 256,
    minzoom: 0,
    maxzoom: 18,
    attribution: "© Kartverket",
  },
  graatone: {
    id: "graatone",
    label: "Gråtone",
    description: "Dempet bakgrunnskart for bedre kontrast mot temalag",
    tiles: [
      "https://cache.kartverket.no/v1/wmts/1.0.0/topograatone/default/webmercator/{z}/{y}/{x}.png",
    ],
    tileSize: 256,
    minzoom: 0,
    maxzoom: 18,
    attribution: "© Kartverket",
  },
  toporaster: {
    id: "toporaster",
    label: "Toporaster",
    description: "Klassisk papirkartstil (raster)",
    tiles: [
      "https://cache.kartverket.no/v1/wmts/1.0.0/toporaster/default/webmercator/{z}/{y}/{x}.png",
    ],
    tileSize: 256,
    minzoom: 0,
    maxzoom: 18,
    attribution: "© Kartverket",
  },
};

export const BASEMAP_ORDER: readonly BasemapId[] = ["topo", "graatone", "toporaster"];

/**
 * Oppstrøms NVE ArcGIS export-tjeneste for KAST utløpsområder (layers 2,3,4).
 * Kalles via server-side proxy /api/tiles/nve-runout/[z]/[x]/[y].png, og direkte fra
 * nettleseren kun som reserve (`src/lib/map/runout-protocol.ts`).
 */
export const NVE_RUNOUT_EXPORT_BASE_URL =
  "https://gis3.nve.no/arcgis/rest/services/wmts/Bratthet_med_utlop_2024/MapServer/export";
export const NVE_RUNOUT_LAYER_IDS = "2,3,4";
/** MapLibre-protokoll for utløpsfliser: egen server først, NVE direkte som reserve. */
export const RUNOUT_TILE_PROTOCOL = "nve-runout";

export const OVERLAY_LAYERS: Record<OverlayLayerId, OverlayLayerConfig> = {
  steepness: {
    id: "steepness",
    label: "Bratthetskart",
    shortLabel: "Bratthet",
    description: "Potensielle løsneområder >27° (NVE Bratthet_2024)",
    tiles: [
      "https://gis3.nve.no/arcgis/rest/services/wmts/Bratthet_2024/MapServer/tile/{z}/{y}/{x}",
    ],
    tileSize: 256,
    minzoom: OVERLAY_MIN_ZOOM,
    maxzoom: OVERLAY_MAX_ZOOM,
    attribution: "© NVE",
  },
  runout: {
    id: "runout",
    label: "Utløpssoner (KAST)",
    shortLabel: "Utløp",
    description: "Korte, middels og lange skredutløp for friluftsferdsel",
    tiles: [`${RUNOUT_TILE_PROTOCOL}://{z}/{x}/{y}`],
    tileSize: 256,
    minzoom: OVERLAY_MIN_ZOOM,
    maxzoom: OVERLAY_MAX_ZOOM,
    attribution: "© NVE / Varsom",
  },
};

export const OVERLAY_ORDER: readonly OverlayLayerId[] = ["steepness", "runout"];

/**
 * Fargeklasser for bratthetskart (NVE `Bratthet_2024`).
 * Fargene må være identiske med pikselfargene i flisene. Gradklassene er dokumentert på
 * https://hjelp.ut.no/hc/no/articles/360011554920-Om-Bratthet-og-utløpsområdekart
 */
export const STEEPNESS_LEGEND: readonly LegendItem[] = [
  { label: "27–30°", detail: "Nær løsnegrense", color: "#38a800" },
  { label: "30–35°", detail: "Flakskred mulig", color: "#ffff00" },
  { label: "35–40°", detail: "Svært utsatt", color: "#ffaa00" },
  { label: "40–45°", detail: "Ekstremt bratt", color: "#ff5500" },
  { label: "45–50°", detail: "Ekstremt bratt", color: "#ff0000" },
  { label: ">50°", detail: "Svært bratt / løssnø", color: "#730000" },
];

/**
 * Fargeklasser for utløpsområder (NVE KAST — alfavinkelmodellen).
 * Fargene må være identiske med pikselfargene i `Bratthet_med_utlop_2024` (lag 2, 3 og 4).
 */
export const RUNOUT_LEGEND: readonly LegendItem[] = [
  { label: "Kort utløp", detail: "α = 32°", color: "#004da8" },
  { label: "Middels utløp", detail: "α = 27°", color: "#4c9bff" },
  { label: "Langt utløp", detail: "α = 23° (95 %)", color: "#9ab1e6" },
];

export function isBasemapId(value: string): value is BasemapId {
  return value === "topo" || value === "graatone" || value === "toporaster";
}

export function isOverlayLayerId(value: string): value is OverlayLayerId {
  return value === "steepness" || value === "runout";
}
