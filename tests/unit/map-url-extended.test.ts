import { describe, expect, it } from "vitest";
import {
  DEFAULT_MAP_THEME,
  DEFAULT_MAP_VIEW_STATE,
  FEATURE_LAYER_ORDER,
  isFeatureLayerId,
  parseMapStateFromSearchParams,
  parseThemeParam,
  resolveMapTheme,
  serializeMapStateToSearchParams,
  serializeThemeParam,
} from "@/lib/map-url";

describe("map-url tema and extended featureLayers", () => {
  it("keeps default URL empty and resolves default theme to avalanche", () => {
    const parsed = parseMapStateFromSearchParams("");
    expect(parsed).toEqual(DEFAULT_MAP_VIEW_STATE);
    expect(resolveMapTheme(parsed)).toBe(DEFAULT_MAP_THEME);
    expect(serializeMapStateToSearchParams(DEFAULT_MAP_VIEW_STATE).toString()).toBe("");
    expect(
      serializeMapStateToSearchParams({
        ...DEFAULT_MAP_VIEW_STATE,
        theme: "avalanche",
      }).toString(),
    ).toBe("");
  });

  it("round-trips Norwegian tema query values and omits default avalanche", () => {
    expect(parseThemeParam("sno")).toBe("snow");
    expect(parseThemeParam("vaer")).toBe("weather");
    expect(parseThemeParam("kamera")).toBe("cameras");
    expect(parseThemeParam("ukjent")).toBe("avalanche");
    expect(parseThemeParam(null)).toBe("avalanche");

    expect(serializeThemeParam("avalanche")).toBeNull();
    expect(serializeThemeParam(undefined)).toBeNull();
    expect(serializeThemeParam("snow")).toBe("sno");
    expect(serializeThemeParam("weather")).toBe("vaer");
    expect(serializeThemeParam("cameras")).toBe("kamera");

    for (const [param, expected] of [
      ["sno", "snow"],
      ["vaer", "weather"],
      ["kamera", "cameras"],
    ] as const) {
      const parsed = parseMapStateFromSearchParams(`tema=${param}`);
      expect(parsed.theme).toBe(expected);
      expect(resolveMapTheme(parsed)).toBe(expected);
      expect(serializeMapStateToSearchParams(parsed).get("tema")).toBe(param);
    }
  });

  it("ignores unknown tema values and preserves legacy links unchanged", () => {
    const unknownTema = parseMapStateFromSearchParams(
      "lat=61.3&lng=7.2&z=11&layers=steepness,runout,stations&tema=invalid",
    );
    expect(unknownTema.theme).toBeUndefined();
    expect(resolveMapTheme(unknownTema)).toBe("avalanche");
    expect(unknownTema.layers).toEqual(["steepness", "runout"]);
    expect(unknownTema.featureLayers).toEqual(["stations"]);
    expect(serializeMapStateToSearchParams(unknownTema).get("layers")).toBe(
      "steepness,runout,stations",
    );
    expect(serializeMapStateToSearchParams(unknownTema).has("tema")).toBe(false);
  });

  it("parses and serializes extended featureLayers in canonical order", () => {
    expect(FEATURE_LAYER_ORDER).toEqual([
      "stations",
      "snow",
      "regobs",
      "cameras",
      "roadweather",
    ]);
    expect(isFeatureLayerId("stations")).toBe(true);
    expect(isFeatureLayerId("snow")).toBe(true);
    expect(isFeatureLayerId("regobs")).toBe(true);
    expect(isFeatureLayerId("cameras")).toBe(true);
    expect(isFeatureLayerId("roadweather")).toBe(true);
    expect(isFeatureLayerId("unknown")).toBe(false);

    const parsed = parseMapStateFromSearchParams(
      "layers=roadweather,cameras,invalid,snow,runout,regobs,stations,steepness,snow&tema=sno",
    );
    expect(parsed.layers).toEqual(["steepness", "runout"]);
    expect(parsed.featureLayers).toEqual([
      "stations",
      "snow",
      "regobs",
      "cameras",
      "roadweather",
    ]);
    expect(parsed.theme).toBe("snow");

    const serialized = serializeMapStateToSearchParams(parsed);
    expect(serialized.get("layers")).toBe(
      "steepness,runout,stations,snow,regobs,cameras,roadweather",
    );
    expect(serialized.get("tema")).toBe("sno");
  });
});
