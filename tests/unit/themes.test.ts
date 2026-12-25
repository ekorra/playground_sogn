import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_MAP_THEME,
  THEME_CONFIGS,
  THEME_ORDER,
  getThemeConfig,
  isThemeId,
  resolveMapTheme,
} from "@/config/themes";
import { DESKTOP_MEDIA_QUERY } from "@/hooks/useMediaQuery";
import { ICON_PATHS } from "@/lib/ui/primitives";
import { parseMapStateFromSearchParams } from "@/lib/map-url";

const ROOT = process.cwd();

describe("themes config and desktop shell contracts", () => {
  it("defines the four Spec 12 themes in canonical order with valid icons and Norwegian labels", () => {
    expect(THEME_ORDER).toEqual(["avalanche", "snow", "weather", "cameras"]);
    expect(DEFAULT_MAP_THEME).toBe("avalanche");

    expect(THEME_ORDER.map((id) => THEME_CONFIGS[id].label)).toEqual([
      "Skred",
      "Snø",
      "Vær",
      "Kamera",
    ]);

    for (const id of THEME_ORDER) {
      const config = getThemeConfig(id);
      expect(config.id).toBe(id);
      expect(config.heading.length).toBeGreaterThan(0);
      expect(config.description.length).toBeGreaterThan(0);
      expect(config.icon in ICON_PATHS).toBe(true);
      expect(isThemeId(id)).toBe(true);
    }

    expect(isThemeId("unknown")).toBe(false);
    expect(isThemeId("sno")).toBe(false);
  });

  it("reuses resolveMapTheme from map-url.ts for URL-backed theme resolution", () => {
    expect(resolveMapTheme(parseMapStateFromSearchParams(""))).toBe("avalanche");
    expect(resolveMapTheme(parseMapStateFromSearchParams("tema=sno"))).toBe("snow");
    expect(resolveMapTheme(parseMapStateFromSearchParams("tema=vaer"))).toBe("weather");
    expect(resolveMapTheme(parseMapStateFromSearchParams("tema=kamera"))).toBe(
      "cameras",
    );
    expect(resolveMapTheme(parseMapStateFromSearchParams("tema=invalid"))).toBe(
      "avalanche",
    );
  });

  it("uses the 1024px desktop breakpoint and avoids sub-12px text classes in shell and moved components", () => {
    expect(DESKTOP_MEDIA_QUERY).toBe("(min-width: 1024px)");

    const filesToCheck = [
      "src/components/shell/ThemeNav.tsx",
      "src/components/shell/DesktopShell.tsx",
      "src/components/shell/DayStrip.tsx",
      "src/lib/day-strip.ts",
      "src/hooks/useSelectedDay.ts",
      "src/hooks/useDayStripSnow.ts",
      "src/components/shell/MapControls.tsx",
      "src/components/shell/DesktopMapOverlays.tsx",
      "src/components/shell/MobileShell.tsx",
      "src/components/shell/MobileDialogs.tsx",
      "src/components/shell/MobileKartvalgPanel.tsx",
      "src/components/shell/BottomSheet.tsx",
      "src/components/shell/BottomNav.tsx",
      "src/components/map/LayerControlsSections.tsx",
      "src/components/map/LayerControlPanel.tsx",
      "src/components/map/MapHeader.tsx",
      "src/components/map/MapLegend.tsx",
      "src/components/map/MapAttribution.tsx",
      "src/components/map/Terrain3DControls.tsx",
      "src/components/avalanche/AvalancheForecastCard.tsx",
      "src/components/avalanche/RegobsLayerControls.tsx",
      "src/components/avalanche/RegobsObservationList.tsx",
      "src/components/avalanche/RegobsDetailPanel.tsx",
      "src/components/snow/SnowLayerControls.tsx",
      "src/components/point/PointCard.tsx",
      "src/components/point/PointWeather.tsx",
      "src/components/point/PointSnow.tsx",
      "src/components/point/PointAvalanche.tsx",
      "src/components/weather/SkiSpotBar.tsx",
      "src/components/weather/StationDetail.tsx",
      "src/components/themes/CameraTheme.tsx",
      "src/components/vegvesen/VegvesenWeatherDetailPanel.tsx",
      "src/components/vegvesen/CameraModal.tsx",
      "src/components/AuthStatus.tsx",
    ];

    for (const relPath of filesToCheck) {
      const content = fs.readFileSync(path.join(ROOT, relPath), "utf8");
      expect(
        content,
        `${relPath} should not contain sub-12px Tailwind classes`,
      ).not.toMatch(/text-\[(?:9|10|11)px\]/);
      expect(
        content,
        `${relPath} should use design tokens instead of slate-*`,
      ).not.toMatch(/\b(?:bg|text|border|ring|divide|decoration)-slate-/);
      expect(
        content,
        `${relPath} should use design tokens instead of sky-*`,
      ).not.toMatch(/\b(?:bg|text|border|ring|divide|decoration)-sky-/);
    }
  });
});
