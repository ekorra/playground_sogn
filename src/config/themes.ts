import {
  DEFAULT_MAP_THEME,
  resolveMapTheme,
  type MapThemeId,
} from "@/lib/map-url";
import type { IconName } from "@/lib/ui/primitives";

export { DEFAULT_MAP_THEME, resolveMapTheme };
export type { MapThemeId };
export type ThemeId = MapThemeId;

export interface ThemeConfig {
  readonly id: MapThemeId;
  readonly label: string;
  readonly heading: string;
  readonly icon: IconName;
  readonly description: string;
}

export const THEME_ORDER: readonly MapThemeId[] = [
  "avalanche",
  "snow",
  "weather",
  "cameras",
];

/**
 * Temakonfigurasjon for web- og mobilskall (Spec 12).
 * Rekkefølge og navn deles mellom temameny, paneloverskrift og URL (`tema`).
 */
export const THEME_CONFIGS: Readonly<Record<MapThemeId, ThemeConfig>> = {
  avalanche: {
    id: "avalanche",
    label: "Skred",
    heading: "Skred",
    icon: "avalanche",
    description: "Skredvarsel, bratthet, utløpssoner og Regobs-observasjoner",
  },
  snow: {
    id: "snow",
    label: "Snø",
    heading: "Snø",
    icon: "snow",
    description: "Snøkart, nysnø og historikk fra NVE seNorge",
  },
  weather: {
    id: "weather",
    label: "Vær",
    heading: "Vær",
    icon: "weather",
    description: "Værvarsel for topper og skisteder samt Frost-målestasjoner",
  },
  cameras: {
    id: "cameras",
    label: "Kamera",
    heading: "Kamera",
    icon: "cameras",
    description: "Webkameraer fra Statens vegvesen, lokale anlegg og vegvær",
  },
};

const THEME_ID_SET: ReadonlySet<string> = new Set(THEME_ORDER);

export function isThemeId(value: string): value is MapThemeId {
  return THEME_ID_SET.has(value);
}

export function getThemeConfig(id: MapThemeId): ThemeConfig {
  return THEME_CONFIGS[id];
}
