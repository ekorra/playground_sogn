import type maplibregl from "maplibre-gl";
import { REGOBS_CATEGORY_META } from "@/config/avalanche";
import { getObservationOpacity } from "@/lib/avalanche/observation-age";
import type {
  RegobsObservationFeature,
  RegobsObservationsResponse,
} from "@/types/avalanche";

export const REGOBS_SOURCE_ID = "regobs-observations-source";
export const REGOBS_CLUSTER_LAYER_ID = "regobs-clusters-layer";
export const REGOBS_CLUSTER_COUNT_LAYER_ID = "regobs-cluster-count-layer";
export const REGOBS_POINT_LAYER_ID = "regobs-points-layer";
export const REGOBS_SELECTED_LAYER_ID = "regobs-selected-layer";

const ALL_LAYER_IDS = [
  REGOBS_CLUSTER_LAYER_ID,
  REGOBS_CLUSTER_COUNT_LAYER_ID,
  REGOBS_SELECTED_LAYER_ID,
  REGOBS_POINT_LAYER_ID,
] as const;

export function getFirstRegobsLayerId(map: maplibregl.Map): string | undefined {
  return ALL_LAYER_IDS.find((id) => Boolean(map.getLayer(id)));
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

export function toMapLibreGeoJson(
  data: RegobsObservationsResponse | null,
  nowMs: number = Date.now(),
): GeoJsonDataInput {
  if (!data) return EMPTY_COLLECTION;
  return {
    type: "FeatureCollection",
    features: data.features.map((feature) => ({
      type: "Feature" as const,
      id: feature.id,
      geometry: {
        type: "Point" as const,
        coordinates: [feature.geometry.coordinates[0], feature.geometry.coordinates[1]],
      },
      properties: {
        regId: feature.properties.regId,
        primaryCategory: feature.properties.primaryCategory,
        headline: feature.properties.headline,
        observedAt: feature.properties.observedAt,
        opacity: getObservationOpacity(feature.properties.observedAt, nowMs),
      },
    })),
  };
}

function ensureRegobsLayers(map: maplibregl.Map, data: RegobsObservationsResponse | null) {
  if (!map.getSource(REGOBS_SOURCE_ID)) {
    map.addSource(REGOBS_SOURCE_ID, {
      type: "geojson",
      data: toMapLibreGeoJson(data),
      cluster: true,
      clusterMaxZoom: 12,
      clusterRadius: 42,
      // En klynge er like tydelig som den nyeste observasjonen i den.
      clusterProperties: { opacity: ["max", ["get", "opacity"]] },
    });
  }

  if (!map.getLayer(REGOBS_CLUSTER_LAYER_ID)) {
    map.addLayer({
      id: REGOBS_CLUSTER_LAYER_ID,
      type: "circle",
      source: REGOBS_SOURCE_ID,
      filter: ["has", "point_count"],
      paint: {
        "circle-color": [
          "step",
          ["get", "point_count"],
          "#38bdf8",
          5,
          "#f97316",
          15,
          "#ef4444",
        ],
        "circle-radius": ["step", ["get", "point_count"], 15, 5, 19, 15, 24],
        "circle-stroke-width": 2.5,
        "circle-stroke-color": "#0f172a",
        "circle-opacity": ["*", 0.92, ["get", "opacity"]],
        "circle-stroke-opacity": ["get", "opacity"],
      },
    });
  }

  // Legg kun til tekstlag for clustertall dersom kartstilen har glyphs (unngår feil på ren rasterstil).
  const hasGlyphs = Boolean(map.getStyle()?.glyphs);
  if (hasGlyphs && !map.getLayer(REGOBS_CLUSTER_COUNT_LAYER_ID)) {
    map.addLayer({
      id: REGOBS_CLUSTER_COUNT_LAYER_ID,
      type: "symbol",
      source: REGOBS_SOURCE_ID,
      filter: ["has", "point_count"],
      layout: {
        "text-field": ["get", "point_count_abbreviated"],
        "text-size": 12,
      },
      paint: {
        "text-color": "#0f172a",
      },
    });
  }

  if (!map.getLayer(REGOBS_SELECTED_LAYER_ID)) {
    map.addLayer({
      id: REGOBS_SELECTED_LAYER_ID,
      type: "circle",
      source: REGOBS_SOURCE_ID,
      filter: ["==", ["get", "regId"], -1],
      paint: {
        "circle-radius": 14,
        "circle-color": "rgba(56, 189, 248, 0.25)",
        "circle-stroke-width": 2.5,
        "circle-stroke-color": "#38bdf8",
      },
    });
  }

  if (!map.getLayer(REGOBS_POINT_LAYER_ID)) {
    map.addLayer({
      id: REGOBS_POINT_LAYER_ID,
      type: "circle",
      source: REGOBS_SOURCE_ID,
      filter: ["!", ["has", "point_count"]],
      paint: {
        "circle-radius": 8,
        "circle-color": [
          "match",
          ["get", "primaryCategory"],
          "avalanche_activity",
          REGOBS_CATEGORY_META.avalanche_activity.colorHex,
          "danger_sign",
          REGOBS_CATEGORY_META.danger_sign.colorHex,
          "snow_cover",
          REGOBS_CATEGORY_META.snow_cover.colorHex,
          "weather",
          REGOBS_CATEGORY_META.weather.colorHex,
          "general",
          REGOBS_CATEGORY_META.general.colorHex,
          REGOBS_CATEGORY_META.general.colorHex,
        ],
        "circle-stroke-width": 2,
        "circle-stroke-color": "#0f172a",
        "circle-opacity": ["get", "opacity"],
        "circle-stroke-opacity": ["get", "opacity"],
      },
    });
  }
}

/**
 * Synkroniserer Regobs GeoJSON-kilde, clustering, synlighet og valgt markering på et MapLibre-kart.
 * Gjenbrukbar modul som også kan kobles direkte inn i `SogndalMap` etter at task-002 er merget.
 */
export function syncRegobsMapLayer(
  map: maplibregl.Map,
  data: RegobsObservationsResponse | null,
  visible: boolean,
  selectedRegId: number | null,
): void {
  ensureRegobsLayers(map, data);

  const source = map.getSource(REGOBS_SOURCE_ID);
  if (isGeoJsonSource(source)) {
    source.setData(toMapLibreGeoJson(data));
  }

  const visibility = visible ? "visible" : "none";
  for (const layerId of ALL_LAYER_IDS) {
    if (map.getLayer(layerId)) {
      map.setLayoutProperty(layerId, "visibility", visibility);
    }
  }

  if (map.getLayer(REGOBS_SELECTED_LAYER_ID)) {
    map.setFilter(REGOBS_SELECTED_LAYER_ID, [
      "==",
      ["get", "regId"],
      selectedRegId ?? -1,
    ]);
  }
}

/**
 * Binder klikk- og pekerinteraksjoner for Regobs-punkter og clustere.
 * Slår alltid opp fullt typet feature via `getFeatures()` for å unngå MapLibre JSON-serialisering.
 */
export function bindRegobsMapInteractions(
  map: maplibregl.Map,
  getFeatures: () => readonly RegobsObservationFeature[],
  onSelect: (feature: RegobsObservationFeature) => void,
  /** Sann mens kartklikk tilhører et annet verktøy, for eksempel rutetegning. */
  isDisabled: () => boolean = () => false,
): () => void {
  const handlePointClick = (event: maplibregl.MapLayerMouseEvent) => {
    if (isDisabled()) return;
    const clicked = event.features?.[0];
    const rawRegId = clicked?.properties?.regId;
    const regId = typeof rawRegId === "number" ? rawRegId : Number(rawRegId);
    if (!Number.isFinite(regId)) return;

    const fullFeature = getFeatures().find((item) => item.properties.regId === regId);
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

    const source = map.getSource(REGOBS_SOURCE_ID);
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

  map.on("click", REGOBS_POINT_LAYER_ID, handlePointClick);
  map.on("click", REGOBS_CLUSTER_LAYER_ID, handleClusterClick);
  map.on("mouseenter", REGOBS_POINT_LAYER_ID, handleMouseEnter);
  map.on("mouseleave", REGOBS_POINT_LAYER_ID, handleMouseLeave);
  map.on("mouseenter", REGOBS_CLUSTER_LAYER_ID, handleMouseEnter);
  map.on("mouseleave", REGOBS_CLUSTER_LAYER_ID, handleMouseLeave);

  return () => {
    map.off("click", REGOBS_POINT_LAYER_ID, handlePointClick);
    map.off("click", REGOBS_CLUSTER_LAYER_ID, handleClusterClick);
    map.off("mouseenter", REGOBS_POINT_LAYER_ID, handleMouseEnter);
    map.off("mouseleave", REGOBS_POINT_LAYER_ID, handleMouseLeave);
    map.off("mouseenter", REGOBS_CLUSTER_LAYER_ID, handleMouseEnter);
    map.off("mouseleave", REGOBS_CLUSTER_LAYER_ID, handleMouseLeave);
  };
}
