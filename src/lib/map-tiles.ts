import {
  NVE_RUNOUT_EXPORT_BASE_URL,
  NVE_RUNOUT_LAYER_IDS,
  OVERLAY_MAX_ZOOM,
  OVERLAY_MIN_ZOOM,
} from "@/config/map-layers";

/** Halv omkrets av jorda i Web Mercator (EPSG:3857) i meter. */
export const WEB_MERCATOR_HALF_WORLD_M = 20037508.342789244;

export interface WebMercatorBbox {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

/**
 * Validerer at fliskoordinater (z/x/y) er gyldige heltall innenfor støttet zoomnivå.
 */
export function isValidTileCoord(
  z: number,
  x: number,
  y: number,
  minZoom: number = OVERLAY_MIN_ZOOM,
  maxZoom: number = OVERLAY_MAX_ZOOM,
): boolean {
  if (!Number.isInteger(z) || !Number.isInteger(x) || !Number.isInteger(y)) {
    return false;
  }
  if (z < minZoom || z > maxZoom) {
    return false;
  }
  const tileCount = 2 ** z;
  return x >= 0 && x < tileCount && y >= 0 && y < tileCount;
}

/**
 * Konverterer en XYZ-flis (EPSG:3857) til Web Mercator bounding box i meter.
 */
export function tileToWebMercatorBbox(z: number, x: number, y: number): WebMercatorBbox {
  if (!isValidTileCoord(z, x, y, 0, 22)) {
    throw new RangeError(`Ugyldig fliskoordinat: z=${z}, x=${x}, y=${y}`);
  }
  const tileCount = 2 ** z;
  const worldSpan = WEB_MERCATOR_HALF_WORLD_M * 2;
  const tileSizeM = worldSpan / tileCount;

  const minX = -WEB_MERCATOR_HALF_WORLD_M + x * tileSizeM;
  const maxX = minX + tileSizeM;
  const maxY = WEB_MERCATOR_HALF_WORLD_M - y * tileSizeM;
  const minY = maxY - tileSizeM;

  return { minX, minY, maxX, maxY };
}

/**
 * Bygger oppstrøms ArcGIS export-URL for NVE KAST utløpssoner (kun lag 2,3,4).
 */
export function buildNveRunoutExportUrl(z: number, x: number, y: number): string {
  const { minX, minY, maxX, maxY } = tileToWebMercatorBbox(z, x, y);
  const bbox = [minX, minY, maxX, maxY].map((v) => v.toFixed(2)).join(",");
  const params = new URLSearchParams({
    bbox,
    bboxSR: "3857",
    imageSR: "3857",
    size: "256,256",
    format: "png32",
    transparent: "true",
    layers: `show:${NVE_RUNOUT_LAYER_IDS}`,
    f: "image",
  });
  return `${NVE_RUNOUT_EXPORT_BASE_URL}?${params.toString()}`;
}

/**
 * Parser flis-segment fra URL, inkl. valgfri ".png"-endelse på y-parameteren.
 */
export function parseTileSegment(raw: string): number {
  const normalized = raw.endsWith(".png") ? raw.slice(0, -4) : raw;
  if (!/^\d+$/.test(normalized)) {
    return Number.NaN;
  }
  return Number.parseInt(normalized, 10);
}
