import { OVERLAY_LAYERS } from "@/config/map-layers";
import { loadRunoutTile } from "@/lib/map/runout-protocol";
import { loadTilePixels } from "@/lib/map/tile-pixels";
import type { TilePosition } from "@/lib/routes/elevation";
import type { TerrainLayer } from "@/lib/routes/terrain-check";

const loadRunout = async (url: string, signal: AbortSignal) =>
  new Blob([await loadRunoutTile(url, signal)]);

/** Samme fliser som kartlagene viser, så varselet stemmer med det brukeren ser. */
export function loadTerrainTile(layer: TerrainLayer, { z, x, y }: TilePosition) {
  const { tiles, tileSize } = OVERLAY_LAYERS[layer === "steep" ? "steepness" : "runout"];
  const url = tiles[0]
    .replace("{z}", String(z))
    .replace("{x}", String(x))
    .replace("{y}", String(y));
  return loadTilePixels(url, tileSize, layer === "runout" ? loadRunout : undefined);
}
