import type maplibregl from "maplibre-gl";
import type { RoutePoint } from "@/lib/preferences/routes";
import type { ScreenPoint } from "@/lib/routes/editor";
import { TERRAIN_MARK_COLOR, type TerrainSection } from "@/lib/routes/terrain-check";

export const ROUTE_SOURCE_ID = "route-source";
export const ROUTE_CASING_LAYER_ID = "route-casing-layer";
export const ROUTE_LINE_LAYER_ID = "route-line-layer";
export const ROUTE_MIDPOINT_LAYER_ID = "route-midpoint-layer";
export const ROUTE_POINT_LAYER_ID = "route-point-layer";
export const ROUTE_TERRAIN_SOURCE_ID = "route-terrain-source";
export const ROUTE_TERRAIN_STEEP_LAYER_ID = "route-terrain-steep-layer";
export const ROUTE_TERRAIN_COLOR_LAYER_ID = "route-terrain-color-layer";
export const ROUTE_TERRAIN_UNCHECKED_LAYER_ID = "route-terrain-unchecked-layer";
export const ROUTE_HIGHLIGHT_SOURCE_ID = "route-highlight-source";
export const ROUTE_HIGHLIGHT_LAYER_ID = "route-highlight-layer";

/** Kanten og punktene. Ruta er mørk til terrenget er kontrollert, og får så farger oppå. */
export const ROUTE_COLOR = "#12242b";
const CASING_COLOR = "#ffffff";

type GeoJsonData = Exclude<Parameters<maplibregl.GeoJSONSource["setData"]>[0], string>;

export interface RouteMapData {
  readonly points: readonly RoutePoint[];
  /** Viser punkter og midtpunkter som kan dras. */
  readonly editing: boolean;
  readonly selectedIndex: number | null;
  /** Skjermposisjoner, brukt til å utelate midtpunkter på korte linjestykker. */
  readonly screen?: readonly ScreenPoint[];
  readonly minSegment?: number;
  /** Frihåndsstrøk som tegnes nå, og som ikke har fått rutepunkter ennå. */
  readonly stroke?: readonly RoutePoint[];
}

/** Laveste rutelag, slik at raster-overlegg alltid kan legges under ruta. */
export function getFirstRouteLayerId(map: maplibregl.Map): string | undefined {
  return [ROUTE_TERRAIN_STEEP_LAYER_ID, ROUTE_CASING_LAYER_ID].find((id) =>
    map.getLayer(id),
  );
}

export function buildRouteGeoJson({
  points,
  editing,
  selectedIndex,
  screen,
  minSegment = 0,
  stroke = [],
}: RouteMapData): GeoJsonData {
  const point = (lng: number, lat: number, properties: Record<string, unknown>) => ({
    type: "Feature" as const,
    properties,
    geometry: { type: "Point" as const, coordinates: [lng, lat] },
  });
  const line = {
    type: "Feature" as const,
    properties: { kind: "line" },
    geometry: {
      type: "LineString" as const,
      coordinates: [...points, ...stroke].map((p) => [p.lng, p.lat]),
    },
  };
  const last = points.length - 1;
  const vertices = points
    .map((p, i) =>
      point(p.lng, p.lat, {
        kind: "vertex",
        end: i === 0 ? "start" : i === last ? "end" : "none",
        selected: i === selectedIndex,
      }),
    )
    .filter((_, i) => editing || i === 0 || i === last);
  const midpoints = !editing
    ? []
    : points.slice(1).flatMap((p, i) => {
        const a = screen?.[i];
        const b = screen?.[i + 1];
        if (a && b && Math.hypot(b.x - a.x, b.y - a.y) < minSegment) return [];
        const prev = points[i];
        return [
          point((p.lng + prev.lng) / 2, (p.lat + prev.lat) / 2, { kind: "midpoint" }),
        ];
      });
  return {
    type: "FeatureCollection",
    features: [
      ...(points.length + stroke.length > 1 ? [line] : []),
      ...midpoints,
      ...vertices,
    ],
  };
}

