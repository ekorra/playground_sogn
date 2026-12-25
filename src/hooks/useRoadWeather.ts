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
  VEGVESEN_WEATHER_SOURCE_ID,
  syncVegvesenWeatherLayer,
} from "@/lib/vegvesen/vegvesen-map-layer";
import { resolveSelectedEntity, type MapSelection } from "@/types/selection";
import type {
  VegvesenWeatherFeature,
  VegvesenWeatherResponse,
} from "@/types/vegvesen";

const getRoadStationId = (feature: VegvesenWeatherFeature) => feature.id;

export interface RoadWeatherMapRefs {
  readonly weatherEnabledRef: RefObject<boolean>;
  readonly weatherResponseRef: RefObject<VegvesenWeatherResponse | null>;
  readonly weatherFeaturesRef: RefObject<readonly VegvesenWeatherFeature[]>;
  readonly selectedWeatherStationIdRef: RefObject<string | null>;
}

interface UseRoadWeatherParams {
  readonly mapRef: RefObject<maplibregl.Map | null>;
  readonly styleLoadedRef: RefObject<boolean>;
  readonly enabled: boolean;
  readonly onToggleEnabled: () => void;
  readonly selection: MapSelection;
  readonly onSelectRoadStationId: (stationId: string) => void;
  readonly onClearRoadStationSelection: () => void;
}

/**
 * Styrer lazy henting, kartlagssynkronisering og valg av vegværstasjoner
 * fra Statens vegvesen.
 */
export function useRoadWeather({
  mapRef,
  styleLoadedRef,
  enabled,
  onToggleEnabled,
  selection,
  onSelectRoadStationId,
  onClearRoadStationSelection,
}: UseRoadWeatherParams) {
  const weatherEnabledRef = useRef(false);
  const weatherFeaturesRef = useRef<readonly VegvesenWeatherFeature[]>([]);
  const weatherResponseRef = useRef<VegvesenWeatherResponse | null>(null);
  const selectedWeatherStationIdRef = useRef<string | null>(null);

  const [weatherData, setWeatherData] = useState<VegvesenWeatherResponse | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [weatherRefreshTick, setWeatherRefreshTick] = useState(0);
  const [lastSelected, setLastSelected] = useState<VegvesenWeatherFeature | null>(null);

  const selectedRoadStationId =
    selection.kind === "roadStation" ? selection.stationId : null;

  const selectedWeatherStation = useMemo(
    () =>
      resolveSelectedEntity(
        selectedRoadStationId,
        weatherData?.features ?? [],
        getRoadStationId,
        lastSelected,
      ),
    [selectedRoadStationId, weatherData, lastSelected],
  );

  useEffect(() => {
    if (selectedWeatherStation) {
      setLastSelected((prev) =>
        prev === selectedWeatherStation ? prev : selectedWeatherStation,
      );
    } else if (selectedRoadStationId === null) {
      setLastSelected((prev) => (prev === null ? prev : null));
    }
  }, [selectedWeatherStation, selectedRoadStationId]);

  useEffect(() => {
    weatherEnabledRef.current = enabled;
    weatherResponseRef.current = weatherData;
    weatherFeaturesRef.current = weatherData?.features ?? [];
    selectedWeatherStationIdRef.current = selectedWeatherStation?.id ?? null;
  }, [enabled, weatherData, selectedWeatherStation]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const controller = new AbortController();
    setWeatherLoading(true);
    setWeatherError(null);

    fetch("/api/vegvesen/weather", {
      signal: controller.signal,
      cache: weatherRefreshTick > 0 ? "no-store" : "default",
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const json = (await response.json()) as VegvesenWeatherResponse;
        setWeatherData(json);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setWeatherError(
          "Kunne ikke hente vegværstasjoner fra Statens vegvesen akkurat nå.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setWeatherLoading(false);
        }
      });

    return () => controller.abort();
  }, [enabled, weatherRefreshTick]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;
    if (!enabled && !map.getSource(VEGVESEN_WEATHER_SOURCE_ID)) return;

    syncVegvesenWeatherLayer(
      map,
      weatherData,
      enabled,
      selectedWeatherStation?.id ?? null,
    );
  }, [mapRef, styleLoadedRef, weatherData, enabled, selectedWeatherStation]);

  const handleSelectWeatherStation = useCallback(
    (feature: VegvesenWeatherFeature) => {
      setLastSelected(feature);
      onSelectRoadStationId(feature.id);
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
    [mapRef, onSelectRoadStationId],
  );

  const handleToggleWeather = useCallback(() => {
    if (enabled) {
      onClearRoadStationSelection();
    }
    onToggleEnabled();
  }, [enabled, onClearRoadStationSelection, onToggleEnabled]);

  const handleRefreshWeather = useCallback(() => {
    setWeatherRefreshTick((prev) => prev + 1);
  }, []);

  const roadWeatherMapRefs = useMemo<RoadWeatherMapRefs>(
    () => ({
      weatherEnabledRef,
      weatherResponseRef,
      weatherFeaturesRef,
      selectedWeatherStationIdRef,
    }),
    [],
  );

  return {
    weatherData,
    weatherStations: weatherData?.features ?? [],
    weatherLoading,
    weatherError,
    selectedWeatherStation,
    roadWeatherMapRefs,
    handleToggleWeather,
    handleRefreshWeather,
    handleSelectWeatherStation,
  };
}
