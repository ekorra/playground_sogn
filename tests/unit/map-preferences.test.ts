import { describe, expect, it } from "vitest";
import {
  DEFAULT_MAP_PREFERENCES,
  MAP_PREFERENCES_STORAGE_KEY,
  extractMapPreferences,
  loadMapPreferences,
  mergeUrlWithPreferences,
  sanitizeMapPreferences,
  saveMapPreferences,
  serializePreferencesSnapshot,
  type MapPreferences,
} from "@/lib/preferences/map-preferences";
import { DEFAULT_MAP_VIEW_STATE } from "@/lib/map-url";

const TODAY = "2026-12-27";

function memoryStorage(initial?: string) {
  const map = new Map<string, string>();
  if (initial !== undefined) map.set(MAP_PREFERENCES_STORAGE_KEY, initial);
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  };
}

const saved: MapPreferences = {
  ...DEFAULT_MAP_PREFERENCES,
  updatedAt: "2026-12-26T10:00:00.000Z",
  basemap: "graatone",
  layers: ["steepness"],
  steepnessOpacity: 40,
  featureLayers: ["stations"],
  theme: "snow",
  snowEnabled: true,
  snowTheme: "sdfsw",
  snowOpacity: 50,
  regobsEnabled: true,
  regobsDays: 7,
  regobsCategory: "snow_cover",
  camerasEnabled: true,
  roadWeatherEnabled: true,
  hillshadeEnabled: true,
  terrain3d: true,
  terrainExaggeration: 1.3,
};

describe("sanitizeMapPreferences", () => {
  it("godtar gyldig v1", () => {
    expect(sanitizeMapPreferences(saved)).toEqual(saved);
  });

  it("avviser ikke-objekter og feil versjon", () => {
    expect(sanitizeMapPreferences(null)).toBeNull();
    expect(sanitizeMapPreferences("x")).toBeNull();
    expect(sanitizeMapPreferences([])).toBeNull();
    expect(sanitizeMapPreferences({ ...saved, version: 2 })).toBeNull();
  });

  it("faller tilbake til standard for korrupte enkeltfelt", () => {
    const result = sanitizeMapPreferences({
      version: 1,
      basemap: "mars",
      theme: 5,
      snowTheme: "x",
      regobsDays: 5,
      regobsCategory: "nope",
      terrainExaggeration: 2,
      terrain3d: "ja",
      snowEnabled: 1,
      updatedAt: "ikke dato",
    });
    expect(result).toEqual(DEFAULT_MAP_PREFERENCES);
  });

  it("clamper og runder opasitet", () => {
    const result = sanitizeMapPreferences({
      version: 1,
      steepnessOpacity: 150,
      runoutOpacity: -5,
      snowOpacity: 33.6,
    });
    expect(result?.steepnessOpacity).toBe(100);
    expect(result?.runoutOpacity).toBe(0);
    expect(result?.snowOpacity).toBe(34);
    expect(sanitizeMapPreferences({ version: 1, snowOpacity: Number.NaN })?.snowOpacity).toBe(
      DEFAULT_MAP_PREFERENCES.snowOpacity,
    );
  });

  it("fjerner duplikater og ukjente verdier i lister, og strippes ukjente felt", () => {
    const result = sanitizeMapPreferences({
      version: 1,
      layers: ["runout", "steepness", "runout", "bogus", 3],
      featureLayers: ["stations", "stations", "snow"],
      hacker: "x",
    });
    expect(result?.layers).toEqual(["steepness", "runout"]);
    expect(result?.featureLayers).toEqual(["stations"]);
    expect(result).not.toHaveProperty("hacker");
  });

  it("godtar kun regobsDays 1|3|7 og terrainExaggeration 1.0|1.3", () => {
    for (const days of [1, 3, 7]) {
      expect(sanitizeMapPreferences({ version: 1, regobsDays: days })?.regobsDays).toBe(days);
    }
    expect(sanitizeMapPreferences({ version: 1, regobsDays: 14 })?.regobsDays).toBe(3);
    expect(sanitizeMapPreferences({ version: 1, terrainExaggeration: 1 })?.terrainExaggeration).toBe(1);
    expect(sanitizeMapPreferences({ version: 1, terrainExaggeration: 1.3 })?.terrainExaggeration).toBe(1.3);
    expect(sanitizeMapPreferences({ version: 1, terrainExaggeration: 1.5 })?.terrainExaggeration).toBe(1);
  });
});

