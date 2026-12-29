import {
  DEFAULT_BASEMAP,
  DEFAULT_OVERLAY_OPACITY,
  OVERLAY_ORDER,
  isBasemapId,
  isOverlayLayerId,
  type BasemapId,
  type OverlayLayerId,
} from "@/config/map-layers";
import { SOGNDAL_CENTER } from "@/config/sogndal";
import { clampPitch, normalizeBearing } from "@/lib/map/terrain-3d";
import {
  getTodayEuropeOslo,
  isDateInSeNorgeRange,
  isValidIsoDate,
} from "@/lib/snow/dates";

export type MapThemeId = "avalanche" | "snow" | "weather" | "cameras";

export const DEFAULT_MAP_THEME = "avalanche" as const;

const THEME_TO_URL_PARAM: Readonly<Record<Exclude<MapThemeId, "avalanche">, string>> = {
  snow: "sno",
  weather: "vaer",
  cameras: "kamera",
};

const URL_PARAM_TO_THEME: Readonly<Record<string, MapThemeId>> = {
  sno: "snow",
  vaer: "weather",
  kamera: "cameras",
};

export function parseThemeParam(raw: string | null): MapThemeId {
  if (raw === null) return DEFAULT_MAP_THEME;
  return URL_PARAM_TO_THEME[raw.trim()] ?? DEFAULT_MAP_THEME;
}

export function serializeThemeParam(theme: MapThemeId | undefined): string | null {
  if (!theme || theme === "avalanche") return null;
  return THEME_TO_URL_PARAM[theme];
}

export function resolveMapTheme(state: Pick<MapViewState, "theme">): MapThemeId {
  return state.theme ?? DEFAULT_MAP_THEME;
}

/**
 * Leser og validerer `dag=YYYY-MM-DD` mot gyldig seNorge-intervall.
 * Returnerer `undefined` når verdien mangler, er ugyldig, utenfor område,
 * eller matcher dagens dato (`todayOslo`), slik at standard-URL forblir ren.
 */
export function parseSelectedDayParam(
  raw: string | null,
  todayOslo: string = getTodayEuropeOslo(),
): string | undefined {
  if (raw === null) return undefined;
  const trimmed = raw.trim();
  if (!isValidIsoDate(trimmed)) return undefined;
  if (!isDateInSeNorgeRange(trimmed, todayOslo)) return undefined;
  if (trimmed === todayOslo) return undefined;
  return trimmed;
}

export function serializeSelectedDayParam(
  selectedDay: string | undefined,
  todayOslo: string = getTodayEuropeOslo(),
): string | null {
  if (!selectedDay) return null;
  const trimmed = selectedDay.trim();
  if (!isValidIsoDate(trimmed)) return null;
  if (!isDateInSeNorgeRange(trimmed, todayOslo)) return null;
  if (trimmed === todayOslo) return null;
  return trimmed;
}

export type FeatureLayerId =
  | "stations"
  | "snow"
  | "regobs"
  | "cameras"
  | "roadweather";

export const FEATURE_LAYER_ORDER: readonly FeatureLayerId[] = [
  "stations",
  "snow",
  "regobs",
  "cameras",
  "roadweather",
];

const FEATURE_LAYER_SET: ReadonlySet<string> = new Set(FEATURE_LAYER_ORDER);

export function isFeatureLayerId(value: string): value is FeatureLayerId {
  return FEATURE_LAYER_SET.has(value);
}

/** Uten eget valg i URL eller preferanser gjelder standarden (på med `terreng`, Spec 27). */
export function resolveHillshade(
  state: Pick<MapViewState, "hillshade">,
  defaultOn = false,
): boolean {
  return state.hillshade ?? defaultOn;
}

