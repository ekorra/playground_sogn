import { describe, expect, it } from "vitest";
import { FEATURES } from "@/config/features";
import {
  FEATURES_STORAGE_KEY,
  applyLabsParam,
  isFeatureVisible,
  loadEnabledFeatures,
  parseLabsParam,
} from "@/lib/preferences/features";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

describe("feature switch (Spec 23)", () => {
  it("tolker på, av og ukjente ID-er", () => {
    expect(parseLabsParam("?labs=ruter")).toEqual({ enable: ["ruter"], disable: [] });
    expect(parseLabsParam("?z=9&labs=-ruter")).toEqual({ enable: [], disable: ["ruter"] });
    expect(parseLabsParam("?labs=ukjent,toString,-,")).toEqual({ enable: [], disable: [] });
    expect(parseLabsParam("")).toEqual({ enable: [], disable: [] });
  });

  it("husker valget og slår det av igjen", () => {
    const storage = memoryStorage();
    expect(applyLabsParam("", storage)).toEqual([]);
    expect(applyLabsParam("?labs=ruter", storage)).toEqual(["ruter"]);
    expect(applyLabsParam("", storage)).toEqual(["ruter"]);
    expect(applyLabsParam("?labs=-ruter", storage)).toEqual([]);
    expect(applyLabsParam("", storage)).toEqual([]);
  });

  it("er av ved korrupt eller utilgjengelig lager", () => {
    for (const raw of ["{", "null", "[]", '{"version":2,"enabled":["ruter"]}']) {
      expect(loadEnabledFeatures(memoryStorage({ [FEATURES_STORAGE_KEY]: raw }))).toEqual([]);
    }
    const blocked = {
      getItem: () => {
        throw new Error("blokkert");
      },
      setItem: () => {
        throw new Error("blokkert");
      },
    };
    expect(applyLabsParam("?labs=ruter", blocked)).toEqual([]);
  });

  it("er synlig når den er sluppet eller slått på lokalt", () => {
    expect(FEATURES.ruter.released).toBe(true);
    expect(FEATURES.ruteforslag.released).toBe(false);
    expect(FEATURES.konto.released).toBe(false);
    expect(isFeatureVisible("ruter", [])).toBe(true);
    expect(isFeatureVisible("konto", [])).toBe(false);
    expect(isFeatureVisible("konto", ["konto"])).toBe(true);
    expect(isFeatureVisible("konto", [], true)).toBe(true);
    expect(isFeatureVisible("konto", [])).toBe(false);
    expect(isFeatureVisible("konto", ["konto"])).toBe(true);
    expect(isFeatureVisible("konto", [], true)).toBe(true);
  });

  it("støtter å slå konto av og på sammen med ruter", () => {
    const storage = memoryStorage();
    expect(parseLabsParam("?labs=ruter,konto")).toEqual({
      enable: ["ruter", "konto"],
      disable: [],
    });
    expect(applyLabsParam("?labs=ruter,konto", storage)).toEqual(["ruter", "konto"]);
    expect(applyLabsParam("?labs=-konto", storage)).toEqual(["ruter"]);
    expect(applyLabsParam("?labs=konto", storage)).toEqual(["ruter", "konto"]);
  });
});
