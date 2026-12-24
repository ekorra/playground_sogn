import type { LegendItem } from "@/config/map-layers";
import type { SnowLayerTheme, SnowMapMode } from "@/types/snow";

/**
 * Verifiserte detaljer fra NVE seNorge Snø og klima WMS `GetCapabilities` (2026-12-23):
 * - Versjon: WMS 1.3.0
 * - Endepunkt: https://kart.nve.no/enterprise/services/seNorgeGrid_png/ImageServer/WMSServer
 * - Støttede lag: `sd` (Snødybde, cm) og `sdfsw` (Nysnødybde 1 døgn, cm)
 *   (samt tilleggslag som `sdfsw3d`, `swe`, `lwc` m.fl. — ikke aktivert i v1)
 * - Koordinatsystem (GetMap): `CRS=EPSG:3857` (fungerer direkte selv om topp-CRS lister 32632/32633/25832/25833)
 * - Tidsdimensjon: `TIME=YYYY-MM-DD` (ISO8601 `P1D`)
 * - Format: `FORMAT=image/png` med `TRANSPARENT=TRUE` (returnerer 256×256 RGBA PNG)
 */
export const SENORGE_WMS_BASE_URL =
  "https://kart.nve.no/enterprise/services/seNorgeGrid_png/ImageServer/WMSServer";
export const NVE_GTS_BASE_URL = "https://gts.nve.no/api/GridTimeSeries";
export const SENORGE_PORTAL_URL = "https://www.senorge.no";
export const SNOW_ATTRIBUTION = "Snødata: © NVE / seNorge (NLOD)";

export const SNOW_MIN_DATE = "1960-01-01";
/** Prognosehorisont: Dag 0 (i dag) t.o.m. Dag +9 = 10 dager på slideren. */
export const SNOW_FORECAST_HORIZON_DAYS = 9;
export const SNOW_SLIDER_DAYS = 10;
export const SNOW_MAX_PERIOD_DAYS = 366;

export const SNOW_NORWAY_BOUNDS = {
  minLat: 57,
  maxLat: 72,
  minLon: 4,
  maxLon: 32,
} as const;

export const DEFAULT_SNOW_OPACITY = 65;
export const SNOW_TILE_MIN_ZOOM = 5;
export const SNOW_TILE_MAX_ZOOM = 16;

export interface SnowThemeMeta {
  readonly id: SnowLayerTheme;
  readonly label: string;
  readonly shortLabel: string;
  readonly legendTitle: string;
  readonly unit: string;
}

export const SNOW_THEME_META: Record<SnowLayerTheme, SnowThemeMeta> = {
  sd: {
    id: "sd",
    label: "Snødybde",
    shortLabel: "Snødybde",
    legendTitle: "Snødybde (seNorge)",
    unit: "cm",
  },
  sdfsw: {
    id: "sdfsw",
    label: "Nysnø (1 døgn)",
    shortLabel: "Nysnø 1 d",
    legendTitle: "Nysnø 1 døgn (seNorge)",
    unit: "cm",
  },
};

export const SNOW_THEME_ORDER: readonly SnowLayerTheme[] = ["sd", "sdfsw"];

/**
 * Fargeskala for NVE seNorge `sd` (snødybde i cm), verifisert mot live WMS-fliser og GTS.
 */
export const SENORGE_SD_LEGEND: readonly LegendItem[] = [
  { label: "0 cm", detail: "Barmark", color: "#ccf57a" },
  { label: "1–25 cm", color: "#d9ffff" },
  { label: "25–50 cm", color: "#b3ffff" },
  { label: "50–100 cm", color: "#80ebff" },
  { label: "100–150 cm", color: "#40ccff" },
  { label: "150–200 cm", color: "#0099ff" },
  { label: "200–300 cm", color: "#0019ff" },
  { label: "> 300 cm", color: "#000099" },
];

/**
 * Fargeskala for NVE seNorge `sdfsw` (nysnødybde per døgn i cm), verifisert mot live WMS-fliser og GTS.
 */
export const SENORGE_SDFSW_LEGEND: readonly LegendItem[] = [
  { label: "0 cm", detail: "Snødekke / barmark", color: "#e5e5e5" },
  { label: "0,5–2 cm", color: "#d9ffff" },
  { label: "2–5 cm", color: "#b3ffff" },
  { label: "5–10 cm", color: "#80ebff" },
  { label: "10–25 cm", color: "#40ccff" },
  { label: "25–50 cm", color: "#0099ff" },
  { label: "50–100 cm", color: "#0019ff" },
  { label: "> 100 cm", color: "#000099" },
];

export function isSnowLayerTheme(value: string): value is SnowLayerTheme {
  return value === "sd" || value === "sdfsw";
}

export function isSnowMapMode(value: string): value is SnowMapMode {
  return value === "aggregated" || value === "forecast";
}
