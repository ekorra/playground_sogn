import { SENORGE_WMS_BASE_URL } from "@/config/snow-layers";
import { MemoryCache } from "@/lib/cache";
import { tileToWebMercatorBbox } from "@/lib/map-tiles";
import type { SnowLayerTheme } from "@/types/snow";

export const SENORGE_HISTORICAL_TILE_TTL_MS = 24 * 60 * 60 * 1000;
export const SENORGE_CURRENT_TILE_TTL_MS = 30 * 60 * 1000;
const MAX_CACHED_SENORGE_TILES = 800;

/**
 * Delt in-memory cache for proxyede NVE seNorge WMS-fliser med størrelsesbegrensning.
 */
export const seNorgeTileCache = new MemoryCache<Uint8Array>();
const insertionOrder: string[] = [];

/**
 * Bygger oppstrøms WMS 1.3.0 `GetMap`-URL for NVE seNorge (`sd` eller `sdfsw`).
 * Bruker Web Mercator-BBOX (`CRS=EPSG:3857`) og ISO-dato i `TIME`.
 */
export function buildSeNorgeWmsUrl(
  theme: SnowLayerTheme,
  date: string,
  z: number,
  x: number,
  y: number,
): string {
  const { minX, minY, maxX, maxY } = tileToWebMercatorBbox(z, x, y);
  const bbox = [minX, minY, maxX, maxY].map((v) => v.toFixed(2)).join(",");
  const params = new URLSearchParams({
    SERVICE: "WMS",
    VERSION: "1.3.0",
    REQUEST: "GetMap",
    LAYERS: theme,
    STYLES: "",
    CRS: "EPSG:3857",
    BBOX: bbox,
    WIDTH: "256",
    HEIGHT: "256",
    FORMAT: "image/png",
    TRANSPARENT: "TRUE",
    TIME: date,
  });
  return `${SENORGE_WMS_BASE_URL}?${params.toString()}`;
}

export function getCachedSeNorgeTile(
  key: string,
): { value: Uint8Array; stale: boolean; storedAt: number } | null {
  return seNorgeTileCache.get(key);
}

export function setCachedSeNorgeTile(
  key: string,
  data: Uint8Array,
  ttlMs: number,
): void {
  const existing = insertionOrder.indexOf(key);
  if (existing !== -1) {
    insertionOrder.splice(existing, 1);
  }
  insertionOrder.push(key);
  seNorgeTileCache.set(key, data, ttlMs);

  while (insertionOrder.length > MAX_CACHED_SENORGE_TILES) {
    const oldest = insertionOrder.shift();
    if (oldest) {
      seNorgeTileCache.delete(oldest);
    }
  }
}

export function clearSeNorgeTileCache(): void {
  seNorgeTileCache.clear();
  insertionOrder.length = 0;
}
