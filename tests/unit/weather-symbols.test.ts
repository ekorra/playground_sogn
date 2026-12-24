import { describe, expect, it } from "vitest";
import { SOGNDAL_SKI_SPOTS } from "@/config/ski-spots";
import { isWithinBbox } from "@/config/sogndal";
import {
  buildYrForecastUrl,
  degreesToCompass,
  describeWeatherSymbol,
} from "@/lib/weather/symbols";

describe("weather symbols and helpers", () => {
  it("translates MET symbol codes to Norwegian labels and icons", () => {
    expect(describeWeatherSymbol("snowshowers_day")).toEqual({
      icon: "❄️",
      label: "Snøbyger",
    });
    expect(describeWeatherSymbol("clearsky_night")).toEqual({
      icon: "🌙",
      label: "Klarvær",
    });
    expect(describeWeatherSymbol("clearsky_day")).toEqual({
      icon: "☀️",
      label: "Klarvær",
    });
    expect(describeWeatherSymbol("partlycloudy_polartwilight")).toEqual({
      icon: "⛅",
      label: "Delvis skyet",
    });
    expect(describeWeatherSymbol("unknown_code")).toEqual({
      icon: "🌡️",
      label: "Ukjent vær",
    });
    expect(describeWeatherSymbol(null)).toEqual({
      icon: "🌡️",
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