describe("loadMapPreferences / saveMapPreferences", () => {
  it("round-trip", () => {
    const storage = memoryStorage();
    expect(saveMapPreferences(saved, storage)).toBe(true);
    expect(loadMapPreferences(storage)).toEqual(saved);
  });

  it("returnerer null ved manglende nøkkel", () => {
    expect(loadMapPreferences(memoryStorage())).toBeNull();
  });

  it("returnerer null ved korrupt JSON", () => {
    expect(loadMapPreferences(memoryStorage("{kaputt"))).toBeNull();
  });

  it("tåler kastende Storage", () => {
    const throwing = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(loadMapPreferences(throwing)).toBeNull();
    expect(saveMapPreferences(saved, throwing)).toBe(false);
  });

  it("tåler SSR uten window", () => {
    expect(loadMapPreferences()).toBeNull();
    expect(saveMapPreferences(saved)).toBe(false);
  });
});

describe("extractMapPreferences", () => {
  it("bygger rent preferanseobjekt fra view state", () => {
    const prefs = extractMapPreferences(
      {
        viewState: {
          ...DEFAULT_MAP_VIEW_STATE,
          basemap: "toporaster",
          layers: ["runout"],
          featureLayers: ["stations", "snow", "regobs", "cameras", "roadweather"],
          steepnessOpacity: 55.4,
          terrain3d: true,
          hillshade: true,
          theme: "weather",
          lat: 1,
          pitch: 60,
        },
        snowTheme: "sdfsw",
        snowOpacity: 20,
        regobsDays: 7,
        regobsCategory: "weather",
        terrainExaggeration: 1.3,
      },
      new Date("2026-12-27T10:00:00Z"),
    );
    expect(prefs).toMatchObject({
      version: 1,
      updatedAt: "2026-12-27T10:00:00.000Z",
      basemap: "toporaster",
      layers: ["runout"],
      featureLayers: ["stations"],
      steepnessOpacity: 55,
      hillshadeEnabled: true,
      theme: "weather",
      snowEnabled: true,
      regobsEnabled: true,
      camerasEnabled: true,
      roadWeatherEnabled: true,
      terrain3d: true,
      terrainExaggeration: 1.3,
      regobsDays: 7,
    });
    expect(prefs).not.toHaveProperty("lat");
    expect(prefs).not.toHaveProperty("pitch");
    expect(sanitizeMapPreferences(prefs)).toEqual(prefs);
  });

  it("snapshot ignorerer updatedAt", () => {
    const a = serializePreferencesSnapshot(saved);
    const b = serializePreferencesSnapshot({ ...saved, updatedAt: "2030-01-01T00:00:00.000Z" });
    expect(a).toBe(b);
  });
});