export interface MapViewState {
  readonly lat: number;
  readonly lng: number;
  readonly zoom: number;
  readonly basemap: BasemapId;
  readonly layers: readonly OverlayLayerId[];
  readonly featureLayers: readonly FeatureLayerId[];
  readonly steepnessOpacity: number;
  readonly runoutOpacity: number;
  readonly terrain3d: boolean;
  readonly pitch: number;
  readonly bearing: number;
  /** Bare satt når brukeren har valgt noe annet enn standarden. */
  readonly hillshade?: boolean;
  readonly theme?: MapThemeId;
  readonly selectedDay?: string;
}

export const DEFAULT_MAP_VIEW_STATE: MapViewState = {
  lat: SOGNDAL_CENTER.lat,
  lng: SOGNDAL_CENTER.lng,
  zoom: SOGNDAL_CENTER.zoom,
  basemap: DEFAULT_BASEMAP,
  layers: [],
  featureLayers: [],
  steepnessOpacity: DEFAULT_OVERLAY_OPACITY,
  runoutOpacity: DEFAULT_OVERLAY_OPACITY,
  terrain3d: false,
  pitch: 0,
  bearing: 0,
};

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function parseOpacity(raw: string | null): number {
  if (raw === null || raw.trim() === "") return DEFAULT_OVERLAY_OPACITY;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return DEFAULT_OVERLAY_OPACITY;
  return clampNumber(parsed, 0, 100);
}

/**
 * Leser og validerer karttilstand fra URLSearchParams eller query-streng.
 * Ugyldige verdier faller tilbake til standardverdi for Sogndal.
 */
export function parseMapStateFromSearchParams(
  input: URLSearchParams | string,
  todayOslo: string = getTodayEuropeOslo(),
): MapViewState {
  const params = typeof input === "string" ? new URLSearchParams(input) : input;

  const rawLat = params.get("lat");
  const parsedLat = rawLat !== null ? Number.parseFloat(rawLat) : Number.NaN;
  const lat = Number.isFinite(parsedLat)
    ? clampNumber(parsedLat, -85, 85)
    : DEFAULT_MAP_VIEW_STATE.lat;

  const rawLng = params.get("lng");
  const parsedLng = rawLng !== null ? Number.parseFloat(rawLng) : Number.NaN;
  const lng = Number.isFinite(parsedLng)
    ? clampNumber(parsedLng, -180, 180)
    : DEFAULT_MAP_VIEW_STATE.lng;

  const rawZoom = params.get("z");
  const parsedZoom = rawZoom !== null ? Number.parseFloat(rawZoom) : Number.NaN;
  const zoom = Number.isFinite(parsedZoom)
    ? clampNumber(parsedZoom, 3, 18)
    : DEFAULT_MAP_VIEW_STATE.zoom;

  const rawBase = params.get("base");
  const basemap: BasemapId =
    rawBase !== null && isBasemapId(rawBase) ? rawBase : DEFAULT_MAP_VIEW_STATE.basemap;

  const rawLayers = params.get("layers");
  const layerSet = new Set<OverlayLayerId>();
  const featureLayerSet = new Set<FeatureLayerId>();
  if (rawLayers) {
    for (const part of rawLayers.split(",")) {
      const trimmed = part.trim();
      if (isOverlayLayerId(trimmed)) {
        layerSet.add(trimmed);
      } else if (isFeatureLayerId(trimmed)) {
        featureLayerSet.add(trimmed);
      }
    }
  }
  const layers = OVERLAY_ORDER.filter((id) => layerSet.has(id));
  const featureLayers = FEATURE_LAYER_ORDER.filter((id) => featureLayerSet.has(id));

  const steepnessOpacity = parseOpacity(params.get("so"));
  const runoutOpacity = parseOpacity(params.get("ro"));

  const raw3d = params.get("3d");
  const terrain3d = raw3d === "1" || raw3d === "true";

  const rawPitch = params.get("p");
  const parsedPitch = rawPitch !== null ? Number.parseFloat(rawPitch) : Number.NaN;
  const pitch = Number.isFinite(parsedPitch)
    ? clampPitch(parsedPitch)
    : DEFAULT_MAP_VIEW_STATE.pitch;

  const rawBearing = params.get("b");
  const parsedBearing = rawBearing !== null ? Number.parseFloat(rawBearing) : Number.NaN;
  const bearing = Number.isFinite(parsedBearing)
    ? normalizeBearing(parsedBearing)
    : DEFAULT_MAP_VIEW_STATE.bearing;

  const rawHillshade = params.get("skygge");
  const hillshadeOn = rawHillshade === "1" || rawHillshade === "true";
  const hillshadeOff = rawHillshade === "0" || rawHillshade === "false";

  const theme = parseThemeParam(params.get("tema"));
  const selectedDay = parseSelectedDayParam(params.get("dag"), todayOslo);

  return {
    lat,
    lng,
    zoom,
    basemap,
    layers,
    featureLayers,
    steepnessOpacity,
    runoutOpacity,
    terrain3d,
    pitch,
    bearing,
    ...(hillshadeOn || hillshadeOff ? { hillshade: hillshadeOn } : {}),
    ...(theme !== DEFAULT_MAP_THEME ? { theme } : {}),
    ...(selectedDay ? { selectedDay } : {}),
  };
}

