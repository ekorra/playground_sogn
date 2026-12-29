"use client";

import {
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import type maplibregl from "maplibre-gl";
import { useIsCoarsePointer } from "@/hooks/useMediaQuery";
import { useRouteSuggestion } from "@/hooks/useRouteSuggestion";
import { isEditableEventTarget, isInteractiveControlTarget } from "@/lib/map/keyboard-3d";
import { getFirstMarkerLayerId } from "@/lib/map/layer-order";
import {
  ROUTE_MAX_POINTS,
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
  simplifyStroke,
  type RouteDrawMode,
  type RouteHit,
  type RouteHitOptions,
} from "@/lib/routes/editor";
import { syncRouteMapLayer } from "@/lib/routes/route-map-layer";

const MOUSE_DRAG_THRESHOLD_PX = 3;
const TOUCH_DRAG_THRESHOLD_PX = 8;
/** Nettlesere kan sende et klikk rett etter at et punkt er sluppet. */
const CLICK_AFTER_DRAG_MS = 350;
/** Tettere punkter enn dette på skjermen gir ikke et bedre strøk. */
const STROKE_MIN_STEP_PX = 2;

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
  readonly kind: "drag";
  readonly hit: RouteHit;
  readonly startX: number;
  readonly startY: number;
  readonly threshold: number;
  point: RoutePoint | null;
}

interface StrokeState {
  readonly kind: "stroke";
  readonly threshold: number;
  readonly points: RoutePoint[];
  lastX: number;
  lastY: number;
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

function metersPerPixel(map: maplibregl.Map): number {
  const { lat } = map.getCenter();
  return (40_075_017 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** map.getZoom());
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
  const dragRef = useRef<DragState | StrokeState | null>(null);
  const ignoreClickUntilRef = useRef(0);
  const [mode, setMode] = useState<RouteDrawMode>("points");
  /** `Space` flytter kartet i stedet for å tegne på frihånd. */
  const spaceDownRef = useRef(false);
  const overMapRef = useRef(false);
  const restoreCheckedRef = useRef(false);
  const { active } = editor;
  const freehand = mode === "freehand";
  const { suggestion, requestSuggestion } = useRouteSuggestion({
    mapRef,
    mapLoaded,
    points: editor.points,
    active: active && mode === "suggest",
    dispatch,
  });
  const hitOptions = useMemo<RouteHitOptions>(() => {
    const base = isCoarsePointer ? TOUCH_HIT : MOUSE_HIT;
    // På frihånd tegner et drag alltid, så midtpunktene kan ikke dras og vises ikke.
    return freehand ? { ...base, minSegment: Infinity } : base;
  }, [isCoarsePointer, freehand]);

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
    (
      points: readonly RoutePoint[],
      selectedIndex: number | null,
      stroke?: readonly RoutePoint[],
    ) => {
      const map = mapRef.current;
      if (!map || !mapLoaded) return;
      const data = active
        ? {
            points,
            editing: true,
            selectedIndex,
            screen: projectPoints(map, points),
            minSegment: hitOptions.minSegment,
            stroke,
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
      if (!map || !current.active || performance.now() < ignoreClickUntilRef.current)
        return;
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
      if (!point) return;
      if (mode === "suggest" && current.points.length > 0) {
        requestSuggestion(current.points, point);
      } else {
        dispatch({ type: "add", point });
      }
    },
    [mapRef, hitOptions, mode, requestSuggestion],
  );

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded || !active) return;

    let strokeMoved = false;
    const redraw = () => {
      const { points, selectedIndex } = editorRef.current;
      const drag = dragRef.current;
      if (drag?.kind === "stroke") {
        drawOnMap(points, selectedIndex, drag.points);
      } else {
        drawOnMap(drag ? applyDrag(points, drag) : points, selectedIndex);
      }
    };
    const hitAt = (event: PointerMapEvent) =>
      hitTestRoute(projectPoints(map, editorRef.current.points), event.point, hitOptions);

    const beginStroke = (event: PointerMapEvent, threshold: number) => {
      if (spaceDownRef.current) return;
      event.preventDefault();
      const { points } = editorRef.current;
      const start = toRoutePoint(event.lngLat.lat, event.lngLat.lng);
      const end = points.at(-1);
      const fromEnd = end ? map.project([end.lng, end.lat]) : null;
      // Et strøk som starter på siste punkt, fortsetter derfra uten et lite hakk.
      const continues = fromEnd !== null && fromEnd.dist(event.point) <= hitOptions.radius;
      dragRef.current = {
        kind: "stroke",
        threshold,
        points: start && !continues ? [start] : [],
        lastX: event.point.x,
        lastY: event.point.y,
      };
    };
    const extendStroke = (
      event: PointerMapEvent,
      stroke: StrokeState,
      started: boolean,
    ) => {
      const { x, y } = event.point;
      const moved = Math.hypot(x - stroke.lastX, y - stroke.lastY);
      if (moved < (started ? STROKE_MIN_STEP_PX : stroke.threshold)) return;
      const point = toRoutePoint(event.lngLat.lat, event.lngLat.lng);
      if (!point) return;
      strokeMoved = true;
      stroke.points.push(point);
      stroke.lastX = x;
      stroke.lastY = y;
      redraw();
    };
    const endStroke = (stroke: StrokeState) => {
      if (!strokeMoved) return;
      strokeMoved = false;
      ignoreClickUntilRef.current = performance.now() + CLICK_AFTER_DRAG_MS;
      const room = ROUTE_MAX_POINTS - editorRef.current.points.length;
      dispatch({
        type: "append",
        points: simplifyStroke(stroke.points, metersPerPixel(map), room),
      });
      redraw();
    };

