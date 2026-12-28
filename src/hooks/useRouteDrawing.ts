"use client";

import { type RefObject, useCallback, useEffect, useReducer, useRef } from "react";
import type maplibregl from "maplibre-gl";
import { useIsCoarsePointer } from "@/hooks/useMediaQuery";
import { isEditableEventTarget } from "@/lib/map/keyboard-3d";
import { getFirstMarkerLayerId } from "@/lib/map/layer-order";
import {
  loadRouteDraft,
  saveRouteDraft,
  toRoutePoint,
  type RoutePoint,
  type SavedRoute,
} from "@/lib/preferences/routes";
import {
  IDLE_ROUTE_EDITOR,
  MOUSE_HIT,
  TOUCH_HIT,
  hitTestRoute,
  insertAt,
  replaceAt,
  routeEditorReducer,
  type RouteHit,
  type RouteHitOptions,
} from "@/lib/routes/editor";
import { syncRouteMapLayer } from "@/lib/routes/route-map-layer";

const MOUSE_DRAG_THRESHOLD_PX = 3;
const TOUCH_DRAG_THRESHOLD_PX = 8;
/** Nettlesere kan sende et klikk rett etter at et punkt er sluppet. */
const CLICK_AFTER_DRAG_MS = 350;

interface UseRouteDrawingParams {
  /** Utkastet hentes fram første gang denne er sann. */
  readonly canRestoreDraft: boolean;
  readonly mapRef: RefObject<maplibregl.Map | null>;
  readonly mapLoaded: boolean;
  /** Rute som vises når det ikke tegnes. */
  readonly shownPoints: readonly RoutePoint[] | null;
  readonly onDraftRestored: () => void;
}

type PointerMapEvent = maplibregl.MapMouseEvent | maplibregl.MapTouchEvent;

interface DragState {
  readonly hit: RouteHit;
  readonly startX: number;
  readonly startY: number;
  readonly threshold: number;
  point: RoutePoint | null;
}

function projectPoints(map: maplibregl.Map, points: readonly RoutePoint[]) {
  return points.map((point) => map.project([point.lng, point.lat]));
}

function applyDrag(points: readonly RoutePoint[], drag: DragState): readonly RoutePoint[] {
  if (!drag.point) return points;
  return drag.hit.kind === "vertex"
    ? replaceAt(points, drag.hit.index, drag.point)
    : insertAt(points, drag.hit.index, drag.point);
}

function setCursor(map: maplibregl.Map, cursor: string): void {
  map.getCanvas().style.cursor = cursor;
}

function persistDraft(draft: Parameters<typeof saveRouteDraft>[1]): void {
  try {
    saveRouteDraft(window.localStorage, draft);
  } catch {
    // Uten tilgang til lageret finnes utkastet bare så lenge siden er åpen.
  }
}

