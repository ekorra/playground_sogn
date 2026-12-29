import {
  DEFAULT_OVERLAY_OPACITY,
  OVERLAY_ORDER,
  isBasemapId,
  isOverlayLayerId,
  type BasemapId,
  type OverlayLayerId,
} from "@/config/map-layers";
import { DEFAULT_SNOW_OPACITY } from "@/config/snow-layers";
import {
  TERRAIN_DEFAULT_ENTRY_PITCH,
  TERRAIN_DEFAULT_EXAGGERATION,
  type TerrainExaggeration,
} from "@/config/terrain";
import {
  DEFAULT_MAP_THEME,
  DEFAULT_MAP_VIEW_STATE,
  FEATURE_LAYER_ORDER,
  parseMapStateFromSearchParams,
  type FeatureLayerId,
  type MapThemeId,
  type MapViewState,
} from "@/lib/map-url";
import type { RegobsCategoryFilter } from "@/types/avalanche";
import type { SnowLayerTheme } from "@/types/snow";

export const MAP_PREFERENCES_STORAGE_KEY = "playground_sogn:preferences:v1";

export type RegobsDaysPreference = 1 | 3 | 7;

const BASEMAPS_FALLBACK: BasemapId = DEFAULT_MAP_VIEW_STATE.basemap;
const THEMES: readonly MapThemeId[] = ["avalanche", "snow", "weather", "cameras"];
const SNOW_THEMES: readonly SnowLayerTheme[] = ["sd", "sdfsw"];
const REGOBS_DAYS: readonly RegobsDaysPreference[] = [1, 3, 7];
const REGOBS_CATEGORIES: readonly RegobsCategoryFilter[] = [
  "all",
  "avalanche_activity",
  "danger_sign",
  "snow_cover",
  "weather",
  "general",
];
const EXAGGERATIONS: readonly TerrainExaggeration[] = [1.0, 1.3];

export interface MapPreferences {
  readonly version: 1;
  readonly updatedAt: string;
  readonly basemap: BasemapId;
  readonly layers: readonly OverlayLayerId[];
  readonly steepnessOpacity: number;
  readonly runoutOpacity: number;
  readonly featureLayers: readonly "stations"[];
  readonly hillshadeEnabled: boolean;
  /** Bevisst avslått. `hillshadeEnabled: false` betyr bare «ikke valgt» (Spec 27). */
  readonly hillshadeOff?: true;
  readonly theme: MapThemeId;
  readonly regobsEnabled: boolean;
  readonly regobsDays: RegobsDaysPreference;
  readonly regobsCategory: RegobsCategoryFilter;
  readonly snowEnabled: boolean;
  readonly snowTheme: SnowLayerTheme;
  readonly snowOpacity: number;
  readonly camerasEnabled: boolean;
  readonly roadWeatherEnabled: boolean;
  readonly terrain3d: boolean;
  readonly terrainExaggeration: TerrainExaggeration;
}

