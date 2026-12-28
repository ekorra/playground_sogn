import type maplibregl from "maplibre-gl";
import { RUNOUT_TILE_PROTOCOL } from "@/config/map-layers";
import { loadWithDirectFallback } from "@/lib/direct-fallback";
import {
  buildNveRunoutExportUrl,
  isValidTileCoord,
  parseTileSegment,
} from "@/lib/map-tiles";

/** Så lenge spørres NVE først etter at serveren har feilet, så hver flis slipper å vente. */
export const SERVER_RETRY_AFTER_MS = 5 * 60 * 1000;

let preferSourceUntil = 0;
let registered = false;

export function resetRunoutTileFallback(): void {
  preferSourceUntil = 0;
}

async function fetchPng(
  url: string,
  signal: AbortSignal,
  fetchImpl: typeof fetch,
): Promise<ArrayBuffer> {
  const response = await fetchImpl(url, { signal, referrerPolicy: "no-referrer" });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  // ArcGIS svarer 200 med JSON ved feil.
  if (!(response.headers.get("content-type") ?? "").startsWith("image/")) {
    throw new Error("Uventet Content-Type for utløpsflis");
  }
  return response.arrayBuffer();
}

/**
 * Henter én utløpsflis fra egen server, med NVE direkte som reserve.
 */
export async function loadRunoutTile(
  tileUrl: string,
  signal: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<ArrayBuffer> {
  const [z, x, y] = tileUrl
    .slice(`${RUNOUT_TILE_PROTOCOL}://`.length)
    .split("/")
    .map(parseTileSegment);
  if (!isValidTileCoord(z, x, y)) {
    throw new RangeError(`Ugyldig utløpsflis: ${tileUrl}`);
  }

  const fromServer = (s: AbortSignal) =>
    fetchPng(`/api/tiles/nve-runout/${z}/${x}/${y}.png`, s, fetchImpl);
  const fromSource = (s: AbortSignal) =>
    fetchPng(buildNveRunoutExportUrl(z, x, y), s, fetchImpl);

  if (Date.now() < preferSourceUntil) {
    try {
      return await fromSource(signal);
    } catch (error) {
      if (signal.aborted) throw error;
      preferSourceUntil = 0;
      return fromServer(signal);
    }
  }

  return loadWithDirectFallback({
    signal,
    fromServer,
    fromSource: async (s) => {
      const tile = await fromSource(s);
      preferSourceUntil = Date.now() + SERVER_RETRY_AFTER_MS;
      return tile;
    },
    isStale: () => false,
  });
}

/** Registrerer flisprotokollen i MapLibre. Må kalles før kartet bruker utløpslaget. */
export function registerRunoutTileProtocol(
  addProtocol: typeof maplibregl.addProtocol,
): void {
  if (registered) return;
  registered = true;
  addProtocol(RUNOUT_TILE_PROTOCOL, async (params, abortController) => ({
    data: await loadRunoutTile(params.url, abortController.signal),
  }));
}