/** Tegnemodus for ruter: klikk, dra, tastatur, utkast og kartlag (Spec 23, del 3). */
export function useRouteDrawing({
  canRestoreDraft,
  mapRef,
  mapLoaded,
  shownPoints,
  onDraftRestored,
}: UseRouteDrawingParams) {
  const [editor, dispatch] = useReducer(routeEditorReducer, IDLE_ROUTE_EDITOR);
  const isCoarsePointer = useIsCoarsePointer();
  const editorRef = useRef(editor);
  const dragRef = useRef<DragState | null>(null);
  const ignoreClickUntilRef = useRef(0);
  const restoreCheckedRef = useRef(false);
  const { active } = editor;
  const hitOptions: RouteHitOptions = isCoarsePointer ? TOUCH_HIT : MOUSE_HIT;

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  useEffect(() => {
    if (!canRestoreDraft || restoreCheckedRef.current) return;
    restoreCheckedRef.current = true;
    let draft: ReturnType<typeof loadRouteDraft> = null;
    try {
      draft = loadRouteDraft(window.localStorage);
    } catch {
      // Ingen tilgang til lageret betyr ikke noe utkast.
    }
    if (!draft) return;
    dispatch({ type: "restore", draft });
    onDraftRestored();
  }, [canRestoreDraft, onDraftRestored]);

  // Utkastet lagres etter hver endring. `stop` fjerner det (se `stopDrawing`).
  useEffect(() => {
    if (!editor.active || !editor.dirty) return;
    persistDraft({ editingId: editor.editingId, name: editor.name, points: editor.points });
  }, [editor.active, editor.dirty, editor.editingId, editor.name, editor.points]);

  const drawOnMap = useCallback(
    (points: readonly RoutePoint[], selectedIndex: number | null) => {
      const map = mapRef.current;
      if (!map || !mapLoaded) return;
      const data = active
        ? {
            points,
            editing: true,
            selectedIndex,
            screen: projectPoints(map, points),
            minSegment: hitOptions.minSegment,
          }
        : shownPoints
          ? { points: shownPoints, editing: false, selectedIndex: null }
          : null;
      syncRouteMapLayer(map, data, getFirstMarkerLayerId(map));
    },
    [mapRef, mapLoaded, active, shownPoints, hitOptions],
  );

  useEffect(() => {
    drawOnMap(editor.points, editor.selectedIndex);
  }, [drawOnMap, editor.points, editor.selectedIndex]);

  const handleRouteClick = useCallback(
    (event: maplibregl.MapMouseEvent) => {
      const map = mapRef.current;
      const current = editorRef.current;
      if (!map || !current.active || performance.now() < ignoreClickUntilRef.current) return;
      const hit = hitTestRoute(projectPoints(map, current.points), event.point, hitOptions);
      if (hit?.kind === "vertex") {
        dispatch({
          type: "select",
          index: hit.index === current.selectedIndex ? null : hit.index,
        });
        return;
      }
      if (hit?.kind === "midpoint") {
        const a = current.points[hit.index - 1];
        const b = current.points[hit.index];
        const middle = toRoutePoint((a.lat + b.lat) / 2, (a.lng + b.lng) / 2);
        if (middle) dispatch({ type: "insert", index: hit.index, point: middle });
        return;
      }
      const point = toRoutePoint(event.lngLat.lat, event.lngLat.lng);
      if (point) dispatch({ type: "add", point });
    },
    [mapRef, hitOptions],
  );

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded || !active) return;

    const redraw = () => {
      const { points, selectedIndex } = editorRef.current;
      const drag = dragRef.current;
      drawOnMap(drag ? applyDrag(points, drag) : points, selectedIndex);
    };
    const hitAt = (event: PointerMapEvent) =>
      hitTestRoute(projectPoints(map, editorRef.current.points), event.point, hitOptions);

    const beginDrag = (event: PointerMapEvent, threshold: number) => {
      const hit = hitAt(event);
      if (!hit) return;
      // Hindrer at kartet panorerer. Klikk på punktet virker fortsatt.
      event.preventDefault();
      dragRef.current = {
        hit,
        startX: event.point.x,
        startY: event.point.y,
        threshold,
        point: null,
      };
    };
    const cancelDrag = () => {
      if (!dragRef.current) return;
      dragRef.current = null;
      redraw();
    };
    const updateDrag = (event: PointerMapEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const moved = Math.hypot(event.point.x - drag.startX, event.point.y - drag.startY);
      if (!drag.point && moved < drag.threshold) return;
      const point = toRoutePoint(event.lngLat.lat, event.lngLat.lng);
      if (!point) return;
      drag.point = point;
      setCursor(map, "grabbing");
      redraw();
    };
    const endDrag = () => {
      const drag = dragRef.current;
      if (!drag) return;
      dragRef.current = null;
      setCursor(map, "crosshair");
      if (!drag.point) return;
      ignoreClickUntilRef.current = performance.now() + CLICK_AFTER_DRAG_MS;
      const { index, kind } = drag.hit;
      dispatch({ type: kind === "vertex" ? "move" : "insert", index, point: drag.point });
      // Ved punktgrensen gir `insert` ingen endring, så kartet tegnes på nytt uansett.
      redraw();
    };

    const handleMouseDown = (event: maplibregl.MapMouseEvent) => {
      if (event.originalEvent.button === 0) beginDrag(event, MOUSE_DRAG_THRESHOLD_PX);
    };
    const handleMouseMove = (event: maplibregl.MapMouseEvent) => {
      if (dragRef.current) {
        updateDrag(event);
      } else {
        setCursor(map, hitAt(event) ? "grab" : "crosshair");
      }
    };
    const handleTouchStart = (event: maplibregl.MapTouchEvent) => {
      if (event.points.length > 1) {
        cancelDrag();
      } else {
        beginDrag(event, TOUCH_DRAG_THRESHOLD_PX);
      }
    };

    map.doubleClickZoom.disable();
    setCursor(map, "crosshair");
    map.on("mousedown", handleMouseDown);
    map.on("mousemove", handleMouseMove);
    map.on("touchstart", handleTouchStart);
    map.on("touchmove", updateDrag);
    map.on("touchend", endDrag);
    map.on("touchcancel", cancelDrag);
    map.on("moveend", redraw);
    window.addEventListener("mouseup", endDrag);
    window.addEventListener("blur", cancelDrag);

    return () => {
      dragRef.current = null;
      map.doubleClickZoom.enable();
      setCursor(map, "");
      map.off("mousedown", handleMouseDown);
      map.off("mousemove", handleMouseMove);
      map.off("touchstart", handleTouchStart);
      map.off("touchmove", updateDrag);
      map.off("touchend", endDrag);
      map.off("touchcancel", cancelDrag);
      map.off("moveend", redraw);
      window.removeEventListener("mouseup", endDrag);
      window.removeEventListener("blur", cancelDrag);
    };
  }, [mapRef, mapLoaded, active, drawOnMap, hitOptions]);

  useEffect(() => {
    if (!active) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || isEditableEventTarget(event.target)) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const key = event.key.toLowerCase();
      if (event.ctrlKey || event.metaKey) {
        if (key !== "z" && key !== "y") return;
        event.preventDefault();
        dispatch({ type: key === "y" || event.shiftKey ? "redo" : "undo" });
        return;
      }
      if (editorRef.current.selectedIndex === null) return;
      if (key === "delete" || key === "backspace") {
        event.preventDefault();
        dispatch({ type: "deleteSelected" });
      } else if (key === "escape") {
        // Fanges før arket og andre lag, så ett trykk bare opphever valget.
        event.stopImmediatePropagation();
        dispatch({ type: "select", index: null });
      }
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [active]);

  const startDrawing = useCallback(
    (route?: SavedRoute) => dispatch({ type: "start", route }),
    [],
  );
  const stopDrawing = useCallback(() => {
    persistDraft(null);
    dispatch({ type: "stop" });
  }, []);

  return { editor, dispatch, handleRouteClick, startDrawing, stopDrawing };
}
