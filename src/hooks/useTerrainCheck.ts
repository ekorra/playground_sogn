"use client";

import { OVERLAY_LAYERS } from "@/config/map-layers";
import { useRouteAnalysis, type RouteAnalysisState } from "@/hooks/useRouteAnalysis";
import { loadRunoutTile } from "@/lib/map/runout-protocol";
import { loadTilePixels } from "@/lib/map/tile-pixels";
import type { RoutePoint } from "@/lib/preferences/routes";
import type { TilePosition } from "@/lib/routes/elevation";
import {
  checkTerrain,
  type TerrainCheck,
  type TerrainLayer,
} from "@/lib/routes/terrain-check";

export type TerrainCheckState = RouteAnalysisState<TerrainCheck>;

const loadRunout = async (url: string, signal: AbortSignal) =>
  new Blob([await loadRunoutTile(url, signal)]);

/** Samme fliser som kartlagene viser, så varselet stemmer med det brukeren ser. */
function loadTile(layer: TerrainLayer, { z, x, y }: TilePosition) {
  const { tiles, tileSize } = OVERLAY_LAYERS[layer === "steep" ? "steepness" : "runout"];
  const url = tiles[0]
    .replace("{z}", String(z))
    .replace("{x}", String(x))
    .replace("{y}", String(y));
  return loadTilePixels(url, tileSize, layer === "runout" ? loadRunout : undefined);
}

const analyze = (points: readonly RoutePoint[]) => checkTerrain(points, loadTile);

/** Kontrollerer ruta mot NVEs kart i nettleseren (Spec 23, del 7). */
export function useTerrainCheck(points: readonly RoutePoint[] | null): TerrainCheckState {
  return useRouteAnalysis(points, analyze);
}
