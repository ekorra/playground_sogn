import { describe, expect, it } from "vitest";
import {
  LAST_POSITION_STORAGE_KEY,
  applyLastPositionToViewState,
  hasExplicitUrlPosition,
  hasGpsGrantedFlag,
  loadLastMapPosition,
  saveLastMapPosition,
  setGpsGrantedFlag,
  shouldApplyStartupGpsFix,
  shouldFlyToStartupGps,
} from "@/lib/preferences/last-position";
import { DEFAULT_MAP_VIEW_STATE } from "@/lib/map-url";

function memoryStorage(initial?: string) {
  const map = new Map<string, string>();
  if (initial !== undefined) map.set(LAST_POSITION_STORAGE_KEY, initial);
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

describe("loadLastMapPosition / saveLastMapPosition", () => {
  it("round-trip med avrunding (5 desimaler lat/lng, 2 zoom)", () => {
    const storage = memoryStorage();
    expect(saveLastMapPosition({ lat: 61.229712345, lng: 7.096712345, zoom: 11.23456 }, storage)).toBe(true);
    const loaded = loadLastMapPosition(storage);
    expect(loaded).toMatchObject({ version: 1, lat: 61.22971, lng: 7.09671, zoom: 11.23 });
  });

  it("avviser ugyldige verdier ved lagring", () => {
    const storage = memoryStorage();
    expect(saveLastMapPosition({ lat: 90, lng: 7, zoom: 10 }, storage)).toBe(false);
    expect(saveLastMapPosition({ lat: 61, lng: 181, zoom: 10 }, storage)).toBe(false);
    expect(saveLastMapPosition({ lat: 61, lng: 7, zoom: 2 }, storage)).toBe(false);
    expect(saveLastMapPosition({ lat: Number.NaN, lng: 7, zoom: 10 }, storage)).toBe(false);
    expect(storage.map.size).toBe(0);
  });

  it("avviser ugyldige verdier, feil version og korrupt JSON ved lesing", () => {
    const base = { version: 1, lat: 61, lng: 7, zoom: 10, updatedAt: "x" };
    expect(loadLastMapPosition(memoryStorage(JSON.stringify(base)))).not.toBeNull();
    for (const bad of [
      { ...base, version: 2 },
      { ...base, lat: 91 },
      { ...base, lng: -200 },
      { ...base, zoom: 19 },
      { ...base, zoom: 1 },
      { ...base, lat: "61" },
      { ...base, lat: null },
    ]) {
      expect(loadLastMapPosition(memoryStorage(JSON.stringify(bad)))).toBeNull();
    }
    expect(loadLastMapPosition(memoryStorage("{kaputt"))).toBeNull();
    expect(loadLastMapPosition(memoryStorage("null"))).toBeNull();
    expect(loadLastMapPosition(memoryStorage())).toBeNull();
  });

  it("tåler kastende Storage og SSR", () => {
    const throwing = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(loadLastMapPosition(throwing)).toBeNull();
    expect(saveLastMapPosition({ lat: 61, lng: 7, zoom: 10 }, throwing)).toBe(false);
    expect(loadLastMapPosition()).toBeNull();
    expect(saveLastMapPosition({ lat: 61, lng: 7, zoom: 10 })).toBe(false);
  });
});

describe("hasExplicitUrlPosition", () => {
  it("true for lat, lng eller z", () => {
    expect(hasExplicitUrlPosition("?lat=61.2")).toBe(true);
    expect(hasExplicitUrlPosition("?lng=7.1")).toBe(true);
    expect(hasExplicitUrlPosition("?z=12")).toBe(true);
    expect(hasExplicitUrlPosition(new URLSearchParams("a=1&z=9"))).toBe(true);
  });

  it("false for andre parametere og tom query", () => {
    expect(hasExplicitUrlPosition("?tema=sno")).toBe(false);
    expect(hasExplicitUrlPosition("")).toBe(false);
  });
});

describe("applyLastPositionToViewState", () => {
  const last = { version: 1 as const, lat: 60.5, lng: 6.5, zoom: 13, updatedAt: "" };

  it("bruker sist lagrede posisjon uten URL-posisjon", () => {
    const v = applyLastPositionToViewState(DEFAULT_MAP_VIEW_STATE, "?tema=sno", last);
    expect(v).toMatchObject({ lat: 60.5, lng: 6.5, zoom: 13 });
  });

  it("URL-posisjon vinner", () => {
    const v = applyLastPositionToViewState(DEFAULT_MAP_VIEW_STATE, "?lat=61.3", last);
    expect(v).toBe(DEFAULT_MAP_VIEW_STATE);
  });

  it("uten lagret posisjon beholdes standard (SOGNDAL_CENTER)", () => {
    expect(applyLastPositionToViewState(DEFAULT_MAP_VIEW_STATE, "", null)).toBe(
      DEFAULT_MAP_VIEW_STATE,
    );
  });
});

describe("shouldFlyToStartupGps", () => {
  const last = { lat: 61.2297, lng: 7.0967 };

  it("true uten lagret posisjon", () => {
    expect(shouldFlyToStartupGps({ lastPosition: null, gpsLat: 61.2, gpsLng: 7.1 })).toBe(true);
  });

  it("false ved ca. 120 m avstand", () => {
    // 0.00108° lat ≈ 120 m
    expect(
      shouldFlyToStartupGps({ lastPosition: last, gpsLat: last.lat + 0.00108, gpsLng: last.lng }),
    ).toBe(false);
  });

  it("true ved ca. 800 m avstand", () => {
    // 0.0072° lat ≈ 800 m
    expect(
      shouldFlyToStartupGps({ lastPosition: last, gpsLat: last.lat + 0.0072, gpsLng: last.lng }),
    ).toBe(true);
  });

  it("false for ugyldige GPS-koordinater", () => {
    expect(
      shouldFlyToStartupGps({ lastPosition: last, gpsLat: Number.NaN, gpsLng: 7 }),
    ).toBe(false);
  });
});

describe("GPS-opt-in-flagg", () => {
  it("settes og fjernes", () => {
    const storage = memoryStorage();
    expect(hasGpsGrantedFlag(storage)).toBe(false);
    setGpsGrantedFlag(true, storage);
    expect(hasGpsGrantedFlag(storage)).toBe(true);
    setGpsGrantedFlag(false, storage);
    expect(hasGpsGrantedFlag(storage)).toBe(false);
  });
});

describe("shouldApplyStartupGpsFix", () => {
  const base = { lastPosition: { lat: 61.2297, lng: 7.0967 }, gpsLat: 61.25, gpsLng: 7.1 };

  it("flytter når GPS avviker og ingen avbrudd", () => {
    expect(shouldApplyStartupGpsFix({ ...base, cancelled: false, userInteracted: false })).toBe(true);
  });

  it("avbrytes ved manuell panorering", () => {
    expect(shouldApplyStartupGpsFix({ ...base, cancelled: false, userInteracted: true })).toBe(false);
  });

  it("avbrytes når komponenten er avmontert", () => {
    expect(shouldApplyStartupGpsFix({ ...base, cancelled: true, userInteracted: false })).toBe(false);
  });
});