/** Oppretter lagene ved behov og oppdaterer ruta. `null` tømmer den. */
export function syncRouteMapLayer(
  map: maplibregl.Map,
  data: RouteMapData | null,
  beforeLayerId: string | undefined,
): void {
  const geojson = buildRouteGeoJson(
    data ?? { points: [], editing: false, selectedIndex: null },
  );
  const source = map.getSource(ROUTE_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
  if (source) {
    source.setData(geojson);
    return;
  }
  if (!data) return;

  map.addSource(ROUTE_SOURCE_ID, { type: "geojson", data: geojson });
  const layout = { "line-cap": "round", "line-join": "round" } as const;
  map.addLayer(
    {
      id: ROUTE_CASING_LAYER_ID,
      type: "line",
      source: ROUTE_SOURCE_ID,
      filter: ["==", ["get", "kind"], "line"],
      layout,
      paint: { "line-color": CASING_COLOR, "line-width": 13 },
    },
    beforeLayerId,
  );
  map.addLayer(
    {
      id: ROUTE_LINE_LAYER_ID,
      type: "line",
      source: ROUTE_SOURCE_ID,
      filter: ["==", ["get", "kind"], "line"],
      layout,
      paint: { "line-color": ROUTE_COLOR, "line-width": 10 },
    },
    beforeLayerId,
  );
  map.addLayer(
    {
      id: ROUTE_MIDPOINT_LAYER_ID,
      type: "circle",
      source: ROUTE_SOURCE_ID,
      filter: ["==", ["get", "kind"], "midpoint"],
      paint: {
        "circle-radius": 5,
        "circle-color": CASING_COLOR,
        "circle-stroke-color": ROUTE_COLOR,
        "circle-stroke-width": 1.5,
      },
    },
    beforeLayerId,
  );
  map.addLayer(
    {
      id: ROUTE_POINT_LAYER_ID,
      type: "circle",
      source: ROUTE_SOURCE_ID,
      filter: ["==", ["get", "kind"], "vertex"],
      paint: {
        // Punktene underveis er små, så fargene på ruta synes. Trykkflaten er den samme.
        "circle-radius": [
          "case",
          ["get", "selected"],
          11,
          ["==", ["get", "end"], "none"],
          5,
          8,
        ],
        "circle-color": [
          "case",
          ["get", "selected"],
          "#12242b",
          ["==", ["get", "end"], "start"],
          CASING_COLOR,
          ROUTE_COLOR,
        ],
        "circle-stroke-color": [
          "case",
          ["all", ["==", ["get", "end"], "start"], ["!", ["get", "selected"]]],
          ROUTE_COLOR,
          CASING_COLOR,
        ],
        "circle-stroke-width": ["case", ["==", ["get", "end"], "none"], 2, 3],
      },
    },
    beforeLayerId,
  );
}

/**
 * Farger ruta etter terrenget (Spec 23, del 7): rødt og bredere i skredterreng, NVEs blåfarger i
 * utløpssoner, lys grå uten treff og stiplet der den ikke er kontrollert. Tom liste fjerner alt.
 */
export function syncRouteTerrain(
  map: maplibregl.Map,
  sections: readonly TerrainSection[],
): void {
  const data: GeoJsonData = {
    type: "FeatureCollection",
    features: sections.map(({ mark, points }) => ({
      type: "Feature",
      properties: {
        mark,
        color: mark === "unchecked" ? null : TERRAIN_MARK_COLOR[mark],
      },
      geometry: {
        type: "LineString",
        coordinates: points.map((p) => [p.lng, p.lat]),
      },
    })),
  };
  const source = map.getSource(ROUTE_TERRAIN_SOURCE_ID) as
    maplibregl.GeoJSONSource | undefined;
  if (source) {
    source.setData(data);
    return;
  }
  // Markeringen ligger rundt og oppå rutelinjen, som derfor må finnes først.
  if (sections.length === 0 || !map.getLayer(ROUTE_MIDPOINT_LAYER_ID)) return;
  map.addSource(ROUTE_TERRAIN_SOURCE_ID, { type: "geojson", data });
  map.addLayer(
    {
      id: ROUTE_TERRAIN_STEEP_LAYER_ID,
      type: "line",
      source: ROUTE_TERRAIN_SOURCE_ID,
      filter: ["==", ["get", "mark"], "steep"],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": ROUTE_COLOR, "line-width": 14 },
    },
    ROUTE_CASING_LAYER_ID,
  );
  map.addLayer(
    {
      id: ROUTE_TERRAIN_COLOR_LAYER_ID,
      type: "line",
      source: ROUTE_TERRAIN_SOURCE_ID,
      filter: ["!=", ["get", "mark"], "unchecked"],
      layout: { "line-join": "round" },
      paint: {
        "line-color": ["get", "color"],
        "line-width": ["case", ["==", ["get", "mark"], "steep"], 10, 7],
      },
    },
    ROUTE_MIDPOINT_LAYER_ID,
  );
  map.addLayer(
    {
      id: ROUTE_TERRAIN_UNCHECKED_LAYER_ID,
      type: "line",
      source: ROUTE_TERRAIN_SOURCE_ID,
      filter: ["==", ["get", "mark"], "unchecked"],
      paint: {
        "line-color": CASING_COLOR,
        "line-width": 7,
        "line-dasharray": [0.8, 0.9],
      },
    },
    ROUTE_MIDPOINT_LAYER_ID,
  );
}

/** Markerer stedet brukeren peker på i høydeprofilen. `null` fjerner markeringen. */
export function syncRouteHighlight(
  map: maplibregl.Map,
  point: RoutePoint | null,
  beforeLayerId: string | undefined,
): void {
  const data: GeoJsonData = {
    type: "FeatureCollection",
    features: point
      ? [
          {
            type: "Feature",
            properties: {},
            geometry: { type: "Point", coordinates: [point.lng, point.lat] },
          },
        ]
      : [],
  };
  const source = map.getSource(ROUTE_HIGHLIGHT_SOURCE_ID) as
    maplibregl.GeoJSONSource | undefined;
  if (source) {
    source.setData(data);
    return;
  }
  if (!point) return;
  map.addSource(ROUTE_HIGHLIGHT_SOURCE_ID, { type: "geojson", data });
  map.addLayer(
    {
      id: ROUTE_HIGHLIGHT_LAYER_ID,
      type: "circle",
      source: ROUTE_HIGHLIGHT_SOURCE_ID,
      paint: {
        "circle-radius": 9,
        "circle-color": "#12242b",
        "circle-stroke-color": CASING_COLOR,
        "circle-stroke-width": 3,
      },
    },
    beforeLayerId,
  );
}
