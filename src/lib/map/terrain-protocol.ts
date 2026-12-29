import type maplibregl from "maplibre-gl";
import {
  TERRAIN_DEM_CONFIG,
  TERRAIN_HIGH_RES_CONFIG,
  TERRAIN_HIGH_RES_TILE_URL,
  TERRAIN_TILE_PROTOCOL,
} from "@/config/terrain";
import { isValidTileCoord, parseTileSegment } from "@/lib/map-tiles";

export const TERRAIN_TILE_TIMEOUT_MS = 8_000;
/** Så lenge brukes reserven direkte etter en feil, så hver flis slipper å vente. */
export const TERRAIN_RETRY_AFTER_MS = 5 * 60 * 1000;

export interface TileCoord {
  readonly z: number;
  readonly x: number;
  readonly y: number;
}

/** Én AWS-flis og hvor i den sammensatte flisen den skal tegnes. */
export interface FallbackPart {
  readonly url: string;
  readonly dx: number;
  readonly dy: number;
  readonly size: number;
}

/** Setter reserveflisene sammen til én flis i samme størrelse som Mapterhorns. */
export type ComposeTile = (
  parts: readonly { readonly part: FallbackPart; readonly blob: Blob }[],
) => Promise<ImageBitmap>;

let preferFallbackUntil = 0;
let registered = false;
let fallbackUsed = false;

export function resetTerrainTileFallback(): void {
  preferFallbackUntil = 0;
  fallbackUsed = false;
}

/** Reserven skal krediteres når den faktisk er brukt. */
export function hasUsedTerrainFallback(): boolean {
  return fallbackUsed;
}

function buildTileUrl(template: string, { z, x, y }: TileCoord): string {
  return template
    .replace("{z}", String(z))
    .replace("{x}", String(x))
    .replace("{y}", String(y));
}

/**
 * AWS har 256 px per flis, så fire fliser fra neste zoomnivå gir én på 512 px. På
 * høyeste nivå finnes ikke neste zoom i konfigurasjonen, og da forstørres én flis.
 */
export function getFallbackParts({ z, x, y }: TileCoord): readonly FallbackPart[] {
  const template = TERRAIN_DEM_CONFIG.tiles[0];
  const { tileSize } = TERRAIN_HIGH_RES_CONFIG;
  if (z >= TERRAIN_HIGH_RES_CONFIG.maxzoom) {
    return [{ url: buildTileUrl(template, { z, x, y }), dx: 0, dy: 0, size: tileSize }];
  }
  const half = tileSize / 2;
  return [0, 1].flatMap((row) =>
    [0, 1].map((col) => ({
      url: buildTileUrl(template, { z: z + 1, x: 2 * x + col, y: 2 * y + row }),
      dx: col * half,
      dy: row * half,
      size: half,
    })),
  );
}

async function composeOnCanvas(
  parts: Parameters<ComposeTile>[0],
): Promise<ImageBitmap> {
  const canvas = document.createElement("canvas");
  canvas.width = TERRAIN_HIGH_RES_CONFIG.tileSize;
  canvas.height = TERRAIN_HIGH_RES_CONFIG.tileSize;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Mangler 2D-kontekst for terrengflis");
  // Høyden er kodet i fargene. Utjevning mellom piksler ville gitt falske høyder.
  context.imageSmoothingEnabled = false;
  for (const { part, blob } of parts) {
    const image = await createImageBitmap(blob, { colorSpaceConversion: "none" });
    context.drawImage(image, part.dx, part.dy, part.size, part.size);
    image.close();
  }
  return createImageBitmap(canvas);
}

async function fetchTile(
  url: string,
  signal: AbortSignal,
  fetchImpl: typeof fetch,
): Promise<Response> {
  return fetchImpl(url, { signal, referrerPolicy: "no-referrer" });
}

async function loadFallback(
  tile: TileCoord,
  signal: AbortSignal,
  fetchImpl: typeof fetch,
  compose: ComposeTile,
): Promise<ImageBitmap> {
  const parts = await Promise.all(
    getFallbackParts(tile).map(async (part) => {
      const response = await fetchTile(part.url, signal, fetchImpl);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return { part, blob: await response.blob() };
    }),
  );
  const composed = await compose(parts);
  fallbackUsed = true;
  return composed;
}

/** `null` betyr at flisen ikke finnes (404), for eksempel over åpent hav. */
async function loadHighRes(
  tile: TileCoord,
  signal: AbortSignal,
  fetchImpl: typeof fetch,
): Promise<ArrayBuffer | null> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(abort, TERRAIN_TILE_TIMEOUT_MS);
  try {
    const response = await fetchTile(
      buildTileUrl(TERRAIN_HIGH_RES_TILE_URL, tile),
      controller.signal,
      fetchImpl,
    );
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.arrayBuffer();
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", abort);
  }
}

/** Henter én terrengflis fra Mapterhorn, med dagens AWS-terreng som reserve (Spec 27). */
export async function loadTerrainTile(
  tileUrl: string,
  signal: AbortSignal,
  fetchImpl: typeof fetch = fetch,
  compose: ComposeTile = composeOnCanvas,
): Promise<ArrayBuffer | ImageBitmap> {
  const [z, x, y] = tileUrl
    .slice(`${TERRAIN_TILE_PROTOCOL}://`.length)
    .split("/")
    .map(parseTileSegment);
  if (!isValidTileCoord(z, x, y, 0, TERRAIN_HIGH_RES_CONFIG.maxzoom)) {
    throw new RangeError(`Ugyldig terrengflis: ${tileUrl}`);
  }
  const tile: TileCoord = { z, x, y };

  if (Date.now() >= preferFallbackUntil) {
    try {
      const data = await loadHighRes(tile, signal, fetchImpl);
      if (data) return data;
    } catch (error) {
      if (signal.aborted) throw error;
      preferFallbackUntil = Date.now() + TERRAIN_RETRY_AFTER_MS;
    }
  }
  return loadFallback(tile, signal, fetchImpl, compose);
}

/** Registrerer flisprotokollen i MapLibre. Må kalles før kartet bruker terrenget. */
export function registerTerrainTileProtocol(
  addProtocol: typeof maplibregl.addProtocol,
): void {
  if (registered) return;
  registered = true;
  addProtocol(TERRAIN_TILE_PROTOCOL, async (params, abortController) => ({
    data: await loadTerrainTile(params.url, abortController.signal),
  }));
}
