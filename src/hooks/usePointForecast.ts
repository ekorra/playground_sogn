"use client";

import {
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import maplibregl from "maplibre-gl";
import type { SkiSpot } from "@/config/ski-spots";
import type { PointSelectionMode } from "@/hooks/useMapSelection";
import type { MapSelection, PointSelection } from "@/types/selection";
import type {
  PointWeatherForecast,
  WeatherStationObservation,
} from "@/types/weather";

const WEATHER_STALE_REFRESH_MS = 60 * 60 * 1000;

export interface WeatherPointOptions {
  readonly lat: number;
  readonly lon: number;
  readonly altitude?: number;
  readonly label?: string;
  readonly spotId?: string | null;
}

interface UsePointForecastParams {
  readonly mapRef: RefObject<maplibregl.Map | null>;
  readonly selection: MapSelection;
  readonly pointMode: PointSelectionMode | null;
  readonly onSelectPoint: (point: PointSelection, mode: PointSelectionMode) => void;
  readonly onStopOrbitSweep: (commit: boolean) => void;
}

/**
 * Henter punkt-værvarsel fra `/api/weather` for valgt værpunkt, styrer
 * punktmarkøren på kartet, avbryter foreldede kall ved valgbytte og
 * oppdaterer automatisk ved retur til fanen hvis varselet er eldre enn 60 min.
 */
export function usePointForecast({
  mapRef,
  selection,
  pointMode,
  onSelectPoint,
  onStopOrbitSweep,
}: UsePointForecastParams) {
  const weatherAbortRef = useRef<AbortController | null>(null);
  const lastWeatherQueryRef = useRef<WeatherPointOptions | null>(null);
  const weatherFetchedAtRef = useRef<string | null>(null);
  const pointMarkerRef = useRef<maplibregl.Marker | null>(null);

  const [weatherForecast, setWeatherForecast] =
    useState<PointWeatherForecast | null>(null);
  const [forecastLoading, setForecastLoading] = useState(false);
  const [forecastError, setForecastError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const clearPointMarker = useCallback(() => {
    if (pointMarkerRef.current) {
      pointMarkerRef.current.remove();
      pointMarkerRef.current = null;
    }
  }, []);

  const placePointMarker = useCallback(
    (lat: number, lon: number) => {
      const map = mapRef.current;
      if (!map) return;
      clearPointMarker();
      const el = document.createElement("div");
      el.setAttribute("data-testid", "selected-weather-point");
      el.className =
        "h-4 w-4 rounded-full border-2 border-white bg-sky-500 shadow-lg ring-4 ring-sky-400/35";
      pointMarkerRef.current = new maplibregl.Marker({ element: el })
        .setLngLat([lon, lat])
        .addTo(map);
    },
    [mapRef, clearPointMarker],
  );

  const fetchWeatherForPoint = useCallback(
    (options: WeatherPointOptions) => {
      onSelectPoint(
        {
          kind: "point",
          lat: options.lat,
          lng: options.lon,
          altitudeM: options.altitude ?? null,
          label: options.label ?? null,
          spotId: options.spotId ?? null,
        },
        "weather",
      );
    },
    [onSelectPoint],
  );

  const handleSelectSkiSpot = useCallback(
    (spot: SkiSpot) => {
      onStopOrbitSweep(false);
      const map = mapRef.current;
      if (map) {
        map.flyTo({
          center: [spot.lon, spot.lat],
          zoom: Math.max(map.getZoom(), 12),
          duration: 600,
        });
      }
      fetchWeatherForPoint({
        lat: spot.lat,
        lon: spot.lon,
        altitude: spot.elevationM,
        label: spot.name,
        spotId: spot.id,
      });
    },
    [mapRef, fetchWeatherForPoint, onStopOrbitSweep],
  );

  const handleRequestStationForecast = useCallback(
    (station: WeatherStationObservation) => {
      fetchWeatherForPoint({
        lat: station.lat,
        lon: station.lon,
        altitude: station.elevationM ?? undefined,
        label: station.name,
        spotId: null,
      });
    },
    [fetchWeatherForPoint],
  );

  useEffect(() => {
    const isWeatherPoint = selection.kind === "point" && pointMode === "weather";
    if (!isWeatherPoint) {
      weatherAbortRef.current?.abort();
      weatherAbortRef.current = null;
      lastWeatherQueryRef.current = null;
      weatherFetchedAtRef.current = null;
      clearPointMarker();
      setWeatherForecast(null);
      setForecastLoading(false);
      setForecastError(null);
      return;
    }

    const options: WeatherPointOptions = {
      lat: selection.lat,
      lon: selection.lng,
      altitude: selection.altitudeM ?? undefined,
      label: selection.label ?? undefined,
      spotId: selection.spotId,
    };

    weatherAbortRef.current?.abort();
    const controller = new AbortController();
    weatherAbortRef.current = controller;
    lastWeatherQueryRef.current = options;
    weatherFetchedAtRef.current = null;

    setForecastLoading(true);
    setForecastError(null);
    setWeatherForecast(null);
    placePointMarker(options.lat, options.lon);

    const query = new URLSearchParams({
      lat: options.lat.toFixed(4),
      lon: options.lon.toFixed(4),
    });
    if (options.altitude !== undefined) {
      query.set("altitude", String(Math.round(options.altitude)));
    }
    if (options.label) {
      query.set("label", options.label);
    }

    fetch(`/api/weather?${query.toString()}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const json = (await response.json()) as PointWeatherForecast;
        if (controller.signal.aborted) {
          return;
        }
        weatherFetchedAtRef.current = json.fetchedAt;
        setWeatherForecast(json);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setForecastError("Kunne ikke hente værvarsel fra MET akkurat nå.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setForecastLoading(false);
        }
      });

    return () => {
      controller.abort();
      if (weatherAbortRef.current === controller) {
        weatherAbortRef.current = null;
      }
      clearPointMarker();
    };
  }, [selection, pointMode, refreshTick, clearPointMarker, placePointMarker]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      const lastQuery = lastWeatherQueryRef.current;
      const fetchedAt = weatherFetchedAtRef.current;
      if (!lastQuery || !fetchedAt) return;
      const fetchedMs = Date.parse(fetchedAt);
      if (Number.isNaN(fetchedMs)) return;
      if (Date.now() - fetchedMs > WEATHER_STALE_REFRESH_MS) {
        setRefreshTick((prev) => prev + 1);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  const selectedSpotId =
    selection.kind === "point" && pointMode === "weather" ? selection.spotId : null;

  return {
    selectedSpotId,
    weatherForecast,
    forecastLoading,
    forecastError,
    fetchWeatherForPoint,
    handleSelectSkiSpot,
    handleRequestStationForecast,
  };
}
