"use client";

import {
  type Dispatch,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type maplibregl from "maplibre-gl";
import { getFirstMarkerLayerId } from "@/lib/map/layer-order";
import { ROUTE_MAX_POINTS, type RoutePoint } from "@/lib/preferences/routes";
import type { RouteEditorAction } from "@/lib/routes/editor";
import { syncRouteHighlight } from "@/lib/routes/route-map-layer";
import type { SuggestError } from "@/lib/routes/suggest";
import type { SuggestMessage, SuggestRequest } from "@/workers/route-suggest.worker";

export interface RouteSuggestionState {
  readonly status: "idle" | "loading";
  /** Andel av terrengdataene som er hentet, 0–1. */
  readonly progress: number;
  readonly error: SuggestError | null;
  readonly cancel: () => void;
  readonly avoidTerrain: boolean;
  /** Gjelder neste forslag, og regner ut det siste på nytt når det ikke er endret. */
  readonly setAvoidTerrain: (avoidTerrain: boolean) => void;
}

/** Et forslag fra det siste punktet i `base` til `goal`. */
interface SuggestionJob {
  readonly base: readonly RoutePoint[];
  readonly goal: RoutePoint;
}

interface FinishedSuggestion extends SuggestionJob {
  readonly result: readonly RoutePoint[];
}

/** Ruta er nøyaktig slik den ble med forslaget. */
function isUnchanged({ base, result }: FinishedSuggestion, points: readonly RoutePoint[]) {
  const suggested = [...base, ...result];
  return (
    points.length === suggested.length && points.every((point, i) => point === suggested[i])
  );
}

interface UseRouteSuggestionParams {
  readonly mapRef: RefObject<maplibregl.Map | null>;
  readonly mapLoaded: boolean;
  readonly points: readonly RoutePoint[];
  readonly active: boolean;
  readonly dispatch: Dispatch<RouteEditorAction>;
}

/** Beregner et ruteforslag i en egen tråd og legger det til i ruta (Spec 24). */
export function useRouteSuggestion({
  mapRef,
  mapLoaded,
  points,
  active,
  dispatch,
}: UseRouteSuggestionParams) {
  const workerRef = useRef<Worker | null>(null);
  const lastRef = useRef<FinishedSuggestion | null>(null);
  const [job, setJob] = useState<SuggestionJob | null>(null);
  const [avoidTerrain, setAvoidTerrain] = useState(true);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<SuggestError | null>(null);

  const cancel = useCallback(() => {
    workerRef.current?.terminate();
    workerRef.current = null;
    setJob(null);
  }, []);

  const run = useCallback(
    (nextJob: SuggestionJob, avoid: boolean) => {
      const { base, goal } = nextJob;
      const start = base.at(-1);
      const room = ROUTE_MAX_POINTS - base.length;
      cancel();
      setError(null);
      if (!start || room < 1) return;
      const fail = (reason: SuggestError) => {
        cancel();
        setError(reason);
      };
      let worker: Worker;
      try {
        worker = new Worker(new URL("../workers/route-suggest.worker.ts", import.meta.url));
      } catch {
        fail("missing-data");
        return;
      }
      workerRef.current = worker;
      setJob(nextJob);
      setProgress(0);
      worker.onerror = () => fail("missing-data");
      worker.onmessage = ({ data }: MessageEvent<SuggestMessage>) => {
        if (workerRef.current !== worker) return;
        if (data.type === "progress") {
          setProgress(data.share);
        } else if (data.result.ok) {
          cancel();
          const { points: result } = data.result;
          lastRef.current = { base, goal, result };
          dispatch({ type: "append", points: result, keep: base.length });
        } else {
          fail(data.result.error);
        }
      };
      worker.postMessage({
        start,
        goal,
        room,
        avoidTerrain: avoid,
      } satisfies SuggestRequest);
    },
    [cancel, dispatch],
  );

  const requestSuggestion = useCallback(
    (base: readonly RoutePoint[], goal: RoutePoint) => run({ base, goal }, avoidTerrain),
    [run, avoidTerrain],
  );

  const handleAvoidTerrain = (next: boolean) => {
    setAvoidTerrain(next);
    const last = lastRef.current;
    const affected = job ?? (last && isUnchanged(last, points) ? last : null);
    if (affected) run({ base: affected.base, goal: affected.goal }, next);
  };

  // Et forslag gjelder ruta slik den var. Endres den, eller avsluttes modusen, stoppes det.
  useEffect(
    () => () => {
      cancel();
      setError(null);
    },
    [points, active, cancel],
  );

  const target = job?.goal ?? null;
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded || !target) return;
    syncRouteHighlight(map, target, getFirstMarkerLayerId(map));
    return () => syncRouteHighlight(map, null, getFirstMarkerLayerId(map));
  }, [mapRef, mapLoaded, target]);

  const suggestion: RouteSuggestionState = {
    status: job ? "loading" : "idle",
    progress,
    error,
    cancel,
    avoidTerrain,
    setAvoidTerrain: handleAvoidTerrain,
  };
  return { suggestion, requestSuggestion };
}
