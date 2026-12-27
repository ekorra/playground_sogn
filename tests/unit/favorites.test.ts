import { describe, expect, it } from "vitest";
import { SOGNDAL_SKI_SPOTS } from "@/config/ski-spots";
import {
  FAVORITES_MAX_COUNT,
  FAVORITES_STORAGE_KEY,
  type FavoriteInput,
  type FavoritePlace,
  addToFavorites,
  favoriteToPlaceResult,
  findMatchingFavorite,
  getDefaultFavorites,
  hasMissingDefaultFavorites,
  isCustomizedFavorites,
  loadFavorites,
  normalizeFavoriteName,
  removeFromFavorites,
  restoreDefaultFavorites,
  saveFavorites,
  sortFavorites,
} from "@/lib/preferences/favorites";

function memoryStorage(initial?: string) {
  const map = new Map<string, string>();
  if (initial !== undefined) map.set(FAVORITES_STORAGE_KEY, initial);
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  };
}

const NOW = new Date("2026-12-27T10:00:00Z");
const input = (over: Partial<FavoriteInput> = {}): FavoriteInput => ({
  name: "Bårdstølen",
  lat: 61.5,
  lng: 7.2,
  elevationM: 900,
  source: "map",
  ...over,
});

describe("loadFavorites / saveFavorites", () => {
  it("tom localStorage gir standardsteder fra SOGNDAL_SKI_SPOTS", () => {
    const items = loadFavorites(memoryStorage());
    expect(items).toHaveLength(SOGNDAL_SKI_SPOTS.length);
    expect(items.every((i) => i.source === "default")).toBe(true);
    expect(items.map((i) => i.id)).toEqual(SOGNDAL_SKI_SPOTS.map((s) => s.id));
  });

  it("lagret tom liste forblir tom", () => {
    const storage = memoryStorage();
    expect(saveFavorites([], storage, NOW)).toBe(true);
    expect(loadFavorites(storage)).toEqual([]);
  });

  it("round-trip", () => {
    const storage = memoryStorage();
    const result = addToFavorites([], input(), NOW);
    if (!result.ok) throw new Error("forventet ok");
    saveFavorites(result.items, storage, NOW);
    expect(loadFavorites(storage)).toEqual(result.items);
  });

  it("korrupt JSON og feil versjon faller tilbake til standard", () => {
    expect(loadFavorites(memoryStorage("{kaputt"))).toEqual(getDefaultFavorites());
    expect(loadFavorites(memoryStorage(JSON.stringify({ version: 2, items: [] })))).toEqual(
      getDefaultFavorites(),
    );
    expect(loadFavorites(memoryStorage("null"))).toEqual(getDefaultFavorites());
  });

  it("dropper ugyldige og dupliserte elementer", () => {
    const payload = {
      version: 1,
      items: [
        { id: "a", name: "  A  ", lat: 61, lng: 7, elevationM: 10, source: "map", createdAt: NOW.toISOString() },
        { id: "a", name: "Dobbel", lat: 61, lng: 7, elevationM: null, source: "map", createdAt: NOW.toISOString() },
        { id: "b", name: "", lat: 61, lng: 7, elevationM: null, source: "map", createdAt: NOW.toISOString() },
        { id: "c", name: "C", lat: 99, lng: 7, elevationM: null, source: "map", createdAt: NOW.toISOString() },
        "søppel",
      ],
      updatedAt: NOW.toISOString(),
    };
    const items = loadFavorites(memoryStorage(JSON.stringify(payload)));
    expect(items.map((i) => i.id)).toEqual(["a"]);
    expect(items[0].name).toBe("A");
  });

  it("tåler kastende Storage", () => {
    const throwing = {
      getItem: () => {
        throw new Error("x");
      },
      setItem: () => {
        throw new Error("x");
      },
    };
    expect(loadFavorites(throwing)).toEqual(getDefaultFavorites());
    expect(saveFavorites([], throwing)).toBe(false);
  });
});

