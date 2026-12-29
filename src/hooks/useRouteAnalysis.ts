"use client";

import { useCallback, useEffect, useState } from "react";
import type { RoutePoint } from "@/lib/preferences/routes";

/** Venter til brukeren har satt punktene, så hvert klikk ikke starter nye oppslag. */
const DEBOUNCE_MS = 300;

export interface RouteAnalysisState<T> {
  readonly status: "idle" | "loading" | "ready" | "unavailable";
  readonly result: T | null;
  readonly retry: () => void;
}

/**
 * Regner ut noe om ruta i nettleseren hver gang punktene endres. `analyze` må være stabil,
 * og `null` fra den betyr at resultatet ikke er tilgjengelig.
 */
export function useRouteAnalysis<T>(
  points: readonly RoutePoint[] | null,
  analyze: (points: readonly RoutePoint[]) => Promise<T | null>,
): RouteAnalysisState<T> {
  const [latest, setLatest] = useState<{
    readonly points: readonly RoutePoint[];
    readonly attempt: number;
    readonly result: T | null;
  } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!points || points.length < 2) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      analyze(points)
        .catch(() => null)
        .then((result) => {
          if (!cancelled) setLatest({ points, attempt, result });
        });
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [points, attempt, analyze]);

  const retry = useCallback(() => setAttempt((current) => current + 1), []);

  if (!points || points.length < 2) return { status: "idle", result: null, retry };
  // Et resultat for andre punkter er utdatert og vises aldri.
  if (latest?.points !== points || latest.attempt !== attempt) {
    return { status: "loading", result: null, retry };
  }
  return {
    status: latest.result ? "ready" : "unavailable",
    result: latest.result,
    retry,
  };
}
