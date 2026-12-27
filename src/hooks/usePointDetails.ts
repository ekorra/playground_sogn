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
import type { SkiSpot } from "@/config/ski-spots";
import {
  POINT_WATER_SNOW_ERROR,
  type SnowQueryPeriod,
  computePointSnowPeriod,
  computeRevealPanDeltaY,
  doesPeriodCoverDate,
  doesPeriodCoverDayStrip,
  doesPeriodCoverRange,
} from "@/lib/point-card";
import { clampMapPadding, type MapPadding } from "@/lib/ui/sheet";
import type { MapSelection, PointSelection } from "@/types/selection";
import type { SnowPointResponse } from "@/types/snow";
import type {
  PointWeatherForecast,
  WeatherStationObservation,
} from "@/types/weather";

const WEATHER_STALE_REFRESH_MS = 60 * 60 * 1000;

export interface SelectPointOptions {
  readonly lat: number;
  readonly lon: number;
  readonly altitude?: number | null;
  readonly label?: string | null;
  readonly spotId?: string | null;
  /** Fly kartet til punktet (brukes av Vær-listen og fremtidig søk / `task-030`). */
  readonly flyTo?: boolean;
  readonly minZoom?: number;
}

interface WeatherFetchState {
  readonly key: string;
  readonly data: PointWeatherForecast | null;
  readonly loading: boolean;
  readonly error: string | null;
}

interface SnowFetchState {
  readonly pointKey: string;
  readonly period: SnowQueryPeriod;
  readonly customKey: string | null;
  readonly data: SnowPointResponse | null;
  readonly loading: boolean;
  readonly error: string | null;
  readonly retryable: boolean;
}

interface UsePointDetailsParams {
  readonly mapRef: RefObject<maplibregl.Map | null>;
  readonly selection: MapSelection;
  readonly onSelectPoint: (point: PointSelection) => void;
  readonly onStopOrbitSweep: (commit: boolean) => void;
  readonly todayOslo: string;
  readonly selectedDay: string;
  /** Overstyrt snøperiode fra Snø-temaet (f.eks. 30 dager, sesong, egne datoer). */
  readonly preferredSnowPeriod?: SnowQueryPeriod | null;
  readonly isDesktop: boolean;
  readonly mobileSheetHalfHeightPx: number;
  readonly mobilePointMapPadding?: MapPadding;
}

/**
 * Samlet data- og markørhook for `PointCard` (Spec 14, `task-029`):
 * - Henter `/api/weather` og `/api/snow/point` parallelt med egne `AbortController`-e
 *   og uavhengige laste-/feil-/prøv-igjen-tilstander.
 * - Unngår nytt snøkall ved dagbytte innenfor allerede hentet periode.
 * - Viser én felles 26 px `ink`-markør (`data-testid="selected-weather-point"`)
 *   innpakket i ren `<div>` (uten transform-klasser på rotelementet).
 * - Flytter kartet med `easeTo` bare hvis punktet ellers ville ligge under kortet/arket.
 * - Eksponerer `selectPoint` for Vær-listen, Frost-stasjon, søk (`task-030`) og posisjon (`task-031`).
 */
