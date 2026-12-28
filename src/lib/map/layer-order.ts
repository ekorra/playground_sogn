import type maplibregl from "maplibre-gl";
import {
  BASEMAP_LAYERS,
  BASEMAP_ORDER,
  OVERLAY_LAYERS,
  OVERLAY_ORDER,
  type BasemapId,
  type OverlayLayerId,
} from "@/config/map-layers";
import { TERRAIN_HILLSHADE_LAYER_ID } from "@/config/terrain";
import {
  REGOBS_CLUSTER_LAYER_ID,
  REGOBS_POINT_LAYER_ID,
  getFirstRegobsLayerId,
} from "@/lib/avalanche/regobs-map-layer";
import { getFirstRouteLayerId } from "@/lib/routes/route-map-layer";
import { SNOW_RASTER_LAYER_ID } from "@/lib/snow/snow-map-layer";
import {
  VEGVESEN_CAMERAS_CLUSTER_LAYER_ID,
  VEGVESEN_CAMERAS_ICON_LAYER_ID,
  VEGVESEN_CAMERAS_POINT_LAYER_ID,
  VEGVESEN_WEATHER_CLUSTER_LAYER_ID,
  VEGVESEN_WEATHER_POINT_LAYER_ID,
  getFirstVegvesenLayerId,
} from "@/lib/vegvesen/vegvesen-map-layer";

export const basemapLayerId = (id: BasemapId) => `basemap-${id}-layer`;
export const basemapSourceId = (id: BasemapId) => `basemap-${id}-source`;
export const overlayLayerId = (id: OverlayLayerId) => `overlay-${id}-layer`;
export const overlaySourceId = (id: OverlayLayerId) => `overlay-${id}-source`;

export const INTERACTIVE_MARKER_LAYER_IDS = [
  REGOBS_POINT_LAYER_ID,
  REGOBS_CLUSTER_LAYER_ID,
  VEGVESEN_CAMERAS_POINT_LAYER_ID,
  VEGVESEN_CAMERAS_ICON_LAYER_ID,
  VEGVESEN_CAMERAS_CLUSTER_LAYER_ID,
  VEGVESEN_WEATHER_POINT_LAYER_ID,
  VEGVESEN_WEATHER_CLUSTER_LAYER_ID,
] as const;

/** Første markørlag. Ruta legges rett under dette. */
export function getFirstMarkerLayerId(map: maplibregl.Map): string | undefined {
  return getFirstRegobsLayerId(map) ?? getFirstVegvesenLayerId(map);
}

/** Raster-overlegg legges under dette laget, så både ruta og markørene blir synlige. */
export function getFirstPointOverlayLayerId(map: maplibregl.Map): string | undefined {
  return getFirstRouteLayerId(map) ?? getFirstMarkerLayerId(map);
}

export function getFirstAboveSnowRasterLayerId(map: maplibregl.Map): string | undefined {
  return (
    OVERLAY_ORDER.map(overlayLayerId).find((id) => Boolean(map.getLayer(id))) ??
    getFirstPointOverlayLayerId(map)
  );
}

export function getFirstAboveHillshadeLayerId(map: maplibregl.Map): string | undefined {
  return (
    (map.getLayer(SNOW_RASTER_LAYER_ID) ? SNOW_RASTER_LAYER_ID : undefined) ??
    getFirstAboveSnowRasterLayerId(map)
  );
}

export function getFirstAboveBasemapLayerId(map: maplibregl.Map): string | undefined {
  return (
    (map.getLayer(TERRAIN_HILLSHADE_LAYER_ID) ? TERRAIN_HILLSHADE_LAYER_ID : undefined) ??
    getFirstAboveHillshadeLayerId(map)
  );
}

export function ensureBasemapLayer(map: maplibregl.Map, basemap: BasemapId): void {
  const sourceId = basemapSourceId(basemap);
  const layerId = basemapLayerId(basemap);

  if (!map.getSource(sourceId)) {
    const cfg = BASEMAP_LAYERS[basemap];
    map.addSource(sourceId, {
      type: "raster",
      tiles: [...cfg.tiles],
      tileSize: cfg.tileSize,
      minzoom: cfg.minzoom,
      maxzoom: cfg.maxzoom,
      attribution: cfg.attribution,
    });
  }

  if (!map.getLayer(layerId)) {
    const firstOverlay = getFirstAboveBasemapLayerId(map);
    map.addLayer(
      {
        id: layerId,
        type: "raster",
        source: sourceId,
        layout: { visibility: "visible" },
      },
      firstOverlay,
    );
  }

  for (const id of BASEMAP_ORDER) {
    const candidate = basemapLayerId(id);
    if (map.getLayer(candidate)) {
      map.setLayoutProperty(candidate, "visibility", id === basemap ? "visible" : "none");
    }
  }
}

export function syncOverlayLayer(
  map: maplibregl.Map,
  id: OverlayLayerId,
  visible: boolean,
  opacityPercent: number,
): void {
  const sourceId = overlaySourceId(id);
  const layerId = overlayLayerId(id);

  if (visible) {
    if (!map.getSource(sourceId)) {
      const cfg = OVERLAY_LAYERS[id];
      map.addSource(sourceId, {
        type: "raster",
        tiles: [...cfg.tiles],
        tileSize: cfg.tileSize,
        minzoom: cfg.minzoom,
        maxzoom: cfg.maxzoom,
        attribution: cfg.attribution,
      });
    }

    if (!map.getLayer(layerId)) {
      // Sørg for at utløpssoner ligger under bratthet, og at punktlag (Regobs/Vegvesen) alltid ligger øverst
      const firstPointLayer = getFirstPointOverlayLayerId(map);
      const beforeId =
        id === "runout"
          ? map.getLayer(overlayLayerId("steepness"))
            ? overlayLayerId("steepness")
            : firstPointLayer
          : firstPointLayer;
      map.addLayer(
        {
          id: layerId,
          type: "raster",
          source: sourceId,
          layout: { visibility: "visible" },
          paint: { "raster-opacity": opacityPercent / 100 },
        },
        beforeId,
      );
      return;
    }

    map.setLayoutProperty(layerId, "visibility", "visible");
    map.setPaintProperty(layerId, "raster-opacity", opacityPercent / 100);
    return;
  }

  if (map.getLayer(layerId)) {
    map.setLayoutProperty(layerId, "visibility", "none");
  }
}
