import { describe, expect, it } from "vitest";
import { SOGNDAL_SKI_SPOTS } from "@/config/ski-spots";
import { isWithinBbox } from "@/config/sogndal";
import {
  BASE_SYMBOL_MAP,
  WEATHER_ICON_IDS,
  buildYrForecastUrl,
  degreesToCompass,
  describeWeatherSymbol,
} from "@/lib/weather/symbols";

describe("weather symbols and helpers", () => {
  it("maps every BASE_SYMBOL_MAP key across _day, _night, and _polartwilight to a valid iconId", () => {
    const validIds = new Set<string>(WEATHER_ICON_IDS);
    const suffixes = ["_day", "_night", "_polartwilight"] as const;
    const baseKeys = Object.keys(BASE_SYMBOL_MAP);

    expect(baseKeys).toHaveLength(41);

    for (const baseKey of baseKeys) {
      for (const suffix of suffixes) {
        const result = describeWeatherSymbol(`${baseKey}${suffix}`);
        expect(validIds.has(result.iconId)).toBe(true);
        expect(result.iconId).not.toBe("unknown");
        expect(result.label).toBe(BASE_SYMBOL_MAP[baseKey].label);
      }
    }
  });

  it("translates MET symbol codes to Norwegian labels and SVG iconIds", () => {
    expect(describeWeatherSymbol("snowshowers_day")).toEqual({
      iconId: "snow",
      label: "Snøbyger",
    });
    expect(describeWeatherSymbol("heavysnow_day")).toEqual({
      iconId: "heavy-snow",
      label: "Kraftig snø",
    });
    expect(describeWeatherSymbol("lightsnow_day")).toEqual({
      iconId: "snow",
      label: "Lett snø",
    });
    expect(describeWeatherSymbol("heavyrainshowers_day")).toEqual({
      iconId: "heavy-rain",
      label: "Kraftige regnbyger",
    });
    expect(describeWeatherSymbol("lightsleetshowers_day")).toEqual({
      iconId: "sleet",
      label: "Lette sluddbyger",
    });
    expect(describeWeatherSymbol("lightsnowandthunder_day")).toEqual({
      iconId: "thunder",
      label: "Lett snø og torden",
    });
    expect(describeWeatherSymbol("fog")).toEqual({
      iconId: "fog",
      label: "Tåke",
    });
    expect(describeWeatherSymbol("clearsky_day")).toEqual({
      iconId: "sun",
      label: "Klarvær",
    });
    expect(describeWeatherSymbol("fair_day")).toEqual({
      iconId: "sun-cloud",
      label: "Lettskyet",
    });
    expect(describeWeatherSymbol("partlycloudy_day")).toEqual({
      iconId: "sun-cloud",
      label: "Delvis skyet",
    });
  });

  it("uses moon variants for _night and _polartwilight on clearsky, fair, and partlycloudy", () => {
    for (const suffix of ["_night", "_polartwilight"] as const) {
      expect(describeWeatherSymbol(`clearsky${suffix}`)).toEqual({
        iconId: "moon",
        label: "Klarvær",
      });
      expect(describeWeatherSymbol(`fair${suffix}`)).toEqual({
        iconId: "moon-cloud",
        label: "Lettskyet",
      });
      expect(describeWeatherSymbol(`partlycloudy${suffix}`)).toEqual({
        iconId: "moon-cloud",
        label: "Delvis skyet",
      });
    }
  });

  it("falls back to unknown for invalid, empty, prototype, or nullish symbol codes", () => {
    expect(describeWeatherSymbol("unknown_code")).toEqual({
      iconId: "unknown",
      label: "Ukjent vær",
    });
    expect(describeWeatherSymbol("toString")).toEqual({
      iconId: "unknown",
      label: "Ukjent vær",
    });
    expect(describeWeatherSymbol("   ")).toEqual({
      iconId: "unknown",
      label: "Ukjent vær",
    });
    expect(describeWeatherSymbol("")).toEqual({
      iconId: "unknown",
      label: "Ukjent vær",
    });
    expect(describeWeatherSymbol(null)).toEqual({
      iconId: "unknown",
      label: "Ukjent vær",
    });
    expect(describeWeatherSymbol(undefined)).toEqual({
      iconId: "unknown",
      label: "Ukjent vær",
    });
  });

  it("converts wind degrees to 8-point Norwegian compass directions", () => {
    expect(degreesToCompass(0)).toBe("N");
    expect(degreesToCompass(360)).toBe("N");
    expect(degreesToCompass(45)).toBe("NØ");
    expect(degreesToCompass(90)).toBe("Ø");
    expect(degreesToCompass(135)).toBe("SØ");
    expect(degreesToCompass(180)).toBe("S");
    expect(degreesToCompass(225)).toBe("SV");
    expect(degreesToCompass(270)).toBe("V");
    expect(degreesToCompass(315)).toBe("NV");
    expect(degreesToCompass(-45)).toBe("NV");
    expect(degreesToCompass(null)).toBeNull();
  });

  it("builds Yr forecast URL with 4 decimals", () => {
    expect(buildYrForecastUrl(61.285, 6.993)).toBe(
      "https://www.yr.no/nb/v%C3%A6rvarsel/daglig-tabell/61.2850,6.9930",
    );
  });

  it("keeps all curated Sogndal ski spots inside SOGNDAL_BBOX with unique IDs", () => {
    expect(SOGNDAL_SKI_SPOTS).toHaveLength(7);
    const ids = new Set<string>();
    for (const spot of SOGNDAL_SKI_SPOTS) {
      expect(isWithinBbox(spot.lon, spot.lat)).toBe(true);
      expect(spot.elevationM).toBeGreaterThan(0);
      expect(spot.elevationM).toBeLessThanOrEqual(3000);
      expect(ids.has(spot.id)).toBe(false);
      ids.add(spot.id);
    }
  });
});