export function usePointDetails({
  mapRef,
  selection,
  onSelectPoint,
  onStopOrbitSweep,
  todayOslo,
  selectedDay,
  preferredSnowPeriod = null,
  isDesktop,
  mobileSheetHalfHeightPx,
  mobilePointMapPadding,
}: UsePointDetailsParams) {
  const weatherAbortRef = useRef<AbortController | null>(null);
  const snowAbortRef = useRef<AbortController | null>(null);
  const weatherFetchedAtRef = useRef<string | null>(null);
  const pointMarkerRef = useRef<maplibregl.Marker | null>(null);
  const cardElRef = useRef<HTMLElement | null>(null);
  const pendingRevealPointRef = useRef<{
    readonly pointKey: string;
    readonly skipPan: boolean;
  } | null>(null);

  const [weatherState, setWeatherState] = useState<WeatherFetchState | null>(null);
  const [snowState, setSnowState] = useState<SnowFetchState | null>(null);
  const [weatherRefreshTick, setWeatherRefreshTick] = useState(0);
  const [snowRefreshTick, setSnowRefreshTick] = useState(0);
  const snowForceRefreshTickRef = useRef(0);

  const pointSelection = selection.kind === "point" ? selection : null;
  const pointKey = pointSelection
    ? `${pointSelection.lat.toFixed(5)}:${pointSelection.lng.toFixed(5)}`
    : null;
  const weatherQueryKey = pointSelection
    ? `${pointSelection.lat.toFixed(4)}:${pointSelection.lng.toFixed(4)}:${
        pointSelection.altitudeM !== null ? Math.round(pointSelection.altitudeM) : ""
      }:${pointSelection.label ?? ""}`
    : null;

  const customPeriodKey = preferredSnowPeriod
    ? `${preferredSnowPeriod.from}:${preferredSnowPeriod.to}`
    : null;

  const targetSnowPeriod = useMemo<SnowQueryPeriod>(
    () => preferredSnowPeriod ?? computePointSnowPeriod(selectedDay, todayOslo),
    [preferredSnowPeriod, selectedDay, todayOslo],
  );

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
      // Ren ytre wrapper uten Tailwind v4 transform-klasser (AGENTS.md §8)
      const wrapper = document.createElement("div");
      wrapper.className = "pointer-events-none";
      const dot = document.createElement("div");
      dot.setAttribute("data-testid", "selected-weather-point");
      dot.setAttribute("aria-hidden", "true");
      dot.className =
        "h-[26px] w-[26px] rounded-full border-[3px] border-surface bg-ink shadow-[0_0_0_2px_#12242b,0_2px_8px_rgba(18,36,43,0.45)]";
      wrapper.appendChild(dot);
      pointMarkerRef.current = new maplibregl.Marker({ element: wrapper })
        .setLngLat([lon, lat])
        .addTo(map);
    },
    [mapRef, clearPointMarker],
  );

  const registerCardElement = useCallback((el: HTMLElement | null) => {
    cardElRef.current = el;
  }, []);

  const selectPoint = useCallback(
    (options: SelectPointOptions) => {
      const nextPointKey = `${options.lat.toFixed(5)}:${options.lon.toFixed(5)}`;
      if (options.flyTo) {
        onStopOrbitSweep(false);
        pendingRevealPointRef.current = { pointKey: nextPointKey, skipPan: true };
        const map = mapRef.current;
        if (map) {
          const container = map.getContainer();
          const height = container.clientHeight;
          const width = container.clientWidth;
          const desktopOffsetY = isDesktop && height > 0 ? -Math.round(height * 0.18) : 0;
          const targetPadding =
            !isDesktop && mobilePointMapPadding
              ? clampMapPadding(mobilePointMapPadding, width, height)
              : undefined;
          map.flyTo({
            center: [options.lon, options.lat],
            zoom: Math.max(map.getZoom(), options.minZoom ?? 12),
            offset: [0, desktopOffsetY],
            ...(targetPadding ? { padding: targetPadding } : {}),
            duration: 600,
          });
        }
      } else {
        pendingRevealPointRef.current = { pointKey: nextPointKey, skipPan: false };
      }

      onSelectPoint({
        kind: "point",
        lat: options.lat,
        lng: options.lon,
        altitudeM:
          typeof options.altitude === "number" && Number.isFinite(options.altitude)
            ? options.altitude
            : null,
        label: options.label ?? null,
        spotId: options.spotId ?? null,
      });
    },
    [mapRef, isDesktop, mobilePointMapPadding, onSelectPoint, onStopOrbitSweep],
  );

  const handleSelectSkiSpot = useCallback(
    (
      spot: Pick<SkiSpot, "id" | "name" | "lat" | "lon"> & {
        readonly elevationM: number | null;
      },
    ) => {
      selectPoint({
        lat: spot.lat,
        lon: spot.lon,
        altitude: spot.elevationM,
        label: spot.name,
        spotId: spot.id,
        flyTo: true,
        minZoom: 12,
      });
    },
    [selectPoint],
  );

  const handleRequestStationForecast = useCallback(
    (station: WeatherStationObservation) => {
      selectPoint({
        lat: station.lat,
        lon: station.lon,
        altitude: station.elevationM ?? null,
        label: station.name,
        spotId: null,
        flyTo: false,
      });
    },
    [selectPoint],
  );

  // Markør + engangs `easeTo` hvis punktet ellers ville ligge under kortet/arket.
  useEffect(() => {
    if (!pointSelection || !pointKey) {
      clearPointMarker();
      pendingRevealPointRef.current = null;
      return;
    }

    placePointMarker(pointSelection.lat, pointSelection.lng);

    const pending = pendingRevealPointRef.current;
    if (pending && pending.pointKey === pointKey) {
      pendingRevealPointRef.current = null;
      if (!pending.skipPan) {
        const rafId = window.requestAnimationFrame(() => {
          const map = mapRef.current;
          if (!map) return;
          const container = map.getContainer();
          const containerHeight = container.clientHeight;
          const containerWidth = container.clientWidth;
          if (containerHeight <= 0 || containerWidth <= 0) return;

          const projected = map.project([pointSelection.lng, pointSelection.lat]);
          const measuredCardHeight = isDesktop
            ? (cardElRef.current?.getBoundingClientRect().height ??
                Math.round(containerHeight * 0.35)) + 40
            : mobileSheetHalfHeightPx;
          const occludedTopPx = isDesktop ? 56 : 84;
          const deltaY = computeRevealPanDeltaY({
            pointY: projected.y,
            containerHeight,
            occludedBottomPx: measuredCardHeight,
            occludedTopPx,
            clearancePx: 28,
          });
          if (deltaY !== 0) {
            const targetCenter = map.unproject([
              containerWidth / 2,
              containerHeight / 2 + deltaY,
            ]);
            map.easeTo({ center: targetCenter, duration: 350 });
          }
        });
        return () => {
          window.cancelAnimationFrame(rafId);
          clearPointMarker();
        };
      }
    }

    return () => {
      clearPointMarker();
    };
  }, [
    pointSelection,
    pointKey,
    isDesktop,
    mobileSheetHalfHeightPx,
    mapRef,
    clearPointMarker,
    placePointMarker,
  ]);

  // Parallell værhenting med egen AbortController (uavhengig av snø og valgt dag).
  useEffect(() => {
    if (!pointSelection || !weatherQueryKey) {
      weatherAbortRef.current?.abort();
      weatherAbortRef.current = null;
      weatherFetchedAtRef.current = null;
      setWeatherState(null);
      return;
    }

    weatherAbortRef.current?.abort();
    const controller = new AbortController();
    weatherAbortRef.current = controller;
    weatherFetchedAtRef.current = null;

    setWeatherState({
      key: weatherQueryKey,
      data: null,
      loading: true,
      error: null,
    });

    const query = new URLSearchParams({
      lat: pointSelection.lat.toFixed(4),
      lon: pointSelection.lng.toFixed(4),
    });
    if (pointSelection.altitudeM !== null) {
      query.set("altitude", String(Math.round(pointSelection.altitudeM)));
    }
    if (pointSelection.label) {
      query.set("label", pointSelection.label);
    }

    fetch(`/api/weather?${query.toString()}`, {
      signal: controller.signal,
      ...(weatherRefreshTick > 0 ? { cache: "no-store" } : {}),
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const json = (await response.json()) as PointWeatherForecast;
        if (controller.signal.aborted) {
          return;
        }
        weatherFetchedAtRef.current = json.fetchedAt;
        setWeatherState({
          key: weatherQueryKey,
          data: json,
          loading: false,
          error: null,
        });
      })
      .catch((err: unknown) => {
        if (
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === "AbortError")
        ) {
          return;
        }
        setWeatherState({
          key: weatherQueryKey,
          data: null,
          loading: false,
          error: "Kunne ikke hente værvarsel fra MET akkurat nå.",
        });
      });

    return () => {
      controller.abort();
      if (weatherAbortRef.current === controller) {
        weatherAbortRef.current = null;
      }
    };
  }, [pointSelection, weatherQueryKey, weatherRefreshTick]);

  // Automatisk væroppdatering ved retur til fanen hvis varselet er eldre enn 60 min.
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      const fetchedAt = weatherFetchedAtRef.current;
      if (!fetchedAt) return;
      const fetchedMs = Date.parse(fetchedAt);
      if (Number.isNaN(fetchedMs)) return;
      if (Date.now() - fetchedMs > WEATHER_STALE_REFRESH_MS) {
        setWeatherRefreshTick((prev) => prev + 1);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  // Parallell snøhenting med egen AbortController (uavhengig av vær).
  // Hopper over nytt kall når valgt dag allerede er dekket for samme punkt.
  const currentSnowRef = useRef<SnowFetchState | null>(null);
  useEffect(() => {
    currentSnowRef.current = snowState;
  }, [snowState]);

  useEffect(() => {
    if (!pointSelection || !pointKey) {
      snowAbortRef.current?.abort();
      snowAbortRef.current = null;
      currentSnowRef.current = null;
      setSnowState(null);
      return;
    }

    const isForcedRetry = snowForceRefreshTickRef.current !== snowRefreshTick;
    snowForceRefreshTickRef.current = snowRefreshTick;

    const existing = currentSnowRef.current;
    if (!isForcedRetry && existing && existing.pointKey === pointKey) {
      const sameCustomMode = existing.customKey === customPeriodKey;
      const coversSelected = doesPeriodCoverDate(existing.period, selectedDay);
      const coversCustom =
        !preferredSnowPeriod || doesPeriodCoverRange(existing.period, preferredSnowPeriod);
      if (sameCustomMode && coversSelected && coversCustom) {
        return;
      }
    }

    snowAbortRef.current?.abort();
    const controller = new AbortController();
    snowAbortRef.current = controller;

    const requestedPeriod = targetSnowPeriod;
    const pendingState: SnowFetchState = {
      pointKey,
      period: requestedPeriod,
      customKey: customPeriodKey,
      data: null,
      loading: true,
      error: null,
      retryable: false,
    };
    currentSnowRef.current = pendingState;
    setSnowState(pendingState);

    const params = new URLSearchParams({
      lat: pointSelection.lat.toFixed(5),
      lon: pointSelection.lng.toFixed(5),
      from: requestedPeriod.from,
      to: requestedPeriod.to,
    });

    fetch(`/api/snow/point?${params.toString()}`, {
      signal: controller.signal,
      ...(isForcedRetry ? { cache: "no-store" } : {}),
    })
      .then(async (response) => {
        if (response.status === 404) {
          if (controller.signal.aborted) return;
          setSnowState({
            pointKey,
            period: requestedPeriod,
            customKey: customPeriodKey,
            data: null,
            loading: false,
            error: POINT_WATER_SNOW_ERROR,
            retryable: false,
          });
          return;
        }
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const json = (await response.json()) as SnowPointResponse;
        if (controller.signal.aborted) return;
        setSnowState({
          pointKey,
          period: { from: json.period.from, to: json.period.to },
          customKey: customPeriodKey,
          data: json,
          loading: false,
          error: null,
          retryable: false,
        });
      })
      .catch((err: unknown) => {
        if (
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === "AbortError")
        ) {
          return;
        }
        setSnowState({
          pointKey,
          period: requestedPeriod,
          customKey: customPeriodKey,
          data: null,
          loading: false,
          error: "Kunne ikke hente snødata fra NVE seNorge akkurat nå.",
          retryable: true,
        });
      });

    return () => {
      controller.abort();
      if (snowAbortRef.current === controller) {
        snowAbortRef.current = null;
      }
    };
  }, [
    pointSelection,
    pointKey,
    selectedDay,
    customPeriodKey,
    preferredSnowPeriod,
    targetSnowPeriod,
    snowRefreshTick,
  ]);

  const retryWeather = useCallback(() => {
    setWeatherRefreshTick((prev) => prev + 1);
  }, []);

  const retrySnow = useCallback(() => {
    setSnowRefreshTick((prev) => prev + 1);
  }, []);

  const isWeatherCurrent = weatherState !== null && weatherState.key === weatherQueryKey;
  const isSnowCurrent = snowState !== null && snowState.pointKey === pointKey;

  const weatherForecast = isWeatherCurrent ? weatherState.data : null;
  const weatherLoading = pointSelection !== null && (!isWeatherCurrent || weatherState.loading);
  const weatherError = isWeatherCurrent ? weatherState.error : null;

  const snowData = isSnowCurrent ? snowState.data : null;
  const snowLoading = pointSelection !== null && (!isSnowCurrent || snowState.loading);
  const snowError = isSnowCurrent ? snowState.error : null;
  const snowRetryable = isSnowCurrent ? snowState.retryable : false;
  const snowPeriod = isSnowCurrent ? snowState.period : targetSnowPeriod;
  const coversDayStrip = doesPeriodCoverDayStrip(snowPeriod, todayOslo);

  return {
    pointSelection,
    selectedSpotId: pointSelection?.spotId ?? null,
    weatherForecast,
    weatherLoading,
    weatherError,
    snowData,
    snowLoading,
    snowError,
    snowRetryable,
    snowPeriod,
    coversDayStrip,
    selectPoint,
    handleSelectSkiSpot,
    handleRequestStationForecast,
    retryWeather,
    retrySnow,
    registerCardElement,
  };
}
