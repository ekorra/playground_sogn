"use client";

import { useCallback, useEffect, useState } from "react";
import { TERRAIN_DEM_CONFIG } from "@/config/terrain";
import { loadTilePixels } from "@/lib/map/tile-pixels";
import type { RoutePoint } from "@/lib/preferences/routes";
import {
  buildElevationProfile,
  terrainTileUrl,
  type ElevationProfile,
  type TilePosition,
} from "@/lib/routes/elevation";

/** Venter til brukeren har satt punktene, så hvert klikk ikke starter nye oppslag. */
const DEBOUNCE_MS = 300;

export interface ElevationProfileState {
  readonly status: "idle" | "loading" | "ready" | "unavailable";
  readonly profile: ElevationProfile | null;
  readonly retry: () => void;
}

interface ProfileResult {
  readonly points: readonly RoutePoint[];
  readonly attempt: number;
  readonly profile: ElevationProfile | null;
}

const loadTile = (tile: TilePosition) =>
  loadTilePixels(terrainTileUrl(tile), TERRAIN_DEM_CONFIG.tileSize);

/** Høydeprofil for ruta. Regnes i nettleseren, så rutepunktene ikke sendes til serveren. */
export function useElevationProfile(
  points: readonly RoutePoint[] | null,
): ElevationProfileState {
  const [result, setResult] = useState<ProfileResult | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!points || points.length < 2) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      buildElevationProfile(points, loadTile)
        .catch(() => null)
        .then((profile) => {
          if (!cancelled) setResult({ points, attempt, profile });
        });
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [points, attempt]);

  const retry = useCallback(() => setAttempt((current) => current + 1), []);

  if (!points || points.length < 2) return { status: "idle", profile: null, retry };
  // Et resultat for andre punkter er utdatert og vises aldri.
  if (result?.points !== points || result.attempt !== attempt) {
    return { status: "loading", profile: null, retry };
  }
  return {
    status: result.profile ? "ready" : "unavailable",
    profile: result.profile,
    retry,
  };
}
