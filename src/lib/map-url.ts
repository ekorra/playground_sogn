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

export type FeatureLayerId = "stations";

export const FEATURE_LAYER_ORDER: readonly FeatureLayerId[] = ["stations"];

export function isFeatureLayerId(value: string): value is FeatureLayerId {
  return value === "stations";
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

  return {
    lat,
    lng,
    zoom,
    basemap,
    layers,
    featureLayers,
    steepnessOpacity,
    runoutOpacity,
  };
}

/**
 * Serialiserer karttilstand til korte, delbare URL-parametere.
 * Utelater verdier som matcher standardtilstand.
 */
export function serializeMapStateToSearchParams(state: MapViewState): URLSearchParams {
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

  return params;
}
