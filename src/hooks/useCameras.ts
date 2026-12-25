"use client";

import {
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type maplibregl from "maplibre-gl";
import { localCameraToFeature } from "@/lib/cameras/local-cameras";
import { distanceKm } from "@/lib/geo";
import {
  VEGVESEN_CAMERAS_SOURCE_ID,
  syncVegvesenCamerasLayer,
} from "@/lib/vegvesen/vegvesen-map-layer";
import type {
  CameraFeature,
  CameraSourceFilter,
  LocalCamerasResponse,
} from "@/types/cameras";
import { resolveSelectedEntity, type MapSelection } from "@/types/selection";
import type {
  VegvesenCamerasResponse,
  VegvesenWeatherResponse,
  VegvesenWeatherStation,
} from "@/types/vegvesen";

const NEARBY_WEATHER_MAX_KM = 2.0;

function getCameraSitePrefix(cameraId: string): string | null {
  const match = /^(\d+)_\d+$/.exec(cameraId);
  return match ? match[1] : null;
}

const getCameraId = (feature: CameraFeature) => feature.id;

export interface CamerasMapRefs {
  readonly camerasEnabledRef: RefObject<boolean>;
  readonly filteredCamerasRef: RefObject<readonly CameraFeature[]>;
  readonly selectedCameraIdRef: RefObject<string | null>;
}

interface UseCamerasParams {
  readonly mapRef: RefObject<maplibregl.Map | null>;
  readonly styleLoadedRef: RefObject<boolean>;
  readonly enabled: boolean;
  readonly onToggleEnabled: () => void;
  readonly selection: MapSelection;
  readonly weatherData: VegvesenWeatherResponse | null;
  readonly onSelectCameraId: (cameraId: string) => void;
  readonly onClearCameraSelection: () => void;
}

/**
 * Styrer lazy henting av Vegvesen- og lokale webkameraer, filtrering,
 * søskenretninger, nærmeste vegværstasjon og kartlagssynkronisering.
 */
export function useCameras({
  mapRef,
  styleLoadedRef,
  enabled,
  onToggleEnabled,
  selection,
  weatherData,
  onSelectCameraId,
  onClearCameraSelection,
}: UseCamerasParams) {
  const camerasEnabledRef = useRef(false);
  const filteredCamerasRef = useRef<readonly CameraFeature[]>([]);
  const selectedCameraIdRef = useRef<string | null>(null);

  const [cameraSourceFilter, setCameraSourceFilter] =
    useState<CameraSourceFilter>("all");
  const [camerasAvailableOnly, setCamerasAvailableOnly] = useState(false);
  const [camerasData, setCamerasData] = useState<VegvesenCamerasResponse | null>(null);
  const [localCameras, setLocalCameras] = useState<readonly CameraFeature[]>([]);
  const [camerasLoading, setCamerasLoading] = useState(false);
  const [camerasError, setCamerasError] = useState<string | null>(null);
  const [localCamerasError, setLocalCamerasError] = useState<string | null>(null);
  const [camerasRefreshTick, setCamerasRefreshTick] = useState(0);
  const [lastSelected, setLastSelected] = useState<CameraFeature | null>(null);

  const selectedCameraId = selection.kind === "camera" ? selection.cameraId : null;

  const allCameras = useMemo<readonly CameraFeature[]>(() => {
    return [...localCameras, ...(camerasData?.features ?? [])];
  }, [localCameras, camerasData]);

  const sourceFilteredCameras = useMemo<readonly CameraFeature[]>(() => {
    if (cameraSourceFilter === "all") return allCameras;
    return allCameras.filter(
      (feature) => feature.properties.provider === cameraSourceFilter,
    );
  }, [allCameras, cameraSourceFilter]);

  const filteredCameras = useMemo<readonly CameraFeature[]>(() => {
    if (!camerasAvailableOnly) return sourceFilteredCameras;
    return sourceFilteredCameras.filter(
      (feature) => feature.properties.status === "available",
    );
  }, [sourceFilteredCameras, camerasAvailableOnly]);

  const selectedCamera = useMemo(
    () =>
      resolveSelectedEntity(selectedCameraId, allCameras, getCameraId, lastSelected),
    [selectedCameraId, allCameras, lastSelected],
  );

  useEffect(() => {
    if (selectedCamera) {
      setLastSelected((prev) => (prev === selectedCamera ? prev : selectedCamera));
    } else if (selectedCameraId === null) {
      setLastSelected((prev) => (prev === null ? prev : null));
    }
  }, [selectedCamera, selectedCameraId]);

  const siblingCameras = useMemo<readonly CameraFeature[]>(() => {
    if (!selectedCamera) return [];
    const targetProvider = selectedCamera.properties.provider;
    const targetPrefix =
      targetProvider === "vegvesen" ? getCameraSitePrefix(selectedCamera.id) : null;
    const targetLat = selectedCamera.properties.lat.toFixed(4);
    const targetLon = selectedCamera.properties.lon.toFixed(4);

    return allCameras.filter((feature) => {
      if (feature.properties.provider !== targetProvider) return false;
      const sameSpot =
        feature.properties.lat.toFixed(4) === targetLat &&
        feature.properties.lon.toFixed(4) === targetLon;
      if (sameSpot) return true;
      if (!targetPrefix) return false;
      return getCameraSitePrefix(feature.id) === targetPrefix;
    });
  }, [selectedCamera, allCameras]);

  const nearbyWeather = useMemo<VegvesenWeatherStation | null>(() => {
    if (!selectedCamera || !weatherData || weatherData.features.length === 0) {
      return null;
    }
    let closest: VegvesenWeatherStation | null = null;
    let minDistance = Number.POSITIVE_INFINITY;
    for (const feature of weatherData.features) {
      const d = distanceKm(
        selectedCamera.properties.lat,
        selectedCamera.properties.lon,
        feature.properties.lat,
        feature.properties.lon,
      );
      if (d <= NEARBY_WEATHER_MAX_KM && d < minDistance) {
        minDistance = d;
        closest = feature.properties;
      }
    }
    return closest;
  }, [selectedCamera, weatherData]);

  useEffect(() => {
    camerasEnabledRef.current = enabled;
    filteredCamerasRef.current = filteredCameras;
    selectedCameraIdRef.current = selectedCamera?.id ?? null;
  }, [enabled, filteredCameras, selectedCamera]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const controller = new AbortController();
    const fetchCache: RequestCache = camerasRefreshTick > 0 ? "no-store" : "default";
    setCamerasLoading(true);
    setCamerasError(null);
    setLocalCamerasError(null);

    Promise.allSettled([
      fetch("/api/vegvesen/cameras", {
        signal: controller.signal,
        cache: fetchCache,
      }).then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return (await response.json()) as VegvesenCamerasResponse;
      }),
      fetch("/api/cameras/local", {
        signal: controller.signal,
        cache: fetchCache,
      }).then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return (await response.json()) as LocalCamerasResponse;
      }),
    ])
      .then(([vegvesenResult, localResult]) => {
        if (controller.signal.aborted) return;

        if (vegvesenResult.status === "fulfilled") {
          setCamerasData(vegvesenResult.value);
        } else {
          const reason: unknown = vegvesenResult.reason;
          if (!(reason instanceof DOMException && reason.name === "AbortError")) {
            setCamerasError(
              "Kunne ikke hente vegkameraer fra Statens vegvesen akkurat nå.",
            );
          }
        }

        if (localResult.status === "fulfilled") {
          setLocalCameras(localResult.value.cameras.map(localCameraToFeature));
        } else {
          const reason: unknown = localResult.reason;
          if (!(reason instanceof DOMException && reason.name === "AbortError")) {
            setLocalCamerasError("Kunne ikke hente lokale webkameraer akkurat nå.");
          }
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCamerasLoading(false);
        }
      });

    return () => controller.abort();
  }, [enabled, camerasRefreshTick]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;
    if (!enabled && !map.getSource(VEGVESEN_CAMERAS_SOURCE_ID)) return;

    syncVegvesenCamerasLayer(
      map,
      filteredCameras,
      enabled,
      selectedCamera?.id ?? null,
    );
  }, [mapRef, styleLoadedRef, filteredCameras, enabled, selectedCamera]);

  const handleSelectCamera = useCallback(
    (feature: CameraFeature) => {
      setLastSelected(feature);
      onSelectCameraId(feature.id);
      const map = mapRef.current;
      if (map) {
        const [lng, lat] = feature.geometry.coordinates;
        map.easeTo({
          center: [lng, lat],
          zoom: Math.max(map.getZoom(), 11.5),
          duration: 450,
        });
      }
    },
    [mapRef, onSelectCameraId],
  );

  const handleToggleCameras = useCallback(() => {
    if (enabled) {
      onClearCameraSelection();
    }
    onToggleEnabled();
  }, [enabled, onClearCameraSelection, onToggleEnabled]);

  const handleRefreshCameras = useCallback(() => {
    setCamerasRefreshTick((prev) => prev + 1);
  }, []);

  const staleCameraCount = sourceFilteredCameras.filter(
    (feature) =>
      feature.properties.provider === "vegvesen" &&
      feature.properties.freshness === "stale",
  ).length;
  const unavailableCameraCount = sourceFilteredCameras.filter(
    (feature) =>
      feature.properties.provider === "vegvesen" &&
      feature.properties.status === "unavailable",
  ).length;

  const camerasMapRefs = useMemo<CamerasMapRefs>(
    () => ({
      camerasEnabledRef,
      filteredCamerasRef,
      selectedCameraIdRef,
    }),
    [],
  );

  return {
    cameraSourceFilter,
    setCameraSourceFilter,
    camerasAvailableOnly,
    setCamerasAvailableOnly,
    camerasData,
    visibleCameras: filteredCameras,
    totalCameraCount: sourceFilteredCameras.length,
    staleCameraCount,
    unavailableCameraCount,
    camerasLoading,
    camerasError,
    localCamerasError,
    selectedCamera,
    siblingCameras,
    nearbyWeather,
    camerasMapRefs,
    handleToggleCameras,
    handleRefreshCameras,
    handleSelectCamera,
  };
}
