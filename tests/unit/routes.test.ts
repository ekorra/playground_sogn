import { describe, expect, it } from "vitest";
import {
  ROUTES_BACKUP_KEY,
  ROUTES_MAX_COUNT,
  ROUTES_STORAGE_KEY,
  ROUTE_DRAFT_STORAGE_KEY,
  ROUTE_MAX_POINTS,
  loadRouteDraft,
  loadRoutes,
  normalizeRouteName,
  routeLengthKm,
  saveRouteDraft,
  sortRoutes,
  toRoutePoint,
  updateRoutes,
  upsertRoute,
  type SavedRoute,
} from "@/lib/preferences/routes";

function memoryStorage(initial: Record<string, string> = {}, failOn?: (key: string) => boolean) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    removeItem: (key: string) => void data.delete(key),
    setItem: (key: string, value: string) => {
      if (failOn?.(key)) throw new Error("QuotaExceededError");
      data.set(key, value);
    },
  };
}

const route = (id: string, updatedAt = "2026-12-28T10:00:00.000Z"): SavedRoute => ({
  id,
  name: `Rute ${id}`,
  points: [
    { lat: 61.2, lng: 7.1 },
    { lat: 61.21, lng: 7.1 },
  ],
  createdAt: "2026-12-28T10:00:00.000Z",
  updatedAt,
});
const payload = (items: readonly unknown[]) =>
  JSON.stringify({ version: 1, items, updatedAt: "2026-12-28T10:00:00.000Z" });

describe("lagrede ruter (Spec 23)", () => {
  it("validerer punkter og navn", () => {
    expect(toRoutePoint(61.1234567, 7.7654321)).toEqual({ lat: 61.12346, lng: 7.76543 });
    expect(toRoutePoint(86, 7)).toBeNull();
    expect(toRoutePoint(61, Number.NaN)).toBeNull();
    expect(toRoutePoint("61", 7)).toBeNull();
    expect(normalizeRouteName("  Togga   rundt ")).toBe("Togga rundt");
    expect(normalizeRouteName("   ")).toBeNull();
    expect(normalizeRouteName("a".repeat(61))).toBeNull();
  });

  it("dropper ugyldige ruter og melder fra om skadet innhold", () => {
    const good = route("a");
    const bad = [
      { ...route("b"), points: [{ lat: 61, lng: 7 }] },
      { ...route("c"), points: [...route("c").points, { lat: 200, lng: 7 }] },
      { ...route("d"), points: Array(ROUTE_MAX_POINTS + 1).fill({ lat: 61, lng: 7 }) },
      { ...route("e"), name: "" },
      { ...route("f"), updatedAt: "i går" },
      good,
      null,
    ];
    const raw = payload([good, ...bad]);
    const result = loadRoutes(memoryStorage({ [ROUTES_STORAGE_KEY]: raw }));
    expect(result.items).toEqual([good]);
    expect(result.damagedRaw).toBe(raw);
    expect(loadRoutes(memoryStorage())).toEqual({ items: [], damagedRaw: null });
    expect(loadRoutes(memoryStorage({ [ROUTES_STORAGE_KEY]: "{" })).damagedRaw).toBe("{");
  });

  it("leser lageret på nytt før skriving, så ruter fra andre faner beholdes", () => {
    const storage = memoryStorage({ [ROUTES_STORAGE_KEY]: payload([route("annen-fane")]) });
    const result = updateRoutes(storage, (items) => upsertRoute(items, route("ny")));
    expect(result.ok && result.items.map((item) => item.id)).toEqual(["annen-fane", "ny"]);
    expect(loadRoutes(storage).items).toHaveLength(2);
    expect(storage.data.has(ROUTES_BACKUP_KEY)).toBe(false);
  });

  it("tar sikkerhetskopi før skadet innhold overskrives, uten å miste en eldre kopi", () => {
    const storage = memoryStorage({ [ROUTES_STORAGE_KEY]: "{ødelagt" });
    expect(updateRoutes(storage, (items) => upsertRoute(items, route("a"))).ok).toBe(true);
    expect(storage.data.get(ROUTES_BACKUP_KEY)).toBe("{ødelagt");

    storage.data.set(ROUTES_STORAGE_KEY, "{igjen");
    updateRoutes(storage, (items) => items, new Date(5));
    expect(storage.data.get(ROUTES_BACKUP_KEY)).toBe("{ødelagt");
    expect(storage.data.get(`${ROUTES_BACKUP_KEY}:5`)).toBe("{igjen");
  });

  it("skriver ingenting når sikkerhetskopien feiler", () => {
    const storage = memoryStorage({ [ROUTES_STORAGE_KEY]: "{" }, (key) =>
      key.startsWith(ROUTES_BACKUP_KEY),
    );
    expect(updateRoutes(storage, () => [route("a")])).toEqual({ ok: false, reason: "storage" });
    expect(storage.data.get(ROUTES_STORAGE_KEY)).toBe("{");
  });

  it("melder fra om fullt lager og for mange ruter", () => {
    expect(updateRoutes(memoryStorage({}, () => true), () => [route("a")])).toEqual({
      ok: false,
      reason: "storage",
    });
    const many = Array.from({ length: ROUTES_MAX_COUNT + 1 }, (_, i) => route(String(i)));
    expect(updateRoutes(memoryStorage(), () => many)).toEqual({ ok: false, reason: "limit" });
  });

  it("oppdaterer på ID og sorterer nyeste først", () => {
    const old = route("a");
    const changed = { ...old, name: "Nytt navn" };
    expect(upsertRoute([old], changed)).toEqual([changed]);
    const newer = route("b", "2026-12-29T10:00:00.000Z");
    expect(sortRoutes([old, newer])).toEqual([newer, old]);
  });

  it("regner lengde mot kjent avstand", () => {
    // 0,01 breddegrad er omtrent 1,11 km.
    expect(routeLengthKm(route("a").points)).toBeCloseTo(1.11, 2);
    expect(routeLengthKm([{ lat: 61, lng: 7 }])).toBe(0);
  });

  it("lagrer, henter og fjerner utkast", () => {
    const storage = memoryStorage();
    const draft = { editingId: null, name: "", points: [{ lat: 61.2, lng: 7.1 }] };
    expect(saveRouteDraft(storage, draft)).toBe(true);
    expect(loadRouteDraft(storage)).toEqual(draft);
    saveRouteDraft(storage, { ...draft, points: [] });
    expect(storage.data.has(ROUTE_DRAFT_STORAGE_KEY)).toBe(false);
    storage.data.set(ROUTE_DRAFT_STORAGE_KEY, "{");
    expect(loadRouteDraft(storage)).toBeNull();
  });
});