describe("addToFavorites / removeFromFavorites", () => {
  it("trimmer navn og legger til", () => {
    const result = addToFavorites([], input({ name: "  Min   topp  " }), NOW);
    expect(result.ok && result.item.name).toBe("Min topp");
    expect(result.ok && result.item.id.startsWith("fav:")).toBe(true);
  });

  it("bruker oppgitt id", () => {
    const result = addToFavorites([], input({ id: "ssr:123" }), NOW);
    expect(result.ok && result.item.id).toBe("ssr:123");
  });

  it("avviser tomt navn og navn > 60 tegn", () => {
    expect(addToFavorites([], input({ name: "   " }), NOW)).toEqual({ ok: false, reason: "invalid_name" });
    expect(addToFavorites([], input({ name: "x".repeat(61) }), NOW)).toEqual({
      ok: false,
      reason: "invalid_name",
    });
    expect(normalizeFavoriteName("x".repeat(60))).toHaveLength(60);
  });

  it("avviser duplikat på id og på koordinat < 150 m", () => {
    const first = addToFavorites([], input({ id: "x" }), NOW);
    if (!first.ok) throw new Error("ok");
    expect(addToFavorites(first.items, input({ id: "x", lat: 62 }), NOW)).toEqual({
      ok: false,
      reason: "duplicate",
    });
    // ~100 m nord
    expect(addToFavorites(first.items, input({ id: "y", lat: 61.5009 }), NOW)).toEqual({
      ok: false,
      reason: "duplicate",
    });
    // ~250 m nord er lov
    expect(addToFavorites(first.items, input({ id: "z", lat: 61.5023 }), NOW).ok).toBe(true);
  });

  it("maks 20 favoritter", () => {
    let items: readonly FavoritePlace[] = [];
    for (let i = 0; i < FAVORITES_MAX_COUNT; i += 1) {
      const r = addToFavorites(items, input({ id: `p${i}`, name: `P${i}`, lat: 60 + i * 0.1 }), NOW);
      if (!r.ok) throw new Error(`feilet ved ${i}`);
      items = r.items;
    }
    expect(addToFavorites(items, input({ id: "ekstra", lat: 70 }), NOW)).toEqual({
      ok: false,
      reason: "limit",
    });
  });

  it("removeFromFavorites fjerner på id", () => {
    const defaults = getDefaultFavorites();
    const next = removeFromFavorites(defaults, defaults[0].id);
    expect(next).toHaveLength(defaults.length - 1);
    expect(next.find((i) => i.id === defaults[0].id)).toBeUndefined();
  });
});

describe("findMatchingFavorite", () => {
  it("matcher på id og nærhet", () => {
    const defaults = getDefaultFavorites();
    const togga = defaults.find((d) => d.id === "togga")!;
    expect(findMatchingFavorite(defaults, { id: "togga", lat: 0, lng: 0 })?.id).toBe("togga");
    expect(findMatchingFavorite(defaults, { lat: togga.lat + 0.0005, lng: togga.lng })?.id).toBe("togga");
    expect(findMatchingFavorite(defaults, { lat: 60, lng: 5 })).toBeNull();
  });
});

describe("restoreDefaultFavorites / isCustomized", () => {
  it("tom liste → alle standardsteder tilbake", () => {
    expect(hasMissingDefaultFavorites([])).toBe(true);
    const restored = restoreDefaultFavorites([]);
    expect(restored).toHaveLength(SOGNDAL_SKI_SPOTS.length);
    expect(hasMissingDefaultFavorites(restored)).toBe(false);
    expect(isCustomizedFavorites(restored)).toBe(false);
  });

  it("beholder egne favoritter og legger kun til manglende", () => {
    const own = addToFavorites([], input({ id: "mine" }), NOW);
    if (!own.ok) throw new Error("ok");
    const restored = restoreDefaultFavorites(own.items);
    expect(restored).toHaveLength(SOGNDAL_SKI_SPOTS.length + 1);
    expect(restored.some((i) => i.id === "mine")).toBe(true);
    expect(isCustomizedFavorites(restored)).toBe(true);
  });

  it("respekterer maksgrensen", () => {
    let items: readonly FavoritePlace[] = [];
    for (let i = 0; i < 18; i += 1) {
      const r = addToFavorites(items, input({ id: `p${i}`, name: `P${i}`, lat: 50 + i * 0.1 }), NOW);
      if (r.ok) items = r.items;
    }
    expect(restoreDefaultFavorites(items)).toHaveLength(FAVORITES_MAX_COUNT);
  });
});

describe("sortFavorites / favoriteToPlaceResult", () => {
  it("høyest først, null nederst, alfabetisk ved likhet", () => {
    const mk = (id: string, name: string, elevationM: number | null): FavoritePlace => ({
      id,
      name,
      lat: 61,
      lng: 7,
      elevationM,
      source: "map",
      createdAt: NOW.toISOString(),
    });
    const sorted = sortFavorites([
      mk("1", "Ø", null),
      mk("2", "B", 500),
      mk("3", "A", 500),
      mk("4", "C", 900),
    ]);
    expect(sorted.map((i) => i.id)).toEqual(["4", "3", "2", "1"]);
  });

  it("konverterer til PlaceResult (spot:-prefiks for standardsteder)", () => {
    const [first] = getDefaultFavorites();
    expect(favoriteToPlaceResult(first).id).toBe(`spot:${first.id}`);
    const custom = addToFavorites([], input({ id: "ssr:1" }), NOW);
    if (!custom.ok) throw new Error("ok");
    const place = favoriteToPlaceResult(custom.item);
    expect(place).toMatchObject({ id: "ssr:1", name: "Bårdstølen", lon: 7.2, lat: 61.5 });
  });
});
