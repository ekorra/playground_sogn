import { describe, expect, it } from "vitest";
import {
  ROUTE_MAX_POINTS,
  routeLengthKm,
  type RoutePoint,
  type SavedRoute,
} from "@/lib/preferences/routes";
import {
  IDLE_ROUTE_EDITOR,
  MOUSE_HIT,
  TOUCH_HIT,
  hitTestRoute,
  routeEditorReducer,
  simplifyStroke,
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
    const state = run(
      IDLE_ROUTE_EDITOR,
      { type: "start", route },
      { type: "add", point: p(2) },
    );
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
    expect(hitTestRoute(screen, { x: 8, y: 0 }, MOUSE_HIT)).toEqual({
      kind: "vertex",
      index: 0,
    });
    expect(hitTestRoute(screen, { x: 50, y: 5 }, MOUSE_HIT)).toEqual({
      kind: "midpoint",
      index: 1,
    });
    expect(hitTestRoute(screen, { x: 115, y: 14 }, MOUSE_HIT)).toBeNull();
    expect(hitTestRoute(screen, { x: 20, y: 0 }, MOUSE_HIT)).toBeNull();
    expect(hitTestRoute(screen, { x: 20, y: 0 }, TOUCH_HIT)).toEqual({
      kind: "vertex",
      index: 0,
    });
  });

  it("viser alle punkter under tegning, men bare start og slutt ellers", () => {
    const points = [p(0), p(1), p(2)];
    const kinds = (editing: boolean) =>
      (
        buildRouteGeoJson({ points, editing, selectedIndex: null }) as {
          features: { properties: { kind: string } | null }[];
        }
      ).features.map((feature) => feature.properties?.kind);
    expect(kinds(true)).toEqual([
      "line",
      "midpoint",
      "midpoint",
      "vertex",
      "vertex",
      "vertex",
    ]);
    expect(kinds(false)).toEqual(["line", "vertex", "vertex"]);
  });
});

describe("frihåndstegning (Spec 23, del 6)", () => {
  /** Buet strøk på omtrent 2 km med ett punkt per meter. */
  const stroke = Array.from({ length: 2000 }, (_, i) => ({
    lat: 61 + Math.sin(i / 300) / 500,
    lng: 7 + i / 54_000,
  }));

  it("legger et strøk sist i ruta og angrer det i ett steg", () => {
    const state = drawn(2);
    const added = run(state, { type: "append", points: [p(5), p(6), p(7)] });
    expect(added.points).toEqual([p(0), p(1), p(5), p(6), p(7)]);
    expect(run(added, { type: "undo" }).points).toEqual(state.points);
    const replaced = run(added, { type: "append", points: [p(8)], keep: 2 });
    expect(replaced.points).toEqual([p(0), p(1), p(8)]);
    expect(run(replaced, { type: "undo" }).points).toEqual(added.points);
    expect(run(state, { type: "append", points: [] })).toBe(state);
    expect(run(drawn(499), { type: "append", points: [p(1), p(2)] }).points).toHaveLength(
      499,
    );
  });

  it("forenkler strøket med høyst 10 m avvik", () => {
    const simplified = simplifyStroke(stroke, 100, 500);
    expect(simplified.length).toBeLessThan(60);
    expect(simplified[0]).toEqual(stroke[0]);
    expect(simplified.at(-1)).toEqual(stroke.at(-1));
    // Rutelengden er nesten uendret når linjen følger strøket.
    expect(routeLengthKm(simplified)).toBeCloseTo(routeLengthKm(stroke), 1);
    for (const point of stroke) {
      const nearest = Math.min(
        ...simplified.slice(1).map((to, i) => {
          const from = simplified[i];
          const t = Math.min(1, Math.max(0, (point.lng - from.lng) / (to.lng - from.lng)));
          const lat = from.lat + (to.lat - from.lat) * t;
          const lng = from.lng + (to.lng - from.lng) * t;
          return routeLengthKm([point, { lat, lng }]) * 1000;
        }),
      );
      expect(nearest).toBeLessThanOrEqual(10.1);
    }
  });

  it("beholder flere detaljer når kartet er zoomet inn", () => {
    expect(simplifyStroke(stroke, 0.5, 500).length).toBeGreaterThan(
      simplifyStroke(stroke, 100, 500).length,
    );
  });

  it("holder strøket innenfor plassen som er igjen", () => {
    expect(simplifyStroke(stroke, 0.1, 20)).toHaveLength(20);
    expect(simplifyStroke(stroke, 0.1, 1)).toEqual([stroke.at(-1)]);
    expect(simplifyStroke(stroke, 0.1, 0)).toEqual([]);
  });
});
