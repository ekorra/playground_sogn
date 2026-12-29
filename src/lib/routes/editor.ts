import {
  ROUTE_MAX_POINTS,
  type RouteDraft,
  type RoutePoint,
  type SavedRoute,
} from "@/lib/preferences/routes";
import { simplifyToCount, simplifyToTolerance } from "@/lib/routes/simplify";

const MAX_HISTORY = 200;

export interface RouteEditorState {
  readonly active: boolean;
  readonly editingId: string | null;
  readonly name: string;
  readonly points: readonly RoutePoint[];
  readonly past: readonly (readonly RoutePoint[])[];
  readonly future: readonly (readonly RoutePoint[])[];
  readonly selectedIndex: number | null;
  /** Noe er endret siden start, eller utkastet er hentet fram igjen. */
  readonly dirty: boolean;
  readonly restored: boolean;
}

export type RouteEditorAction =
  | { readonly type: "start"; readonly route?: SavedRoute }
  | { readonly type: "restore"; readonly draft: RouteDraft }
  | { readonly type: "stop" }
  | { readonly type: "add"; readonly point: RoutePoint }
  /**
   * Et frihåndsstrøk eller ruteforslag. Legges sist i ruta som ett steg i historikken, eller
   * etter de `keep` første punktene når det erstatter resten.
   */
  | {
      readonly type: "append";
      readonly points: readonly RoutePoint[];
      readonly keep?: number;
    }
  | { readonly type: "insert"; readonly index: number; readonly point: RoutePoint }
  | { readonly type: "move"; readonly index: number; readonly point: RoutePoint }
  | { readonly type: "select"; readonly index: number | null }
  | { readonly type: "deleteSelected" }
  | { readonly type: "rename"; readonly name: string }
  | { readonly type: "undo" }
  | { readonly type: "redo" };

export const IDLE_ROUTE_EDITOR: RouteEditorState = {
  active: false,
  editingId: null,
  name: "",
  points: [],
  past: [],
  future: [],
  selectedIndex: null,
  dirty: false,
  restored: false,
};

function change(
  state: RouteEditorState,
  points: readonly RoutePoint[],
  selectedIndex: number | null,
): RouteEditorState {
  return {
    ...state,
    points,
    past: [...state.past, state.points].slice(-MAX_HISTORY),
    future: [],
    selectedIndex,
    dirty: true,
  };
}

export function insertAt(
  points: readonly RoutePoint[],
  index: number,
  point: RoutePoint,
): readonly RoutePoint[] {
  return [...points.slice(0, index), point, ...points.slice(index)];
}

export function replaceAt(
  points: readonly RoutePoint[],
  index: number,
  point: RoutePoint,
): readonly RoutePoint[] {
  return points.map((item, i) => (i === index ? point : item));
}

