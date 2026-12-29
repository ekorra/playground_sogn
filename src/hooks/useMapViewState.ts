"use client";

import { useCallback, useRef, useState } from "react";
import { OVERLAY_ORDER, type BasemapId, type OverlayLayerId } from "@/config/map-layers";
import { SOGNDAL_CENTER } from "@/config/sogndal";
import {
  DEFAULT_MAP_THEME,
  DEFAULT_MAP_VIEW_STATE,
  FEATURE_LAYER_ORDER,
  resolveHillshade,
  serializeMapStateToSearchParams,
  type FeatureLayerId,
  type MapThemeId,
  type MapViewState,
} from "@/lib/map-url";

function syncUrlWithState(state: MapViewState): void {
  if (typeof window === "undefined") return;
  const params = serializeMapStateToSearchParams(state);
  const query = params.toString();
  const nextUrl = query ? `${window.location.pathname}?${query}` : window.location.pathname;
  const currentUrl = `${window.location.pathname}${window.location.search}`;
  if (nextUrl === currentUrl) return;
  window.history.replaceState(null, "", nextUrl);
}

/**
 * Styrer kartutsnitt, bakgrunnskart, lagliste, opasitet og URL-synkronisering
 * via `history.replaceState` med stabil `stateRef`.
 */
export function useMapViewState() {
  const stateRef = useRef<MapViewState>(DEFAULT_MAP_VIEW_STATE);
  const [viewState, setViewState] = useState<MapViewState>(DEFAULT_MAP_VIEW_STATE);

  const applyInitialState = useCallback((initial: MapViewState) => {
    stateRef.current = initial;
    setViewState(initial);
  }, []);

  const updateState = useCallback((updater: (prev: MapViewState) => MapViewState) => {
    const next = updater(stateRef.current);
    stateRef.current = next;
    setViewState(next);
    syncUrlWithState(next);
  }, []);

  const commitCamera = useCallback(
    (camera: {
      readonly lat: number;
      readonly lng: number;
      readonly zoom: number;
      readonly pitch: number;
      readonly bearing: number;
    }) => {
      const next: MapViewState = {
        ...stateRef.current,
        lat: camera.lat,
        lng: camera.lng,
        zoom: camera.zoom,
        pitch: camera.pitch,
        bearing: camera.bearing,
      };
      stateRef.current = next;
      setViewState(next);
      syncUrlWithState(next);
    },
    [],
  );

  const toggleFeatureLayer = useCallback(
    (layerId: FeatureLayerId) => {
      updateState((prev) => {
        const exists = prev.featureLayers.includes(layerId);
        const featureLayers = exists
          ? prev.featureLayers.filter((id) => id !== layerId)
          : FEATURE_LAYER_ORDER.filter(
              (id) => id === layerId || prev.featureLayers.includes(id),
            );
        return { ...prev, featureLayers };
      });
    },
    [updateState],
  );

  const setBasemap = useCallback(
    (basemap: BasemapId) => {
      updateState((prev) => ({ ...prev, basemap }));
    },
    [updateState],
  );

  const setTheme = useCallback(
    (theme: MapThemeId) => {
      updateState((prev) => ({
        ...prev,
        theme: theme === DEFAULT_MAP_THEME ? undefined : theme,
      }));
    },
    [updateState],
  );

  const setSelectedDayParam = useCallback(
    (selectedDay: string | undefined) => {
      updateState((prev) => {
        if (prev.selectedDay === selectedDay) return prev;
        if (!selectedDay) {
          const rest = { ...prev };
          delete (rest as { selectedDay?: string }).selectedDay;
          return rest;
        }
        return { ...prev, selectedDay };
      });
    },
    [updateState],
  );

  const toggleOverlayLayer = useCallback(
    (layerId: OverlayLayerId) => {
      updateState((prev) => {
        const exists = prev.layers.includes(layerId);
        const layers = exists
          ? prev.layers.filter((id) => id !== layerId)
          : OVERLAY_ORDER.filter((id) => id === layerId || prev.layers.includes(id));
        return { ...prev, layers };
      });
    },
    [updateState],
  );

  const changeOverlayOpacity = useCallback(
    (layerId: OverlayLayerId, opacity: number) => {
      updateState((prev) =>
        layerId === "steepness"
          ? { ...prev, steepnessOpacity: opacity }
          : { ...prev, runoutOpacity: opacity },
      );
    },
    [updateState],
  );

  const toggleHillshade = useCallback(
    (defaultOn: boolean) => {
      updateState((prev) => {
        const next = !resolveHillshade(prev, defaultOn);
        return { ...prev, hillshade: next === defaultOn ? undefined : next };
      });
    },
    [updateState],
  );

  const resetCameraToSogndal = useCallback(() => {
    updateState((prev) => ({
      ...prev,
      lat: SOGNDAL_CENTER.lat,
      lng: SOGNDAL_CENTER.lng,
      zoom: SOGNDAL_CENTER.zoom,
      bearing: 0,
      ...(prev.terrain3d ? {} : { pitch: 0 }),
    }));
  }, [updateState]);

  return {
    viewState,
    stateRef,
    applyInitialState,
    updateState,
    commitCamera,
    toggleFeatureLayer,
    setBasemap,
    setTheme,
    setSelectedDayParam,
    toggleOverlayLayer,
    changeOverlayOpacity,
    toggleHillshade,
    resetCameraToSogndal,
  };
}
