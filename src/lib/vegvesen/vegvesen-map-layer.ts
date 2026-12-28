import type maplibregl from "maplibre-gl";
import {
  LOCAL_CAMERA_MARKER_COLOR,
  LOCAL_CAMERA_MARKER_STROKE,
} from "@/config/local-cameras";
import { CAMERA_FRESHNESS_META } from "@/config/vegvesen";
import type { CameraFeature } from "@/types/cameras";
import type {
  VegvesenCamerasResponse,
  VegvesenWeatherFeature,
  VegvesenWeatherResponse,
} from "@/types/vegvesen";

export const VEGVESEN_CAMERAS_SOURCE_ID = "vegvesen-cameras-source";
export const VEGVESEN_CAMERAS_CLUSTER_LAYER_ID = "vegvesen-cameras-clusters-layer";
export const VEGVESEN_CAMERAS_CLUSTER_COUNT_LAYER_ID =
  "vegvesen-cameras-cluster-count-layer";
export const VEGVESEN_CAMERAS_SELECTED_LAYER_ID = "vegvesen-cameras-selected-layer";
export const VEGVESEN_CAMERAS_POINT_LAYER_ID = "vegvesen-cameras-points-layer";
export const VEGVESEN_CAMERAS_ICON_LAYER_ID = "vegvesen-cameras-icon-layer";

export const VEGVESEN_WEATHER_SOURCE_ID = "vegvesen-weather-source";
export const VEGVESEN_WEATHER_CLUSTER_LAYER_ID = "vegvesen-weather-clusters-layer";
export const VEGVESEN_WEATHER_CLUSTER_COUNT_LAYER_ID =
  "vegvesen-weather-cluster-count-layer";
export const VEGVESEN_WEATHER_SELECTED_LAYER_ID = "vegvesen-weather-selected-layer";
export const VEGVESEN_WEATHER_POINT_LAYER_ID = "vegvesen-weather-points-layer";

const CAMERA_ICON_ID = "vegvesen-camera-icon";

const CAMERA_LAYER_IDS = [
  VEGVESEN_CAMERAS_CLUSTER_LAYER_ID,
  VEGVESEN_CAMERAS_CLUSTER_COUNT_LAYER_ID,
  VEGVESEN_CAMERAS_SELECTED_LAYER_ID,
  VEGVESEN_CAMERAS_POINT_LAYER_ID,
  VEGVESEN_CAMERAS_ICON_LAYER_ID,
] as const;

const WEATHER_LAYER_IDS = [
  VEGVESEN_WEATHER_CLUSTER_LAYER_ID,
  VEGVESEN_WEATHER_CLUSTER_COUNT_LAYER_ID,
  VEGVESEN_WEATHER_SELECTED_LAYER_ID,
  VEGVESEN_WEATHER_POINT_LAYER_ID,
] as const;

const ALL_VEGVESEN_LAYER_IDS = [...WEATHER_LAYER_IDS, ...CAMERA_LAYER_IDS] as const;

export function getFirstVegvesenLayerId(map: maplibregl.Map): string | undefined {
  return ALL_VEGVESEN_LAYER_IDS.find((id) => Boolean(map.getLayer(id)));
}

type GeoJsonDataInput = Parameters<maplibregl.GeoJSONSource["setData"]>[0];

const EMPTY_COLLECTION: GeoJsonDataInput = {
  type: "FeatureCollection",
  features: [],
};

function isGeoJsonSource(
  source: maplibregl.Source | undefined,
): source is maplibregl.GeoJSONSource {
  return source !== undefined && "setData" in source && typeof source.setData === "function";
}

