"use client";

import { TERRAIN_DEM_CONFIG } from "@/config/terrain";
import { useRouteAnalysis, type RouteAnalysisState } from "@/hooks/useRouteAnalysis";
import { loadTilePixels } from "@/lib/map/tile-pixels";
import type { RoutePoint } from "@/lib/preferences/routes";
import {
  buildElevationProfile,
  terrainTileUrl,
  type ElevationProfile,
} from "@/lib/routes/elevation";

export type ElevationProfileState = RouteAnalysisState<ElevationProfile>;

const analyze = (points: readonly RoutePoint[]) =>
  buildElevationProfile(points, (tile) =>
    loadTilePixels(terrainTileUrl(tile), TERRAIN_DEM_CONFIG.tileSize),
  );

/** Høydeprofil for ruta. Regnes i nettleseren, så rutepunktene ikke sendes til serveren. */
export function useElevationProfile(
  points: readonly RoutePoint[] | null,
): ElevationProfileState {
  return useRouteAnalysis(points, analyze);
}
