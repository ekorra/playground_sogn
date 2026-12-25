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
import {
  areCamerasAtSameSite,
  compareCamerasFjellFirst,
  compareSiblingCameras,
  countCameraIssues,
  groupCamerasBySite,
  shouldFetchCameras,
} from "@/lib/cameras/view-model";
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
  readonly themeOpen?: boolean;
  readonly onToggleEnabled: () => void;
  readonly selection: MapSelection;
  readonly weatherData: VegvesenWeatherResponse | null;
  readonly onSelectCameraId: (cameraId: string) => void;
  readonly onClearCameraSelection: () => void;
}

/**
 * Styrer lazy henting av Vegvesen- og lokale webkameraer (når temaet åpnes
 * eller kartlaget slås på), filtrering, gruppering, nærmeste vegværstasjon
 * og kartlagssynkronisering.
 */
export function useCameras({
  mapRef,
  styleLoadedRef,
  enabled,
  themeOpen = false,
  onToggleEnabled,
  selection,
  weatherData,
  onSelectCameraId,
  onClearCameraSelection,
}: UseCamerasParams) {
  const camerasEnabledRef = useRef(false);
  const filteredCamerasRef = useRef<readonly CameraFeature[]>([]);
  const selectedCameraIdRef = useRef<string | null>(null);
  const fetchedTickRef = useRef<number | null>(null);

  const [cameraSourceFilter, setCameraSourceFilter] =
    useState<CameraSourceFilter>("all");
  const [camerasAvailableOnly, setCamerasAvailableOnly] = useState(false);
  const [camerasData, setCamerasData] = useState<VegvesenCamerasResponse | null>(null);
  const [localCameras, setLocalCameras] = useState<readonly CameraFeature[]>([]);
  const [camerasLoading, setCamerasLoading] = useState(false);
  const [camerasError, setCamerasError] = useState<string | null>(null);
  const [localCamerasError, setLocalCamerasError] = useState<string | null>(null);
  const [camerasRefreshTick, setCamerasRefreshTick] = useState(0);
  const [camerasImageVersion, setCamerasImageVersion] = useState<number | null>(null);
  const [lastSelected, setLastSelected] = useState<CameraFeature | null>(null);

  const selectedCameraId = selection.kind === "camera" ? selection.cameraId : null;
  const shouldLoad = enabled || themeOpen;

  const allCameras = useMemo<readonly CameraFeature[]>(() => {
    return [...localCameras, ...(camerasData?.features ?? [])].sort(
      compareCamerasFjellFirst,
    );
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

  const cameraGroups = useMemo(
    () => groupCamerasBySite(filteredCameras),
    [filteredCameras],
  );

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
    return allCameras
      .filter((feature) => areCamerasAtSameSite(selectedCamera, feature))
      .sort(compareSiblingCameras);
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
    const prevFetchedTick = fetchedTickRef.current;
    if (
      !shouldFetchCameras({
        layerEnabled: shouldLoad,
        themeOpen: shouldLoad,
        lastFetchedTick: prevFetchedTick,
        refreshTick: camerasRefreshTick,
      })
    ) {
      return;
    }

    const controller = new AbortController();
    let settled = false;
    fetchedTickRef.current = camerasRefreshTick;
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
          settled = true;
          setCamerasLoading(false);
        }
      });

    return () => {
      controller.abort();
      if (!settled) {
        fetchedTickRef.current = prevFetchedTick;
      }
    };
  }, [shouldLoad, camerasRefreshTick]);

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

  const handleShowCameraInMap = useCallback(
    (feature: CameraFeature) => {
      if (!enabled) {
        onToggleEnabled();
      }
      onClearCameraSelection();
      const map = mapRef.current;
      if (map) {
        const [lng, lat] = feature.geometry.coordinates;
        map.easeTo({
          center: [lng, lat],
          zoom: Math.max(map.getZoom(), 12.5),
          duration: 450,
        });
      }
    },
    [enabled, mapRef, onClearCameraSelection, onToggleEnabled],
  );

  const handleToggleCameras = useCallback(() => {
    if (enabled && !themeOpen) {
      onClearCameraSelection();
    }
    onToggleEnabled();
  }, [enabled, themeOpen, onClearCameraSelection, onToggleEnabled]);

  const handleRefreshCameras = useCallback(() => {
    setCamerasImageVersion((prev) => Math.max(Date.now(), (prev ?? 0) + 1));
    setCamerasRefreshTick((prev) => prev + 1);
  }, []);

  const issueCounts = useMemo(
    () => countCameraIssues(sourceFilteredCameras),
    [sourceFilteredCameras],
  );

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
    cameraGroups,
    totalCameraCount: sourceFilteredCameras.length,
    staleCameraCount: issueCounts.staleCount,
    unavailableCameraCount: issueCounts.unavailableCount,
    camerasLoading,
    camerasError,
    localCamerasError,
    camerasImageVersion,
    selectedCamera,
    siblingCameras,
    nearbyWeather,
    camerasMapRefs,
    handleToggleCameras,
    handleRefreshCameras,
    handleSelectCamera,
    handleShowCameraInMap,
  };
}
