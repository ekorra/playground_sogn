"use client";

import { useRouteAnalysis, type RouteAnalysisState } from "@/hooks/useRouteAnalysis";
import { loadTerrainTile } from "@/lib/map/terrain-tiles";
import type { RoutePoint } from "@/lib/preferences/routes";
import { checkTerrain, type TerrainCheck } from "@/lib/routes/terrain-check";

export type TerrainCheckState = RouteAnalysisState<TerrainCheck>;

const analyze = (points: readonly RoutePoint[]) => checkTerrain(points, loadTerrainTile);

/** Kontrollerer ruta mot NVEs kart i nettleseren (Spec 23, del 7). */
export function useTerrainCheck(points: readonly RoutePoint[] | null): TerrainCheckState {
  return useRouteAnalysis(points, analyze);
}