    const beginDrag = (event: PointerMapEvent, threshold: number) => {
      const hit = hitAt(event);
      // På frihånd tegner et drag, unntatt når det tar tak i punktet som er valgt.
      const { selectedIndex } = editorRef.current;
      if (freehand && !(hit?.kind === "vertex" && hit.index === selectedIndex)) {
        beginStroke(event, threshold);
        return;
      }
      if (!hit) return;
      // Hindrer at kartet panorerer. Klikk på punktet virker fortsatt.
      event.preventDefault();
      dragRef.current = {
        kind: "drag",
        hit,
        startX: event.point.x,
        startY: event.point.y,
        threshold,
        point: null,
      };
    };
    const cancelDrag = () => {
      if (!dragRef.current) return;
      strokeMoved = false;
      dragRef.current = null;
      redraw();
    };
    const updateDrag = (event: PointerMapEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      if (drag.kind === "stroke") {
        extendStroke(event, drag, strokeMoved);
        return;
      }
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
      if (drag.kind === "stroke") {
        endStroke(drag);
        return;
      }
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
      } else if (spaceDownRef.current) {
        setCursor(map, event.originalEvent.buttons === 1 ? "grabbing" : "grab");
      } else {
        setCursor(map, !freehand && hitAt(event) ? "grab" : "crosshair");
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
    // To fingre rett opp eller ned vipper ellers kartet. På frihånd er to fingre eneste
    // måte å flytte kartet på mobil, så da må de flytte i alle retninger.
    if (freehand) map.touchPitch.disable();
    setCursor(map, "crosshair");
    const handleMouseOver = () => {
      overMapRef.current = true;
    };
    const handleMouseOut = () => {
      overMapRef.current = false;
    };
    map.on("mouseover", handleMouseOver);
    map.on("mouseout", handleMouseOut);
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
      map.touchPitch.enable();
      setCursor(map, "");
      map.off("mouseover", handleMouseOver);
      map.off("mouseout", handleMouseOut);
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
  }, [mapRef, mapLoaded, active, drawOnMap, hitOptions, freehand]);

  // `Space` + dra flytter kartet på frihånd. Ellers i tegnemodus gjør `Space` ingenting i
  // kartet, siden den vanligvis bytter til «Roter & vipp» i 3D.
  useEffect(() => {
    if (!active) return;
    const setSpaceDown = (down: boolean) => {
      if (spaceDownRef.current === down) return;
      spaceDownRef.current = down;
      const map = mapRef.current;
      if (map) setCursor(map, down ? "grab" : "crosshair");
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== " " || isEditableEventTarget(event.target)) return;
      const panning = freehand && (overMapRef.current || spaceDownRef.current);
      // En knapp med fokus skal fortsatt kunne trykkes når musa ikke er over kartet.
      if (!panning && isInteractiveControlTarget(event.target)) return;
      event.preventDefault();
      if (panning && dragRef.current === null) setSpaceDown(true);
    };
    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key !== " " || !spaceDownRef.current) return;
      event.preventDefault();
      setSpaceDown(false);
    };
    const handleBlur = () => setSpaceDown(false);
    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("keyup", handleKeyUp, true);
    window.addEventListener("blur", handleBlur);
    return () => {
      spaceDownRef.current = false;
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("keyup", handleKeyUp, true);
      window.removeEventListener("blur", handleBlur);
    };
  }, [active, freehand, mapRef]);

  useEffect(() => {
    if (!active) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey) return;
      // En avkryssingsboks har ingen egen angrefunksjon, så «Angre» gjelder ruta også der.
      const onCheckbox =
        event.target instanceof HTMLInputElement && event.target.type === "checkbox";
      if (!onCheckbox && isEditableEventTarget(event.target)) return;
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
    (route?: SavedRoute, initialMode: RouteDrawMode = "points") => {
      setMode(initialMode);
      dispatch({ type: "start", route });
    },
    [],
  );
  const stopDrawing = useCallback(() => {
    persistDraft(null);
    dispatch({ type: "stop" });
  }, []);

  return {
    editor,
    dispatch,
    mode,
    setMode,
    suggestion,
    handleRouteClick,
    startDrawing,
    stopDrawing,
  };
}