describe("mergeUrlWithPreferences", () => {
  it("åpner alltid uten snøkartet, med mindre URL-en ber om det", () => {
    const prefs = { ...DEFAULT_MAP_PREFERENCES, snowEnabled: true, regobsEnabled: true };
    expect(mergeUrlWithPreferences("", prefs).viewState.featureLayers).toEqual(["regobs"]);
    expect(mergeUrlWithPreferences("?tema=sno", prefs).viewState.featureLayers).toEqual([
      "regobs",
    ]);
    expect(mergeUrlWithPreferences("?layers=snow", prefs).viewState.featureLayers).toEqual([
      "snow",
    ]);
  });

  it("ren URL uten preferanser gir URL-/standardtilstand", () => {
    const m = mergeUrlWithPreferences("", null, TODAY);
    expect(m.viewState).toEqual(DEFAULT_MAP_VIEW_STATE);
    expect(m.snowTheme).toBe("sd");
    expect(m.hasExplicitUrlPreferenceOverrides).toBe(false);
  });

  it("ren URL bruker lagrede preferanser", () => {
    const m = mergeUrlWithPreferences("", saved, TODAY);
    expect(m.viewState.basemap).toBe("graatone");
    expect(m.viewState.layers).toEqual(["steepness"]);
    expect(m.viewState.featureLayers).toEqual(["stations", "regobs", "cameras", "roadweather"]);
    expect(m.viewState.steepnessOpacity).toBe(40);
    expect(m.viewState.theme).toBe("snow");
    expect(m.viewState.hillshade).toBe(true);
    expect(m.viewState.terrain3d).toBe(true);
    expect(m.viewState.pitch).toBeGreaterThan(0);
    expect(m.snowTheme).toBe("sdfsw");
    expect(m.snowOpacity).toBe(50);
    expect(m.regobsDays).toBe(7);
    expect(m.regobsCategory).toBe("snow_cover");
    expect(m.terrainExaggeration).toBe(1.3);
    expect(m.hasExplicitUrlPreferenceOverrides).toBe(false);
  });

  it("skiller bevisst avslått terrengskygge fra ikke valgt", () => {
    const save = (hillshade?: boolean) =>
      sanitizeMapPreferences(
        extractMapPreferences({
          viewState: { ...DEFAULT_MAP_VIEW_STATE, hillshade },
          snowTheme: "sd",
          snowOpacity: 70,
          regobsDays: 3,
          regobsCategory: "all",
          terrainExaggeration: 1,
        }),
      );
    for (const choice of [true, false, undefined]) {
      expect(mergeUrlWithPreferences("", save(choice)).viewState.hillshade).toBe(choice);
    }
    // Eldre lagring med `false` betydde bare at skyggen ikke var valgt.
    expect(
      mergeUrlWithPreferences("", { ...DEFAULT_MAP_PREFERENCES, hillshadeEnabled: false })
        .viewState.hillshade,
    ).toBeUndefined();
  });

  it("delvis URL (?dag=) bevarer lagrede kartlag", () => {
    const m = mergeUrlWithPreferences("?dag=2026-12-25", saved, TODAY);
    expect(m.viewState.selectedDay).toBe("2026-12-25");
    expect(m.viewState.layers).toEqual(["steepness"]);
    expect(m.viewState.basemap).toBe("graatone");
    expect(m.hasExplicitUrlPreferenceOverrides).toBe(false);
  });

  it("eksplisitte URL-parametere vinner per felt", () => {
    const m = mergeUrlWithPreferences(
      "?base=topo&layers=runout&so=10&ro=20&tema=vaer&3d=0&skygge=0",
      saved,
      TODAY,
    );
    expect(m.viewState.basemap).toBe("topo");
    expect(m.viewState.layers).toEqual(["runout"]);
    expect(m.viewState.featureLayers).toEqual([]);
    expect(m.viewState.steepnessOpacity).toBe(10);
    expect(m.viewState.runoutOpacity).toBe(20);
    expect(m.viewState.theme).toBe("weather");
    expect(m.viewState.terrain3d).toBe(false);
    expect(m.viewState.pitch).toBe(0);
    expect(m.viewState.hillshade).toBe(false);
    expect(m.hasExplicitUrlPreferenceOverrides).toBe(true);
    // Felt uten URL-parameter arves fortsatt
    expect(m.snowTheme).toBe("sdfsw");
  });

  it("kun én overstyring påvirker bare det feltet", () => {
    const m = mergeUrlWithPreferences("?base=toporaster", saved, TODAY);
    expect(m.viewState.basemap).toBe("toporaster");
    expect(m.viewState.layers).toEqual(["steepness"]);
    expect(m.viewState.theme).toBe("snow");
  });

  it("kamera fra URL beholdes", () => {
    const m = mergeUrlWithPreferences("?lat=61.2&lng=7.1&z=11&p=30&b=10", saved, TODAY);
    expect(m.viewState).toMatchObject({ lat: 61.2, lng: 7.1, zoom: 11, pitch: 30, bearing: 10 });
  });

  it("eksplisitt p= bevares når 3D kommer fra preferanser", () => {
    const m = mergeUrlWithPreferences("?p=20", saved, TODAY);
    expect(m.viewState.terrain3d).toBe(true);
    expect(m.viewState.pitch).toBe(20);
  });
});
