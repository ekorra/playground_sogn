"use client";

import {
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import maplibregl from "maplibre-gl";
import { formatShortTemperature, formatTemperature } from "@/lib/format";
import { resolveSelectedEntity, type MapSelection } from "@/types/selection";
import type {
  StationsApiResponse,
  WeatherStationObservation,
} from "@/types/weather";

const getStationId = (station: WeatherStationObservation) => station.id;

interface UseStationsParams {
  readonly mapRef: RefObject<maplibregl.Map | null>;
  readonly enabled: boolean;
  readonly onToggleEnabled: () => void;
  readonly selection: MapSelection;
  readonly onSelectStationId: (stationId: string) => void;
  readonly onClearStationSelection: () => void;
}

/**
 * Styrer lazy henting av Frost-målestasjoner, DOM-markører med ren
 * ytre wrapper-`<div>` (AGENTS.md §8) og valg via ID.
 */
export function useStations({
  mapRef,
  enabled,
  onToggleEnabled,
  selection,
  onSelectStationId,
  onClearStationSelection,
}: UseStationsParams) {
  const stationMarkersRef = useRef<maplibregl.Marker[]>([]);

  const [stationsData, setStationsData] = useState<StationsApiResponse | null>(null);
  const [stationsLoading, setStationsLoading] = useState(false);
  const [stationsError, setStationsError] = useState<string | null>(null);
  const [lastSelected, setLastSelected] = useState<WeatherStationObservation | null>(
    null,
  );

  const selectedStationId = selection.kind === "station" ? selection.stationId : null;

  const selectedStation = useMemo(
    () =>
      resolveSelectedEntity(
        selectedStationId,
        stationsData?.stations ?? [],
        getStationId,
        lastSelected,
      ),
    [selectedStationId, stationsData, lastSelected],
  );

  useEffect(() => {
    if (selectedStation) {
      setLastSelected((prev) => (prev === selectedStation ? prev : selectedStation));
    } else if (selectedStationId === null) {
      setLastSelected((prev) => (prev === null ? prev : null));
    }
  }, [selectedStation, selectedStationId]);

  const handleSelectStation = useCallback(
    (station: WeatherStationObservation) => {
      setLastSelected(station);
      onSelectStationId(station.id);
    },
    [onSelectStationId],
  );

  const handleSelectStationFromList = useCallback(
    (station: WeatherStationObservation) => {
      handleSelectStation(station);
      const map = mapRef.current;
      if (map) {
        map.easeTo({
          center: [station.lon, station.lat],
          zoom: Math.max(map.getZoom(), 11.5),
          duration: 450,
        });
      }
    },
    [mapRef, handleSelectStation],
  );

  const handleToggleStations = useCallback(() => {
    if (enabled) {
      onClearStationSelection();
    }
    onToggleEnabled();
  }, [enabled, onClearStationSelection, onToggleEnabled]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const controller = new AbortController();
    setStationsLoading(true);
    setStationsError(null);

    fetch("/api/stations", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const json = (await response.json()) as StationsApiResponse;
        setStationsData(json);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setStationsError("Kunne ikke hente målestasjoner fra Frost akkurat nå.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setStationsLoading(false);
        }
      });

    return () => controller.abort();
  }, [enabled]);

  useEffect(() => {
    for (const marker of stationMarkersRef.current) {
      marker.remove();
    }
    stationMarkersRef.current = [];

    const map = mapRef.current;
    if (!map || !enabled || !stationsData || !stationsData.configured) {
      return;
    }

    const nextMarkers: maplibregl.Marker[] = [];

    for (const station of stationsData.stations) {
      const wrapper = document.createElement("div");
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("data-testid", `station-marker-${station.id}`);

      const tempText =
        station.temperatureC !== null
          ? formatTemperature(station.temperatureC)
          : "ingen temperatur";
      const badgeText =
        station.temperatureC !== null
          ? formatShortTemperature(station.temperatureC, 1)
          : "•";

      button.setAttribute(
        "aria-label",
        `Værstasjon ${station.name}: ${tempText}`,
      );

      const isCold = station.temperatureC !== null && station.temperatureC <= 0;
      const isSelected = selectedStation?.id === station.id;

      button.className = [
        "block cursor-pointer rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold shadow-lg transition hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300",
        isCold
          ? "border-sky-300 bg-sky-600/95 text-white"
          : station.temperatureC !== null
            ? "border-amber-400/90 bg-slate-900/95 text-amber-200"
            : "border-slate-500 bg-slate-800/95 text-slate-200",
        isSelected ? "ring-2 ring-white" : "",
      ]
        .filter(Boolean)
        .join(" ");

      button.textContent = badgeText;
      button.addEventListener("pointerdown", (event) => {
        event.stopPropagation();
      });
      button.addEventListener("mousedown", (event) => {
        event.stopPropagation();
      });
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        handleSelectStation(station);
      });

      wrapper.appendChild(button);
      const marker = new maplibregl.Marker({ element: wrapper })
        .setLngLat([station.lon, station.lat])
        .addTo(map);
      nextMarkers.push(marker);
    }

    stationMarkersRef.current = nextMarkers;

    return () => {
      for (const marker of nextMarkers) {
        marker.remove();
      }
      if (stationMarkersRef.current === nextMarkers) {
        stationMarkersRef.current = [];
      }
    };
  }, [mapRef, enabled, stationsData, selectedStation, handleSelectStation]);

  return {
    stationsData,
    stationsLoading,
    stationsError,
    selectedStation,
    handleToggleStations,
    handleSelectStationFromList,
  };
}
