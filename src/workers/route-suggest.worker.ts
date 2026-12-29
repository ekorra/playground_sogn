import { TERRAIN_DEM_CONFIG } from "@/config/terrain";
import { loadTerrainTile } from "@/lib/map/terrain-tiles";
import { loadTilePixels } from "@/lib/map/tile-pixels";
import type { RoutePoint } from "@/lib/preferences/routes";
import { terrainTileUrl, type TilePosition } from "@/lib/routes/elevation";
import { suggestRoute, type SuggestLayer, type SuggestResult } from "@/lib/routes/suggest";

export interface SuggestRequest {
  readonly start: RoutePoint;
  readonly goal: RoutePoint;
  readonly room: number;
  readonly avoidTerrain: boolean;
}

export type SuggestMessage =
  | { readonly type: "progress"; readonly share: number }
  | { readonly type: "result"; readonly result: SuggestResult };

const send = (message: SuggestMessage) => self.postMessage(message);

const loadOnce = (layer: SuggestLayer, tile: TilePosition) =>
  layer === "elevation"
    ? loadTilePixels(terrainTileUrl(tile), TERRAIN_DEM_CONFIG.tileSize)
    : loadTerrainTile(layer, tile);

/** Alle fliser må med, så en som feiler får ett forsøk til. */
const loadTile = async (layer: SuggestLayer, tile: TilePosition) =>
  (await loadOnce(layer, tile)) ?? loadOnce(layer, tile);

self.onmessage = ({ data }: MessageEvent<SuggestRequest>) => {
  void suggestRoute(data.start, data.goal, data, loadTile, (share) =>
    send({ type: "progress", share }),
  )
    .catch((): SuggestResult => ({ ok: false, error: "missing-data" }))
    .then((result) => send({ type: "result", result }));
};