export const DEFAULT_MAP_PREFERENCES: MapPreferences = {
  version: 1,
  updatedAt: "1970-01-01T00:00:00.000Z",
  basemap: BASEMAPS_FALLBACK,
  layers: [],
  steepnessOpacity: DEFAULT_OVERLAY_OPACITY,
  runoutOpacity: DEFAULT_OVERLAY_OPACITY,
  featureLayers: [],
  hillshadeEnabled: false,
  theme: DEFAULT_MAP_THEME,
  regobsEnabled: false,
  regobsDays: 3,
  regobsCategory: "all",
  snowEnabled: false,
  snowTheme: "sd",
  snowOpacity: DEFAULT_SNOW_OPACITY,
  camerasEnabled: false,
  roadWeatherEnabled: false,
  terrain3d: false,
  terrainExaggeration: TERRAIN_DEFAULT_EXAGGERATION,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function pickBool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function pickOpacity(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(100, Math.max(0, Math.round(value)));
}

function pickOneOf<T>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

/**
 * Validerer rå JSON strengt. Returnerer `null` for ikke-objekter/feil `version`,
 * ellers et fullstendig `MapPreferences`-objekt der ugyldige enkeltfelt faller
 * tilbake til standardverdi og ukjente felt strippes.
 */
export function sanitizeMapPreferences(raw: unknown): MapPreferences | null {
  if (!isRecord(raw) || raw.version !== 1) return null;
  const d = DEFAULT_MAP_PREFERENCES;

  const layerInput = Array.isArray(raw.layers) ? raw.layers : [];
  const layerSet = new Set<OverlayLayerId>();
  for (const item of layerInput) {
    if (typeof item === "string" && isOverlayLayerId(item)) layerSet.add(item);
  }
  const featureInput = Array.isArray(raw.featureLayers) ? raw.featureLayers : [];
  const stations = featureInput.includes("stations");

  const rawUpdatedAt = raw.updatedAt;
  const updatedAt =
    typeof rawUpdatedAt === "string" && !Number.isNaN(Date.parse(rawUpdatedAt))
      ? rawUpdatedAt
      : d.updatedAt;

  return {
    version: 1,
    updatedAt,
    basemap:
      typeof raw.basemap === "string" && isBasemapId(raw.basemap)
        ? raw.basemap
        : d.basemap,
    layers: OVERLAY_ORDER.filter((id) => layerSet.has(id)),
    steepnessOpacity: pickOpacity(raw.steepnessOpacity, d.steepnessOpacity),
    runoutOpacity: pickOpacity(raw.runoutOpacity, d.runoutOpacity),
    featureLayers: stations ? ["stations"] : [],
    hillshadeEnabled: pickBool(raw.hillshadeEnabled, d.hillshadeEnabled),
    ...(raw.hillshadeOff === true ? { hillshadeOff: true as const } : {}),
    theme: pickOneOf(raw.theme, THEMES, d.theme),
    regobsEnabled: pickBool(raw.regobsEnabled, d.regobsEnabled),
    regobsDays: pickOneOf(raw.regobsDays, REGOBS_DAYS, d.regobsDays),
    regobsCategory: pickOneOf(raw.regobsCategory, REGOBS_CATEGORIES, d.regobsCategory),
    snowEnabled: pickBool(raw.snowEnabled, d.snowEnabled),
    snowTheme: pickOneOf(raw.snowTheme, SNOW_THEMES, d.snowTheme),
    snowOpacity: pickOpacity(raw.snowOpacity, d.snowOpacity),
    camerasEnabled: pickBool(raw.camerasEnabled, d.camerasEnabled),
    roadWeatherEnabled: pickBool(raw.roadWeatherEnabled, d.roadWeatherEnabled),
    terrain3d: pickBool(raw.terrain3d, d.terrain3d),
    terrainExaggeration: pickOneOf(
      raw.terrainExaggeration,
      EXAGGERATIONS,
      d.terrainExaggeration,
    ),
  };
}

function defaultStorage(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadMapPreferences(
  storage?: Pick<Storage, "getItem">,
): MapPreferences | null {
  try {
    const target = storage ?? defaultStorage();
    if (!target) return null;
    const raw = target.getItem(MAP_PREFERENCES_STORAGE_KEY);
    if (!raw) return null;
    return sanitizeMapPreferences(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveMapPreferences(
  prefs: MapPreferences,
  storage?: Pick<Storage, "setItem">,
): boolean {
  try {
    const target = storage ?? defaultStorage();
    if (!target) return false;
    target.setItem(MAP_PREFERENCES_STORAGE_KEY, JSON.stringify(prefs));
    return true;
  } catch {
    return false;
  }
}

export interface ExtractPreferencesInput {
  readonly viewState: MapViewState;
  readonly snowTheme: SnowLayerTheme;
  readonly snowOpacity: number;
  readonly regobsDays: number;
  readonly regobsCategory: RegobsCategoryFilter;
  readonly terrainExaggeration: TerrainExaggeration;
}

export function extractMapPreferences(
  input: ExtractPreferencesInput,
  now: Date = new Date(),
): MapPreferences {
  const { viewState: v } = input;
  const has = (id: FeatureLayerId) => v.featureLayers.includes(id);
  return {
    version: 1,
    updatedAt: now.toISOString(),
    basemap: v.basemap,
    layers: OVERLAY_ORDER.filter((id) => v.layers.includes(id)),
    steepnessOpacity: pickOpacity(v.steepnessOpacity, DEFAULT_OVERLAY_OPACITY),
    runoutOpacity: pickOpacity(v.runoutOpacity, DEFAULT_OVERLAY_OPACITY),
    featureLayers: has("stations") ? ["stations"] : [],
    hillshadeEnabled: Boolean(v.hillshade),
    ...(v.hillshade === false ? { hillshadeOff: true as const } : {}),
    theme: v.theme ?? DEFAULT_MAP_THEME,
    regobsEnabled: has("regobs"),
    regobsDays: pickOneOf(input.regobsDays, REGOBS_DAYS, DEFAULT_MAP_PREFERENCES.regobsDays),
    regobsCategory: pickOneOf(input.regobsCategory, REGOBS_CATEGORIES, "all"),
    snowEnabled: has("snow"),
    snowTheme: pickOneOf(input.snowTheme, SNOW_THEMES, "sd"),
    snowOpacity: pickOpacity(input.snowOpacity, DEFAULT_SNOW_OPACITY),
    camerasEnabled: has("cameras"),
    roadWeatherEnabled: has("roadweather"),
    terrain3d: v.terrain3d,
    terrainExaggeration: pickOneOf(
      input.terrainExaggeration,
      EXAGGERATIONS,
      TERRAIN_DEFAULT_EXAGGERATION,
    ),
  };
}

/** Stabil streng uten `updatedAt` til å oppdage faktiske endringer. */
export function serializePreferencesSnapshot(prefs: MapPreferences): string {
  const { updatedAt: _updatedAt, ...rest } = prefs;
  void _updatedAt;
  return JSON.stringify(rest);
}

export interface MergedMapPreferences {
  readonly viewState: MapViewState;
  readonly snowTheme: SnowLayerTheme;
  readonly snowOpacity: number;
  readonly regobsDays: RegobsDaysPreference;
  readonly regobsCategory: RegobsCategoryFilter;
  readonly terrainExaggeration: TerrainExaggeration;
  readonly hasExplicitUrlPreferenceOverrides: boolean;
}

const PREFERENCE_URL_PARAMS = ["base", "layers", "so", "ro", "tema", "3d", "skygge"];

/**
 * Slår sammen URL og lagrede preferanser per felt. Eksplisitte URL-parametere
 * vinner alltid; manglende parametere arves fra `prefs`. Kamera, `dag`, pitch og
 * bearing kommer alltid fra URL (eller standard). Snøkartet slås kun på av URL-en,
 * aldri av `prefs.snowEnabled` (task-058).
 */
export function mergeUrlWithPreferences(
  search: string | URLSearchParams,
  prefs: MapPreferences | null,
  todayOslo?: string,
): MergedMapPreferences {
  const params = typeof search === "string" ? new URLSearchParams(search) : search;
  const fromUrl = parseMapStateFromSearchParams(params, todayOslo);
  const hasExplicitUrlPreferenceOverrides = PREFERENCE_URL_PARAMS.some((p) =>
    params.has(p),
  );

  if (!prefs) {
    return {
      viewState: fromUrl,
      snowTheme: DEFAULT_MAP_PREFERENCES.snowTheme,
      snowOpacity: DEFAULT_MAP_PREFERENCES.snowOpacity,
      regobsDays: DEFAULT_MAP_PREFERENCES.regobsDays,
      regobsCategory: DEFAULT_MAP_PREFERENCES.regobsCategory,
      terrainExaggeration: DEFAULT_MAP_PREFERENCES.terrainExaggeration,
      hasExplicitUrlPreferenceOverrides,
    };
  }

  const prefFeatureLayers: FeatureLayerId[] = FEATURE_LAYER_ORDER.filter((id) => {
    switch (id) {
      case "stations":
        return prefs.featureLayers.includes("stations");
      case "snow":
        // Snøkartet er tregt å laste og hentes aldri fra lagrede valg (task-058).
        return false;
      case "regobs":
        return prefs.regobsEnabled;
      case "cameras":
        return prefs.camerasEnabled;
      case "roadweather":
        return prefs.roadWeatherEnabled;
    }
  });

  const terrain3d = params.has("3d") ? fromUrl.terrain3d : prefs.terrain3d;
  const savedHillshade = prefs.hillshadeEnabled || (prefs.hillshadeOff ? false : undefined);
  const hillshade = params.has("skygge") ? fromUrl.hillshade : savedHillshade;
  const theme: MapThemeId = params.has("tema")
    ? (fromUrl.theme ?? DEFAULT_MAP_THEME)
    : prefs.theme;

  // Når 3D kommer fra preferanser uten eksplisitt `p=` må kartet starte tilkippet.
  const pitch =
    terrain3d && !params.has("3d") && !params.has("p") && fromUrl.pitch <= 0
      ? TERRAIN_DEFAULT_ENTRY_PITCH
      : fromUrl.pitch;

  const viewState: MapViewState = {
    lat: fromUrl.lat,
    lng: fromUrl.lng,
    zoom: fromUrl.zoom,
    basemap: params.has("base") ? fromUrl.basemap : prefs.basemap,
    layers: params.has("layers") ? fromUrl.layers : prefs.layers,
    featureLayers: params.has("layers") ? fromUrl.featureLayers : prefFeatureLayers,
    steepnessOpacity: params.has("so") ? fromUrl.steepnessOpacity : prefs.steepnessOpacity,
    runoutOpacity: params.has("ro") ? fromUrl.runoutOpacity : prefs.runoutOpacity,
    terrain3d,
    pitch,
    bearing: fromUrl.bearing,
    ...(hillshade !== undefined ? { hillshade } : {}),
    ...(theme !== DEFAULT_MAP_THEME ? { theme } : {}),
    ...(fromUrl.selectedDay ? { selectedDay: fromUrl.selectedDay } : {}),
  };

  return {
    viewState,
    snowTheme: prefs.snowTheme,
    snowOpacity: prefs.snowOpacity,
    regobsDays: prefs.regobsDays,
    regobsCategory: prefs.regobsCategory,
    terrainExaggeration: prefs.terrainExaggeration,
    hasExplicitUrlPreferenceOverrides,
  };
}