/**
 * Serialiserer karttilstand til korte, delbare URL-parametere.
 * Utelater verdier som matcher standardtilstand.
 */
export function serializeMapStateToSearchParams(
  state: MapViewState,
  todayOslo: string = getTodayEuropeOslo(),
): URLSearchParams {
  const params = new URLSearchParams();

  if (Math.abs(state.lat - DEFAULT_MAP_VIEW_STATE.lat) >= 0.0001) {
    params.set("lat", state.lat.toFixed(4));
  }
  if (Math.abs(state.lng - DEFAULT_MAP_VIEW_STATE.lng) >= 0.0001) {
    params.set("lng", state.lng.toFixed(4));
  }
  if (Math.abs(state.zoom - DEFAULT_MAP_VIEW_STATE.zoom) >= 0.01) {
    params.set("z", state.zoom.toFixed(2));
  }
  if (state.basemap !== DEFAULT_MAP_VIEW_STATE.basemap) {
    params.set("base", state.basemap);
  }

  const orderedOverlays = OVERLAY_ORDER.filter((id) => state.layers.includes(id));
  const orderedFeatures = FEATURE_LAYER_ORDER.filter((id) =>
    state.featureLayers.includes(id),
  );
  const combinedLayers = [...orderedOverlays, ...orderedFeatures];
  if (combinedLayers.length > 0) {
    params.set("layers", combinedLayers.join(","));
  }

  if (Math.round(state.steepnessOpacity) !== DEFAULT_OVERLAY_OPACITY) {
    params.set("so", String(Math.round(clampNumber(state.steepnessOpacity, 0, 100))));
  }
  if (Math.round(state.runoutOpacity) !== DEFAULT_OVERLAY_OPACITY) {
    params.set("ro", String(Math.round(clampNumber(state.runoutOpacity, 0, 100))));
  }

  if (state.terrain3d) {
    params.set("3d", "1");
  }

  const roundedPitch = Math.round(clampPitch(state.pitch));
  if (roundedPitch > 0) {
    params.set("p", String(roundedPitch));
  }

  const roundedBearing = normalizeBearing(Math.round(normalizeBearing(state.bearing)));
  if (roundedBearing !== 0) {
    params.set("b", String(roundedBearing));
  }

  if (state.hillshade !== undefined) {
    params.set("skygge", state.hillshade ? "1" : "0");
  }

  const tema = serializeThemeParam(state.theme);
  if (tema !== null) {
    params.set("tema", tema);
  }

  const dag = serializeSelectedDayParam(state.selectedDay, todayOslo);
  if (dag !== null) {
    params.set("dag", dag);
  }

  return params;
}
