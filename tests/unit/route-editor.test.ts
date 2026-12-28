import { describe, expect, it } from "vitest";
import { ROUTE_MAX_POINTS, type RoutePoint, type SavedRoute } from "@/lib/preferences/routes";
import {
  IDLE_ROUTE_EDITOR,
  MOUSE_HIT,
  TOUCH_HIT,
  hitTestRoute,
  routeEditorReducer,
  type RouteEditorAction,
  type RouteEditorState,
} from "@/lib/routes/editor";
import { buildRouteGeoJson } from "@/lib/routes/route-map-layer";

const p = (n: number): RoutePoint => ({ lat: 61 + n / 100, lng: 7 });
const run = (state: RouteEditorState, ...actions: RouteEditorAction[]) =>
  actions.reduce(routeEditorReducer, state);
const drawn = (count: number) =>
  run(
    IDLE_ROUTE_EDITOR,
    { type: "start" },
    ...Array.from({ length: count }, (_, i) => ({ type: "add" as const, point: p(i) })),
  );

describe("rutetegning (Spec 23)", () => {
  it("ignorerer endringer når det ikke tegnes", () => {
    expect(run(IDLE_ROUTE_EDITOR, { type: "add", point: p(1) })).toBe(IDLE_ROUTE_EDITOR);
  });

  it("legger til, setter inn, flytter og sletter punkter", () => {
    const state = drawn(2);
    expect(state.points).toEqual([p(0), p(1)]);
    const inserted = run(state, { type: "insert", index: 1, point: p(5) });
    expect(inserted.points).toEqual([p(0), p(5), p(1)]);
    expect(inserted.selectedIndex).toBe(1);
    const moved = run(inserted, { type: "move", index: 1, point: p(6) });
    expect(moved.points).toEqual([p(0), p(6), p(1)]);
    const deleted = run(moved, { type: "deleteSelected" });
    expect(deleted.points).toEqual([p(0), p(1)]);
    expect(deleted.selectedIndex).toBeNull();
    expect(run(deleted, { type: "deleteSelected" })).toBe(deleted);
  });

  it("angrer og gjør om, og en ny endring tømmer «gjør om»", () => {
    const state = drawn(3);
    const undone = run(state, { type: "undo" }, { type: "undo" });
    expect(undone.points).toEqual([p(0)]);
    expect(run(undone, { type: "redo" }, { type: "redo" }).points).toEqual(state.points);
    const branched = run(undone, { type: "add", point: p(9) });
    expect(run(branched, { type: "redo" })).toBe(branched);
    const empty = drawn(0);
    expect(run(empty, { type: "undo" })).toBe(empty);
  });

  it("stopper ved punktgrensen", () => {
    const state = drawn(ROUTE_MAX_POINTS);
    expect(run(state, { type: "add", point: p(1) })).toBe(state);
    expect(run(state, { type: "insert", index: 1, point: p(1) })).toBe(state);
  });

  it("redigerer en kopi av den lagrede ruta", () => {
    const route: SavedRoute = {
      id: "route:1",
      name: "Togga",
      points: [p(0), p(1)],
      createdAt: "2026-12-28T10:00:00.000Z",
      updatedAt: "2026-12-28T10:00:00.000Z",
    };
    const state = run(IDLE_ROUTE_EDITOR, { type: "start", route }, { type: "add", point: p(2) });
    expect(state).toMatchObject({ editingId: "route:1", name: "Togga", dirty: true });
    expect(route.points).toEqual([p(0), p(1)]);
    expect(run(state, { type: "stop" })).toBe(IDLE_ROUTE_EDITOR);
  });

  it("treffer rutepunkt før midtpunkt, og bare synlige midtpunkter", () => {
    const screen = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 130, y: 0 },
    ];
    expect(hitTestRoute(screen, { x: 8, y: 0 }, MOUSE_HIT)).toEqual({ kind: "vertex", index: 0 });
    expect(hitTestRoute(screen, { x: 50, y: 5 }, MOUSE_HIT)).toEqual({
      kind: "midpoint",
      index: 1,
    });
    expect(hitTestRoute(screen, { x: 115, y: 14 }, MOUSE_HIT)).toBeNull();
    expect(hitTestRoute(screen, { x: 20, y: 0 }, MOUSE_HIT)).toBeNull();
    expect(hitTestRoute(screen, { x: 20, y: 0 }, TOUCH_HIT)).toEqual({ kind: "vertex", index: 0 });
  });

  it("viser alle punkter under tegning, men bare start og slutt ellers", () => {
    const points = [p(0), p(1), p(2)];
    const kinds = (editing: boolean) =>
      (
        buildRouteGeoJson({ points, editing, selectedIndex: null }) as {
          features: { properties: { kind: string } | null }[];
        }
      ).features.map((feature) => feature.properties?.kind);
    expect(kinds(true)).toEqual(["line", "midpoint", "midpoint", "vertex", "vertex", "vertex"]);
    expect(kinds(false)).toEqual(["line", "vertex", "vertex"]);
  });
});