function ensureCameraIconImage(map: maplibregl.Map): boolean {
  if (map.hasImage(CAMERA_ICON_ID)) return true;
  if (typeof document === "undefined") return false;

  try {
    const size = 28;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;

    // Hvit kamera-silhuett med mørk kontrastkant for god lesbarhet på fargede punkter
    ctx.clearRect(0, 0, size, size);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    // Kamerahus + søker
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(4, 9, 20, 13, 3);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(9, 9);
    ctx.lineTo(11, 6);
    ctx.lineTo(17, 6);
    ctx.lineTo(19, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.roundRect(5, 10, 18, 11, 2.5);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(10, 10);
    ctx.lineTo(11.5, 7);
    ctx.lineTo(16.5, 7);
    ctx.lineTo(18, 10);
    ctx.closePath();
    ctx.fill();

    // Linse
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(14, 15.5, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.arc(14, 15.5, 1.8, 0, Math.PI * 2);
    ctx.fill();

    const imageData = ctx.getImageData(0, 0, size, size);
    map.addImage(CAMERA_ICON_ID, {
      width: size,
      height: size,
      data: new Uint8Array(imageData.data),
    });
    return true;
  } catch {
    return false;
  }
}

function toCamerasGeoJson(
  data: readonly CameraFeature[] | VegvesenCamerasResponse | null,
): GeoJsonDataInput {
  if (!data) return EMPTY_COLLECTION;
  const features: readonly CameraFeature[] = "features" in data ? data.features : data;
  return {
    type: "FeatureCollection",
    features: features.map((feature) => ({
      type: "Feature" as const,
      geometry: {
        type: "Point" as const,
        coordinates: [feature.geometry.coordinates[0], feature.geometry.coordinates[1]],
      },
      properties: {
        cameraId: feature.properties.id,
        name: feature.properties.name,
        provider: feature.properties.provider,
        freshness: feature.properties.freshness,
        status: feature.properties.status,
      },
    })),
  };
}

function toWeatherGeoJson(data: VegvesenWeatherResponse | null): GeoJsonDataInput {
  if (!data) return EMPTY_COLLECTION;
  return {
    type: "FeatureCollection",
    features: data.features.map((feature) => ({
      type: "Feature" as const,
      geometry: {
        type: "Point" as const,
        coordinates: [feature.geometry.coordinates[0], feature.geometry.coordinates[1]],
      },
      properties: {
        stationId: feature.properties.id,
        name: feature.properties.name,
        freshness: feature.properties.freshness,
        airTemperatureC: feature.properties.airTemperatureC,
        tempBucket:
          feature.properties.freshness === "stale" ||
          feature.properties.airTemperatureC === null
            ? "muted"
            : feature.properties.airTemperatureC < 0
              ? "cold"
              : feature.properties.airTemperatureC <= 2
                ? "freezing"
                : "mild",
      },
    })),
  };
}

function ensureCameraLayers(
  map: maplibregl.Map,
  data: readonly CameraFeature[] | VegvesenCamerasResponse | null,
) {
  if (!map.getSource(VEGVESEN_CAMERAS_SOURCE_ID)) {
    map.addSource(VEGVESEN_CAMERAS_SOURCE_ID, {
      type: "geojson",
      data: toCamerasGeoJson(data),
      cluster: true,
      clusterMaxZoom: 12,
      clusterRadius: 38,
    });
  }

  if (!map.getLayer(VEGVESEN_CAMERAS_CLUSTER_LAYER_ID)) {
    map.addLayer({
      id: VEGVESEN_CAMERAS_CLUSTER_LAYER_ID,
      type: "circle",
      source: VEGVESEN_CAMERAS_SOURCE_ID,
      filter: ["has", "point_count"],
      paint: {
        "circle-color": "#0f766e",
        "circle-radius": ["step", ["get", "point_count"], 15, 5, 19, 15, 23],
        "circle-stroke-width": 2.5,
        "circle-stroke-color": "#0f172a",
        "circle-opacity": 0.94,
      },
    });
  }

  const hasGlyphs = Boolean(map.getStyle()?.glyphs);
  if (hasGlyphs && !map.getLayer(VEGVESEN_CAMERAS_CLUSTER_COUNT_LAYER_ID)) {
    map.addLayer({
      id: VEGVESEN_CAMERAS_CLUSTER_COUNT_LAYER_ID,
      type: "symbol",
      source: VEGVESEN_CAMERAS_SOURCE_ID,
      filter: ["has", "point_count"],
      layout: {
        "text-field": ["get", "point_count_abbreviated"],
        "text-size": 12,
      },
      paint: {
        "text-color": "#f8fafc",
      },
    });
  }

  if (!map.getLayer(VEGVESEN_CAMERAS_SELECTED_LAYER_ID)) {
    map.addLayer({
      id: VEGVESEN_CAMERAS_SELECTED_LAYER_ID,
      type: "circle",
      source: VEGVESEN_CAMERAS_SOURCE_ID,
      filter: ["==", ["get", "cameraId"], ""],
      paint: {
        "circle-radius": 18,
        "circle-color": "rgba(16, 185, 129, 0.25)",
        "circle-stroke-width": 2.5,
        "circle-stroke-color": "#34d399",
      },
    });
  }

  if (!map.getLayer(VEGVESEN_CAMERAS_POINT_LAYER_ID)) {
    map.addLayer({
      id: VEGVESEN_CAMERAS_POINT_LAYER_ID,
      type: "circle",
      source: VEGVESEN_CAMERAS_SOURCE_ID,
      filter: ["!", ["has", "point_count"]],
      paint: {
        "circle-radius": 12,
        "circle-color": [
          "case",
          ["==", ["get", "provider"], "local"],
          LOCAL_CAMERA_MARKER_COLOR,
          [
            "match",
            ["get", "freshness"],
            "fresh",
            CAMERA_FRESHNESS_META.fresh.colorHex,
            "stale",
            CAMERA_FRESHNESS_META.stale.colorHex,
            "unavailable",
            CAMERA_FRESHNESS_META.unavailable.colorHex,
            "unknown",
            CAMERA_FRESHNESS_META.unknown.colorHex,
            CAMERA_FRESHNESS_META.unknown.colorHex,
          ],
        ],
        "circle-stroke-width": 2.2,
        "circle-stroke-color": [
          "case",
          ["==", ["get", "provider"], "local"],
          LOCAL_CAMERA_MARKER_STROKE,
          [
            "match",
            ["get", "freshness"],
            "unavailable",
            "#f43f5e",
            "#0f172a",
          ],
        ],
      },
    });
  }

  const iconReady = ensureCameraIconImage(map);
  if (iconReady && !map.getLayer(VEGVESEN_CAMERAS_ICON_LAYER_ID)) {
    map.addLayer({
      id: VEGVESEN_CAMERAS_ICON_LAYER_ID,
      type: "symbol",
      source: VEGVESEN_CAMERAS_SOURCE_ID,
      filter: ["!", ["has", "point_count"]],
      layout: {
        "icon-image": CAMERA_ICON_ID,
        "icon-size": 0.62,
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
      },
    });
  }
}

function ensureWeatherLayers(map: maplibregl.Map, data: VegvesenWeatherResponse | null) {
  if (!map.getSource(VEGVESEN_WEATHER_SOURCE_ID)) {
    map.addSource(VEGVESEN_WEATHER_SOURCE_ID, {
      type: "geojson",
      data: toWeatherGeoJson(data),
      cluster: true,
      clusterMaxZoom: 11,
      clusterRadius: 36,
    });
  }

  if (!map.getLayer(VEGVESEN_WEATHER_CLUSTER_LAYER_ID)) {
    map.addLayer({
      id: VEGVESEN_WEATHER_CLUSTER_LAYER_ID,
      type: "circle",
      source: VEGVESEN_WEATHER_SOURCE_ID,
      filter: ["has", "point_count"],
      paint: {
        "circle-color": "#0284c7",
        "circle-radius": ["step", ["get", "point_count"], 13, 5, 17, 15, 21],
        "circle-stroke-width": 2,
        "circle-stroke-color": "#0f172a",
        "circle-opacity": 0.92,
      },
    });
  }

  const hasGlyphs = Boolean(map.getStyle()?.glyphs);
  if (hasGlyphs && !map.getLayer(VEGVESEN_WEATHER_CLUSTER_COUNT_LAYER_ID)) {
    map.addLayer({
      id: VEGVESEN_WEATHER_CLUSTER_COUNT_LAYER_ID,
      type: "symbol",
      source: VEGVESEN_WEATHER_SOURCE_ID,
      filter: ["has", "point_count"],
      layout: {
        "text-field": ["get", "point_count_abbreviated"],
        "text-size": 12,
      },
      paint: {
        "text-color": "#f8fafc",
      },
    });
  }

  if (!map.getLayer(VEGVESEN_WEATHER_SELECTED_LAYER_ID)) {
    map.addLayer({
      id: VEGVESEN_WEATHER_SELECTED_LAYER_ID,
      type: "circle",
      source: VEGVESEN_WEATHER_SOURCE_ID,
      filter: ["==", ["get", "stationId"], ""],
      paint: {
        "circle-radius": 15,
        "circle-color": "rgba(56, 189, 248, 0.25)",
        "circle-stroke-width": 2.5,
        "circle-stroke-color": "#38bdf8",
      },
    });
  }

  if (!map.getLayer(VEGVESEN_WEATHER_POINT_LAYER_ID)) {
    map.addLayer({
      id: VEGVESEN_WEATHER_POINT_LAYER_ID,
      type: "circle",
      source: VEGVESEN_WEATHER_SOURCE_ID,
      filter: ["!", ["has", "point_count"]],
      paint: {
        "circle-radius": 9,
        "circle-color": [
          "match",
          ["get", "tempBucket"],
          "cold",
          "#38bdf8",
          "freezing",
          "#f59e0b",
          "mild",
          "#22c55e",
          "#94a3b8",
        ],
        "circle-stroke-width": 2.2,
        "circle-stroke-color": "#0f172a",
      },
    });
  }
}

/**
 * Synkroniserer Vegvesen-kamera GeoJSON-lag, clustering, synlighet og valgt markering.
 */
export function syncVegvesenCamerasLayer(
  map: maplibregl.Map,
  data: readonly CameraFeature[] | VegvesenCamerasResponse | null,
  visible: boolean,
  selectedCameraId: string | null,
): void {
  ensureCameraLayers(map, data);

  const source = map.getSource(VEGVESEN_CAMERAS_SOURCE_ID);
  if (isGeoJsonSource(source)) {
    source.setData(toCamerasGeoJson(data));
  }

  const visibility = visible ? "visible" : "none";
  for (const layerId of CAMERA_LAYER_IDS) {
    if (map.getLayer(layerId)) {
      map.setLayoutProperty(layerId, "visibility", visibility);
    }
  }

  if (map.getLayer(VEGVESEN_CAMERAS_SELECTED_LAYER_ID)) {
    map.setFilter(VEGVESEN_CAMERAS_SELECTED_LAYER_ID, [
      "==",
      ["get", "cameraId"],
      selectedCameraId ?? "",
    ]);
  }
}

/**
 * Synkroniserer Vegvesen-værstasjoner GeoJSON-lag, clustering, synlighet og valgt markering.
 */
export function syncVegvesenWeatherLayer(
  map: maplibregl.Map,
  data: VegvesenWeatherResponse | null,
  visible: boolean,
  selectedStationId: string | null,
): void {
  ensureWeatherLayers(map, data);

  const source = map.getSource(VEGVESEN_WEATHER_SOURCE_ID);
  if (isGeoJsonSource(source)) {
    source.setData(toWeatherGeoJson(data));
  }

  const visibility = visible ? "visible" : "none";
  for (const layerId of WEATHER_LAYER_IDS) {
    if (map.getLayer(layerId)) {
      map.setLayoutProperty(layerId, "visibility", visibility);
    }
  }

  if (map.getLayer(VEGVESEN_WEATHER_SELECTED_LAYER_ID)) {
    map.setFilter(VEGVESEN_WEATHER_SELECTED_LAYER_ID, [
      "==",
      ["get", "stationId"],
      selectedStationId ?? "",
    ]);
  }
}

/**
 * Binder klikk- og pekerinteraksjoner for kameraer og kameraclustere.
 */
export function bindVegvesenCamerasInteractions(
  map: maplibregl.Map,
  getFeatures: () => readonly CameraFeature[],
  onSelect: (feature: CameraFeature) => void,
  /** Sann mens kartklikk tilhører et annet verktøy, for eksempel rutetegning. */
  isDisabled: () => boolean = () => false,
): () => void {
  const handlePointClick = (event: maplibregl.MapLayerMouseEvent) => {
    if (isDisabled()) return;
    const clicked = event.features?.[0];
    const cameraId = clicked?.properties?.cameraId;
    if (typeof cameraId !== "string" || !cameraId) return;

    const fullFeature = getFeatures().find((item) => item.properties.id === cameraId);
    if (fullFeature) {
      onSelect(fullFeature);
    }
  };

  const handleClusterClick = (event: maplibregl.MapLayerMouseEvent) => {
    if (isDisabled()) return;
    const clusterFeature = event.features?.[0];
    const rawClusterId = clusterFeature?.properties?.cluster_id;
    const clusterId = typeof rawClusterId === "number" ? rawClusterId : Number.NaN;
    if (!Number.isFinite(clusterId)) return;
    if (!clusterFeature || clusterFeature.geometry.type !== "Point") return;

    const source = map.getSource(VEGVESEN_CAMERAS_SOURCE_ID);
    if (!isGeoJsonSource(source)) return;

    const [lng, lat] = clusterFeature.geometry.coordinates;
    source
      .getClusterExpansionZoom(clusterId)
      .then((zoom) => {
        map.easeTo({
          center: [lng, lat],
          zoom,
          duration: 450,
        });
      })
      .catch(() => {
        // Ignorer dersom kilden eller kartet ble avmontert under animasjon
      });
  };

  const handleMouseEnter = () => {
    if (isDisabled()) return;
    map.getCanvas().style.cursor = "pointer";
  };

  const handleMouseLeave = () => {
    map.getCanvas().style.cursor = "";
  };

  map.on("click", VEGVESEN_CAMERAS_POINT_LAYER_ID, handlePointClick);
  map.on("click", VEGVESEN_CAMERAS_ICON_LAYER_ID, handlePointClick);
  map.on("click", VEGVESEN_CAMERAS_CLUSTER_LAYER_ID, handleClusterClick);
  map.on("mouseenter", VEGVESEN_CAMERAS_POINT_LAYER_ID, handleMouseEnter);
  map.on("mouseleave", VEGVESEN_CAMERAS_POINT_LAYER_ID, handleMouseLeave);
  map.on("mouseenter", VEGVESEN_CAMERAS_ICON_LAYER_ID, handleMouseEnter);
  map.on("mouseleave", VEGVESEN_CAMERAS_ICON_LAYER_ID, handleMouseLeave);
  map.on("mouseenter", VEGVESEN_CAMERAS_CLUSTER_LAYER_ID, handleMouseEnter);
  map.on("mouseleave", VEGVESEN_CAMERAS_CLUSTER_LAYER_ID, handleMouseLeave);

  return () => {
    map.off("click", VEGVESEN_CAMERAS_POINT_LAYER_ID, handlePointClick);
    map.off("click", VEGVESEN_CAMERAS_ICON_LAYER_ID, handlePointClick);
    map.off("click", VEGVESEN_CAMERAS_CLUSTER_LAYER_ID, handleClusterClick);
    map.off("mouseenter", VEGVESEN_CAMERAS_POINT_LAYER_ID, handleMouseEnter);
    map.off("mouseleave", VEGVESEN_CAMERAS_POINT_LAYER_ID, handleMouseLeave);
    map.off("mouseenter", VEGVESEN_CAMERAS_ICON_LAYER_ID, handleMouseEnter);
    map.off("mouseleave", VEGVESEN_CAMERAS_ICON_LAYER_ID, handleMouseLeave);
    map.off("mouseenter", VEGVESEN_CAMERAS_CLUSTER_LAYER_ID, handleMouseEnter);
    map.off("mouseleave", VEGVESEN_CAMERAS_CLUSTER_LAYER_ID, handleMouseLeave);
  };
}

/**
 * Binder klikk- og pekerinteraksjoner for vegværstasjoner og værclustere.
 */
export function bindVegvesenWeatherInteractions(
  map: maplibregl.Map,
  getFeatures: () => readonly VegvesenWeatherFeature[],
  onSelect: (feature: VegvesenWeatherFeature) => void,
  /** Sann mens kartklikk tilhører et annet verktøy, for eksempel rutetegning. */
  isDisabled: () => boolean = () => false,
): () => void {
  const handlePointClick = (event: maplibregl.MapLayerMouseEvent) => {
    if (isDisabled()) return;
    const clicked = event.features?.[0];
    const stationId = clicked?.properties?.stationId;
    if (typeof stationId !== "string" || !stationId) return;

    const fullFeature = getFeatures().find((item) => item.properties.id === stationId);
    if (fullFeature) {
      onSelect(fullFeature);
    }
  };

  const handleClusterClick = (event: maplibregl.MapLayerMouseEvent) => {
    if (isDisabled()) return;
    const clusterFeature = event.features?.[0];
    const rawClusterId = clusterFeature?.properties?.cluster_id;
    const clusterId = typeof rawClusterId === "number" ? rawClusterId : Number.NaN;
    if (!Number.isFinite(clusterId)) return;
    if (!clusterFeature || clusterFeature.geometry.type !== "Point") return;

    const source = map.getSource(VEGVESEN_WEATHER_SOURCE_ID);
    if (!isGeoJsonSource(source)) return;

    const [lng, lat] = clusterFeature.geometry.coordinates;
    source
      .getClusterExpansionZoom(clusterId)
      .then((zoom) => {
        map.easeTo({
          center: [lng, lat],
          zoom,
          duration: 450,
        });
      })
      .catch(() => {
        // Ignorer dersom kilden eller kartet ble avmontert under animasjon
      });
  };

  const handleMouseEnter = () => {
    if (isDisabled()) return;
    map.getCanvas().style.cursor = "pointer";
  };

  const handleMouseLeave = () => {
    map.getCanvas().style.cursor = "";
  };

  map.on("click", VEGVESEN_WEATHER_POINT_LAYER_ID, handlePointClick);
  map.on("click", VEGVESEN_WEATHER_CLUSTER_LAYER_ID, handleClusterClick);
  map.on("mouseenter", VEGVESEN_WEATHER_POINT_LAYER_ID, handleMouseEnter);
  map.on("mouseleave", VEGVESEN_WEATHER_POINT_LAYER_ID, handleMouseLeave);
  map.on("mouseenter", VEGVESEN_WEATHER_CLUSTER_LAYER_ID, handleMouseEnter);
  map.on("mouseleave", VEGVESEN_WEATHER_CLUSTER_LAYER_ID, handleMouseLeave);

  return () => {
    map.off("click", VEGVESEN_WEATHER_POINT_LAYER_ID, handlePointClick);
    map.off("click", VEGVESEN_WEATHER_CLUSTER_LAYER_ID, handleClusterClick);
    map.off("mouseenter", VEGVESEN_WEATHER_POINT_LAYER_ID, handleMouseEnter);
    map.off("mouseleave", VEGVESEN_WEATHER_POINT_LAYER_ID, handleMouseLeave);
    map.off("mouseenter", VEGVESEN_WEATHER_CLUSTER_LAYER_ID, handleMouseEnter);
    map.off("mouseleave", VEGVESEN_WEATHER_CLUSTER_LAYER_ID, handleMouseLeave);
  };
}