/** Ren reducer for tegning. Redigering skjer på en kopi, så den lagrede ruta er urørt. */
export function routeEditorReducer(
  state: RouteEditorState,
  action: RouteEditorAction,
): RouteEditorState {
  if (action.type === "start") {
    return {
      ...IDLE_ROUTE_EDITOR,
      active: true,
      editingId: action.route?.id ?? null,
      name: action.route?.name ?? "",
      points: action.route?.points ?? [],
    };
  }
  if (action.type === "restore") {
    return {
      ...IDLE_ROUTE_EDITOR,
      ...action.draft,
      active: true,
      dirty: true,
      restored: true,
    };
  }
  if (!state.active) return state;

  switch (action.type) {
    case "stop":
      return IDLE_ROUTE_EDITOR;
    case "add":
      if (state.points.length >= ROUTE_MAX_POINTS) return state;
      return change(state, [...state.points, action.point], null);
    case "append": {
      const kept = state.points.slice(0, action.keep);
      if (
        action.points.length === 0 ||
        kept.length + action.points.length > ROUTE_MAX_POINTS
      ) {
        return state;
      }
      return change(state, [...kept, ...action.points], null);
    }
    case "insert":
      if (state.points.length >= ROUTE_MAX_POINTS) return state;
      return change(
        state,
        insertAt(state.points, action.index, action.point),
        action.index,
      );
    case "move":
      if (!state.points[action.index]) return state;
      return change(
        state,
        replaceAt(state.points, action.index, action.point),
        state.selectedIndex,
      );
    case "select": {
      const index =
        action.index !== null && state.points[action.index] ? action.index : null;
      return index === state.selectedIndex ? state : { ...state, selectedIndex: index };
    }
    case "deleteSelected": {
      const { selectedIndex } = state;
      if (selectedIndex === null) return state;
      return change(
        state,
        state.points.filter((_, i) => i !== selectedIndex),
        null,
      );
    }
    case "rename":
      return { ...state, name: action.name, dirty: true };
    case "undo": {
      const previous = state.past.at(-1);
      if (!previous) return state;
      return {
        ...state,
        points: previous,
        past: state.past.slice(0, -1),
        future: [state.points, ...state.future],
        selectedIndex: null,
      };
    }
    case "redo": {
      const [next, ...rest] = state.future;
      if (!next) return state;
      return {
        ...state,
        points: next,
        past: [...state.past, state.points],
        future: rest,
        selectedIndex: null,
      };
    }
  }
}

export type RouteDrawMode = "points" | "freehand" | "suggest";

/** Så mye kan forenklingen høyst flytte et frihåndsstrøk i terrenget. */
const STROKE_MAX_DEVIATION_M = 10;

/**
 * Gjør et frihåndsstrøk om til rutepunkter. Avviket holdes under halvannen piksel og 10 m,
 * og strøket får aldri flere punkter enn det er plass til i ruta.
 */
export function simplifyStroke(
  stroke: readonly RoutePoint[],
  metersPerPixel: number,
  room: number,
): readonly RoutePoint[] {
  if (room < 1 || stroke.length === 0) return [];
  if (room === 1) return stroke.slice(-1);
  const tolerance = Math.min(STROKE_MAX_DEVIATION_M, metersPerPixel * 1.5);
  return simplifyToCount(simplifyToTolerance(stroke, tolerance), room);
}

export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

export type RouteHit =
  | { readonly kind: "vertex"; readonly index: number }
  /** `index` er plassen det nye punktet får i ruta. */
  | { readonly kind: "midpoint"; readonly index: number };

export interface RouteHitOptions {
  readonly radius: number;
  /** Midtpunkter på kortere linjestykker enn dette (px) vises og treffes ikke. */
  readonly minSegment: number;
}

export const MOUSE_HIT: RouteHitOptions = { radius: 12, minSegment: 56 };
/** 22 px radius gir 44 px berøringsflate. */
export const TOUCH_HIT: RouteHitOptions = { radius: 22, minSegment: 96 };

/** Finner nærmeste rutepunkt, eller midtpunkt når ingen rutepunkter er innenfor. */
export function hitTestRoute(
  screen: readonly ScreenPoint[],
  target: ScreenPoint,
  { radius, minSegment }: RouteHitOptions,
): RouteHit | null {
  const distance = (p: ScreenPoint) => Math.hypot(p.x - target.x, p.y - target.y);
  let best: RouteHit | null = null;
  let bestDistance = radius;
  screen.forEach((point, index) => {
    const d = distance(point);
    if (d <= bestDistance) {
      best = { kind: "vertex", index };
      bestDistance = d;
    }
  });
  if (best) return best;
  for (let i = 1; i < screen.length; i += 1) {
    const a = screen[i - 1];
    const b = screen[i];
    if (Math.hypot(b.x - a.x, b.y - a.y) < minSegment) continue;
    const d = distance({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    if (d <= bestDistance) {
      best = { kind: "midpoint", index: i };
      bestDistance = d;
    }
  }
  return best;
}
