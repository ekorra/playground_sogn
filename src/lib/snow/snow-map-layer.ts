import type maplibregl from "maplibre-gl";
import {
  SNOW_ATTRIBUTION,
  SNOW_TILE_MAX_ZOOM,
  SNOW_TILE_MIN_ZOOM,
} from "@/config/snow-layers";
import type { SnowLayerTheme } from "@/types/snow";

export const SNOW_RASTER_SOURCE_ID = "snow-senorge-source";
export const SNOW_RASTER_LAYER_ID = "snow-senorge-layer";

const lastAppliedTemplate = new WeakMap<maplibregl.Map, string>();

function hasSetTiles(
  source: maplibregl.Source | undefined,
): source is maplibregl.Source & { setTiles: (tiles: string[]) => unknown } {
  return (
    source !== undefined &&
    "setTiles" in source &&
    typeof (source as { setTiles?: unknown }).setTiles === "function"
  );
}

/**
 * Bygger proxy-flis-URL-mal for NVE seNorge WMS i MapLibre.
 */
export function buildSnowTileTemplate(theme: SnowLayerTheme, date: string): string {
  return `/api/tiles/senorge/${theme}/${date}/{z}/{x}/{y}.png`;
}

export interface SyncSnowRasterOptions {
  readonly enabled: boolean;
  readonly theme: SnowLayerTheme;
  readonly date: string;
  readonly opacityPercent: number;
  readonly beforeLayerId?: string;
}

/**
 * Synkroniserer NVE seNorge rasterlag på MapLibre-kartet.
 * Oppretter aldri kilde når laget er avslått (ingen unødvendige fliskall).
 */
export function syncSnowRasterLayer(
  map: maplibregl.Map,
  options: SyncSnowRasterOptions,
): void {
  const { enabled, theme, date, opacityPercent, beforeLayerId } = options;

  if (!enabled) {
    if (map.getLayer(SNOW_RASTER_LAYER_ID)) {
      map.setLayoutProperty(SNOW_RASTER_LAYER_ID, "visibility", "none");
    }
    return;
  }

  const template = buildSnowTileTemplate(theme, date);
  const existingSource = map.getSource(SNOW_RASTER_SOURCE_ID);
  const previousTemplate = lastAppliedTemplate.get(map);

  if (existingSource && previousTemplate !== template) {
    if (hasSetTiles(existingSource)) {
      existingSource.setTiles([template]);
      lastAppliedTemplate.set(map, template);
    } else {
      if (map.getLayer(SNOW_RASTER_LAYER_ID)) {
        map.removeLayer(SNOW_RASTER_LAYER_ID);
      }
      map.removeSource(SNOW_RASTER_SOURCE_ID);
    }
  }

  if (!map.getSource(SNOW_RASTER_SOURCE_ID)) {
    map.addSource(SNOW_RASTER_SOURCE_ID, {
      type: "raster",
      tiles: [template],
      tileSize: 256,
      minzoom: SNOW_TILE_MIN_ZOOM,
      maxzoom: SNOW_TILE_MAX_ZOOM,
      attribution: SNOW_ATTRIBUTION,
    });
    lastAppliedTemplate.set(map, template);
  }

  const resolvedBefore =
    beforeLayerId && map.getLayer(beforeLayerId) ? beforeLayerId : undefined;

  if (!map.getLayer(SNOW_RASTER_LAYER_ID)) {
    map.addLayer(
      {
        id: SNOW_RASTER_LAYER_ID,
        type: "raster",
        source: SNOW_RASTER_SOURCE_ID,
        layout: { visibility: "visible" },
        paint: { "raster-opacity": opacityPercent / 100 },
      },
      resolvedBefore,
    );
    return;
  }

  map.setLayoutProperty(SNOW_RASTER_LAYER_ID, "visibility", "visible");
  map.setPaintProperty(SNOW_RASTER_LAYER_ID, "raster-opacity", opacityPercent / 100);
}
