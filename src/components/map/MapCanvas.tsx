"use client";

import { type RefObject, useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import type { BasemapId, OverlayLayerId } from "@/config/map-layers";
import { registerRunoutTileProtocol } from "@/lib/map/runout-protocol";
import { registerTerrainTileProtocol } from "@/lib/map/terrain-protocol";
import { TERRAIN_MAX_PITCH } from "@/config/terrain";
import type { CamerasMapRefs } from "@/hooks/useCameras";
import type { RegobsMapRefs } from "@/hooks/useRegobs";
import type { RoadWeatherMapRefs } from "@/hooks/useRoadWeather";
import type { SnowMapRefs } from "@/hooks/useSnowLayer";
import type { TerrainMapRefs } from "@/hooks/useTerrain3D";
import { bindRegobsMapInteractions, syncRegobsMapLayer } from "@/lib/avalanche/regobs-map-layer";
import {
  INTERACTIVE_MARKER_LAYER_IDS,
  ensureBasemapLayer,
  getFirstAboveHillshadeLayerId,
  getFirstAboveSnowRasterLayerId,
  syncOverlayLayer,
} from "@/lib/map/layer-order";
import { clampPitch, normalizeBearing, syncTerrain3D } from "@/lib/map/terrain-3d";
import {
  applyLastPositionToViewState,
  loadLastMapPosition,
} from "@/lib/preferences/last-position";
import {
  loadMapPreferences,
  mergeUrlWithPreferences,
  type MergedMapPreferences,
} from "@/lib/preferences/map-preferences";
import type { MapViewState } from "@/lib/map-url";
import { TOUCH_HITBOX_PX } from "@/lib/point-card";
import { syncSnowRasterLayer } from "@/lib/snow/snow-map-layer";
import {
  bindVegvesenCamerasInteractions,
  bindVegvesenWeatherInteractions,
  syncVegvesenCamerasLayer,
  syncVegvesenWeatherLayer,
} from "@/lib/vegvesen/vegvesen-map-layer";
import {
  areMapPaddingsEqual,
  clampMapPadding,
  resolvePaddingUpdateAction,
  type MapPadding,
} from "@/lib/ui/sheet";
import type { RegobsObservationFeature } from "@/types/avalanche";
import type { CameraFeature } from "@/types/cameras";
import type { VegvesenWeatherFeature } from "@/types/vegvesen";

const ZERO_MAP_PADDING: MapPadding = { top: 0, right: 0, bottom: 0, left: 0 };

export interface MapCanvasProps {
  readonly containerRef: RefObject<HTMLDivElement | null>;
  readonly mapRef: RefObject<maplibregl.Map | null>;
  readonly styleLoadedRef: RefObject<boolean>;
  readonly stateRef: RefObject<MapViewState>;
  readonly basemap: BasemapId;
  readonly layers: readonly OverlayLayerId[];
  readonly steepnessOpacity: number;
  readonly runoutOpacity: number;
  readonly cursorClassName: string;
  readonly mapPadding?: MapPadding;
  readonly terrainRefs: TerrainMapRefs;
  readonly snowRefs: SnowMapRefs;
  readonly regobsRefs: RegobsMapRefs;
  readonly camerasRefs: CamerasMapRefs;
  readonly roadWeatherRefs: RoadWeatherMapRefs;
  readonly onInitialState: (initial: MergedMapPreferences) => void;
  readonly onMapLoaded?: () => void;
  readonly onCommitCamera: (map: maplibregl.Map) => void;
  readonly onMoveAngles: (pitch: number, bearing: number) => void;
  /** Kalles når brukeren selv panorerer/zoomer/roterer kartet (ikke programmatiske flyTo). */
  readonly onUserInteract?: () => void;
  readonly onTileError: () => void;
  readonly onSelectPoint: (lat: number, lng: number) => void;
  /** I tegnemodus går alle kartklikk til rutetegningen (Spec 23). */
  readonly routeDrawing?: boolean;
  readonly onRouteClick?: (event: maplibregl.MapMouseEvent) => void;
  readonly onSelectObservation: (feature: RegobsObservationFeature) => void;
  readonly onSelectCamera: (feature: CameraFeature) => void;
  readonly onSelectWeatherStation: (feature: VegvesenWeatherFeature) => void;
}

/**
 * Monterer MapLibre-kartet nøyaktig én gang og kobler grunnkart, lagrekkefølge,
 * interaksjoner og samlet klikk-prioritet (inkl. ±16 px berøringsboks) via ref-er.
 */
export function MapCanvas(props: MapCanvasProps) {
  const {
    containerRef,
    mapRef,
    styleLoadedRef,
    stateRef,
    basemap,
    layers,
    steepnessOpacity,
    runoutOpacity,
    cursorClassName,
    mapPadding = ZERO_MAP_PADDING,
  } = props;

  const pendingPaddingRef = useRef<MapPadding | null>(null);
  const suppressPaddingMoveEndRef = useRef(false);

  const latestRef = useRef(props);
  useEffect(() => {
    latestRef.current = props;
  });

  useEffect(() => {
    const merged = mergeUrlWithPreferences(
      window.location.search,
      loadMapPreferences(),
    );
    // Sist viste posisjon brukes kun uten eksplisitt `lat`/`lng`/`z` i URL.
    const initial = applyLastPositionToViewState(
      merged.viewState,
      window.location.search,
      loadLastMapPosition(),
    );
    latestRef.current.onInitialState({ ...merged, viewState: initial });

    const container = containerRef.current;
    if (!container || mapRef.current) return;

    registerRunoutTileProtocol(maplibregl.addProtocol);
    registerTerrainTileProtocol(maplibregl.addProtocol);
    const map = new maplibregl.Map({
      container,
      style: {
        version: 8,
        sources: {},
        layers: [],
      },
      center: [initial.lng, initial.lat],
      zoom: initial.zoom,
      pitch: initial.pitch,
      bearing: initial.bearing,
      maxPitch: TERRAIN_MAX_PITCH,
      minZoom: 3,
      maxZoom: 18,
      touchZoomRotate: true,
      touchPitch: true,
      keyboard: false,
      attributionControl: false,
    });

    map.addControl(
      new maplibregl.ScaleControl({ maxWidth: 100, unit: "metric" }),
      "bottom-left",
    );

    const initialPadding = clampMapPadding(
      latestRef.current.mapPadding ?? ZERO_MAP_PADDING,
      container.clientWidth,
      container.clientHeight,
    );
    if (!areMapPaddingsEqual(initialPadding, ZERO_MAP_PADDING)) {
      suppressPaddingMoveEndRef.current = true;
      try {
        map.jumpTo(
          {
            center: [initial.lng, initial.lat],
            zoom: initial.zoom,
            pitch: initial.pitch,
            bearing: initial.bearing,
            padding: initialPadding,
          },
          { paddingOnly: true },
        );
      } finally {
        suppressPaddingMoveEndRef.current = false;
      }
    }

    const isRouteDrawing = () => latestRef.current.routeDrawing === true;
    let unbindRegobs: (() => void) | null = null;
    let unbindVegvesenCameras: (() => void) | null = null;
    let unbindVegvesenWeather: (() => void) | null = null;

    const handleStopSweepOnCanvasInteraction = () => {
      const { terrainRefs } = latestRef.current;
      if (terrainRefs.orbitPlayingRef.current) {
        terrainRefs.stopOrbitSweepRef.current(true);
      }
    };

    const canvas = map.getCanvas();
    canvas.addEventListener("pointerdown", handleStopSweepOnCanvasInteraction, {
      passive: true,
    });
    canvas.addEventListener("wheel", handleStopSweepOnCanvasInteraction, {
      passive: true,
    });
    canvas.addEventListener("touchstart", handleStopSweepOnCanvasInteraction, {
      passive: true,
    });

    const handleMapClick = (event: maplibregl.MapMouseEvent) => {
      const current = latestRef.current;
      if (current.terrainRefs.suppressNextMapClickRef.current) {
        current.terrainRefs.suppressNextMapClickRef.current = false;
        return;
      }

      const target = event.originalEvent?.target;
      if (target instanceof Element && target !== map.getCanvas()) {
        return;
      }

      if (current.routeDrawing) {
        current.onRouteClick?.(event);
        return;
      }

      const activeLayers = INTERACTIVE_MARKER_LAYER_IDS.filter((id) =>
        Boolean(map.getLayer(id)),
      );
      if (activeLayers.length > 0) {
        const isCoarsePointer =
          typeof window !== "undefined" &&
          typeof window.matchMedia === "function" &&
          window.matchMedia("(pointer: coarse)").matches;
        const queryGeometry: Parameters<maplibregl.Map["queryRenderedFeatures"]>[0] =
          isCoarsePointer
            ? [
                [event.point.x - TOUCH_HITBOX_PX, event.point.y - TOUCH_HITBOX_PX],
                [event.point.x + TOUCH_HITBOX_PX, event.point.y + TOUCH_HITBOX_PX],
              ]
            : event.point;
        const hits = map.queryRenderedFeatures(queryGeometry, {
          layers: activeLayers,
        });
        if (hits.length > 0) {
          return;
        }
      }

      current.onSelectPoint(event.lngLat.lat, event.lngLat.lng);
    };

    const handleMove = () => {
      const nextPitch = Math.round(clampPitch(map.getPitch()));
      const nextBearing = normalizeBearing(Math.round(normalizeBearing(map.getBearing())));
      latestRef.current.onMoveAngles(nextPitch, nextBearing);
    };

    const handleMoveEnd = (event: maplibregl.MapLibreEvent) => {
      const ev = event as maplibregl.MapLibreEvent & { paddingOnly?: boolean };
      const current = latestRef.current;
      if (
        ev?.paddingOnly ||
        suppressPaddingMoveEndRef.current ||
        current.terrainRefs.isContinuousCameraMotionRef.current
      ) {
        return;
      }
      current.onCommitCamera(map);
      const pendingPadding = pendingPaddingRef.current;
      if (pendingPadding && !map.isMoving()) {
        const action = resolvePaddingUpdateAction(false, map.getPadding(), pendingPadding);
        pendingPaddingRef.current = null;
        if (action === "apply") {
          const prevCenter = map.getCenter();
          const prevZoom = map.getZoom();
          const prevPitch = map.getPitch();
          const prevBearing = map.getBearing();
          suppressPaddingMoveEndRef.current = true;
          try {
            map.jumpTo(
              {
                center: [prevCenter.lng, prevCenter.lat],
                zoom: prevZoom,
                pitch: prevPitch,
                bearing: prevBearing,
                padding: pendingPadding,
              },
              { paddingOnly: true },
            );
          } finally {
            suppressPaddingMoveEndRef.current = false;
          }
        }
      }
    };

    map.on("load", () => {
      styleLoadedRef.current = true;
      const latest = latestRef.current;
      const view = stateRef.current;
      ensureBasemapLayer(map, view.basemap);
      syncOverlayLayer(map, "steepness", view.layers.includes("steepness"), view.steepnessOpacity);
      syncOverlayLayer(map, "runout", view.layers.includes("runout"), view.runoutOpacity);
      const initialHillshade =
        view.hillshade ?? latest.terrainRefs.hillshadeEnabledRef.current;
      if (view.terrain3d || initialHillshade) {
        syncTerrain3D(map, {
          enabled: view.terrain3d,
          exaggeration: latest.terrainRefs.terrainExaggerationRef.current,
          hillshadeEnabled: initialHillshade,
          highRes: latest.terrainRefs.highResTerrainRef.current,
          beforeHillshadeLayerId: getFirstAboveHillshadeLayerId(map),
        });
      }
      if (latest.snowRefs.snowEnabledRef.current) {
        syncSnowRasterLayer(map, {
          enabled: true,
          theme: latest.snowRefs.snowThemeRef.current,
          date: latest.snowRefs.snowTileDateRef.current,
          opacityPercent: latest.snowRefs.snowOpacityRef.current,
          beforeLayerId: getFirstAboveSnowRasterLayerId(map),
        });
      }
      if (latest.regobsRefs.regobsEnabledRef.current) {
        syncRegobsMapLayer(
          map,
          latest.regobsRefs.filteredRegobsRef.current,
          true,
          latest.regobsRefs.selectedRegIdRef.current,
        );
      }
      if (latest.roadWeatherRefs.weatherEnabledRef.current) {
        syncVegvesenWeatherLayer(
          map,
          latest.roadWeatherRefs.weatherResponseRef.current,
          true,
          latest.roadWeatherRefs.selectedWeatherStationIdRef.current,
        );
      }
      if (latest.camerasRefs.camerasEnabledRef.current) {
        syncVegvesenCamerasLayer(
          map,
          latest.camerasRefs.filteredCamerasRef.current,
          true,
          latest.camerasRefs.selectedCameraIdRef.current,
        );
      }
      unbindRegobs = bindRegobsMapInteractions(
        map,
        () => latestRef.current.regobsRefs.filteredFeaturesRef.current,
        (feature) => latestRef.current.onSelectObservation(feature),
        isRouteDrawing,
      );
      unbindVegvesenWeather = bindVegvesenWeatherInteractions(
        map,
        () => latestRef.current.roadWeatherRefs.weatherFeaturesRef.current,
        (feature) => latestRef.current.onSelectWeatherStation(feature),
        isRouteDrawing,
      );
      unbindVegvesenCameras = bindVegvesenCamerasInteractions(
        map,
        () => latestRef.current.camerasRefs.filteredCamerasRef.current,
        (feature) => latestRef.current.onSelectCamera(feature),
        isRouteDrawing,
      );
      latest.onMapLoaded?.();
    });

    map.on("click", handleMapClick);
    map.on("move", handleMove);
    map.on("moveend", handleMoveEnd);
    const handleUserGestureStart = (event: { originalEvent?: unknown }) => {
      if (event.originalEvent) latestRef.current.onUserInteract?.();
    };
    map.on("dragstart", handleUserGestureStart);
    map.on("zoomstart", handleUserGestureStart);

    map.on("error", () => {
      latestRef.current.onTileError();
    });

    mapRef.current = map;

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      let lastWidth = container.clientWidth;
      let lastHeight = container.clientHeight;
      resizeObserver = new ResizeObserver(() => {
        const nextWidth = container.clientWidth;
        const nextHeight = container.clientHeight;
        if (
          nextWidth > 0 &&
          nextHeight > 0 &&
          (nextWidth !== lastWidth || nextHeight !== lastHeight)
        ) {
          lastWidth = nextWidth;
          lastHeight = nextHeight;
          map.resize();
        }
      });
      resizeObserver.observe(container);
    }

    return () => {
      resizeObserver?.disconnect();
      const { terrainRefs } = latestRef.current;
      terrainRefs.stopOrbitSweepRef.current(false);
      if (terrainRefs.orbitSuppressTimerRef.current !== null) {
        window.clearTimeout(terrainRefs.orbitSuppressTimerRef.current);
        terrainRefs.orbitSuppressTimerRef.current = null;
      }
      canvas.removeEventListener("pointerdown", handleStopSweepOnCanvasInteraction);
      canvas.removeEventListener("wheel", handleStopSweepOnCanvasInteraction);
      canvas.removeEventListener("touchstart", handleStopSweepOnCanvasInteraction);
      map.off("click", handleMapClick);
      map.off("move", handleMove);
      map.off("moveend", handleMoveEnd);
      map.off("dragstart", handleUserGestureStart);
      map.off("zoomstart", handleUserGestureStart);
      unbindRegobs?.();
      unbindVegvesenCameras?.();
      unbindVegvesenWeather?.();
      styleLoadedRef.current = false;
      map.remove();
      mapRef.current = null;
    };
  }, [containerRef, mapRef, styleLoadedRef, stateRef]);

  const { top: padTop, right: padRight, bottom: padBottom, left: padLeft } = mapPadding;
  useEffect(() => {
    const map = mapRef.current;
    const container = containerRef.current;
    if (!map || !container) return;

    const nextPadding = clampMapPadding(
      { top: padTop, right: padRight, bottom: padBottom, left: padLeft },
      container.clientWidth,
      container.clientHeight,
    );
    const action = resolvePaddingUpdateAction(
      map.isMoving(),
      map.getPadding(),
      nextPadding,
    );
    if (action === "defer") {
      pendingPaddingRef.current = nextPadding;
      return;
    }
    pendingPaddingRef.current = null;
    if (action === "skip") {
      return;
    }

    const prevCenter = map.getCenter();
    const prevZoom = map.getZoom();
    const prevPitch = map.getPitch();
    const prevBearing = map.getBearing();

    suppressPaddingMoveEndRef.current = true;
    try {
      map.jumpTo(
        {
          center: [prevCenter.lng, prevCenter.lat],
          zoom: prevZoom,
          pitch: prevPitch,
          bearing: prevBearing,
          padding: nextPadding,
        },
        { paddingOnly: true },
      );
    } finally {
      suppressPaddingMoveEndRef.current = false;
    }
  }, [mapRef, containerRef, padTop, padRight, padBottom, padLeft]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;

    ensureBasemapLayer(map, basemap);
    syncOverlayLayer(map, "steepness", layers.includes("steepness"), steepnessOpacity);
    syncOverlayLayer(map, "runout", layers.includes("runout"), runoutOpacity);
  }, [mapRef, styleLoadedRef, basemap, layers, steepnessOpacity, runoutOpacity]);

  return (
    <div
      ref={containerRef}
      data-testid="map-container"
      data-route-drawing={props.routeDrawing ? "true" : undefined}
      className={cursorClassName}
      aria-label="Interaktivt kart over Sogndal"
    />
  );
}
