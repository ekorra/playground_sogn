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
import { DEFAULT_SNOW_OPACITY } from "@/config/snow-layers";
import type { PointSelectionMode } from "@/hooks/useMapSelection";
import { useTodayOslo } from "@/hooks/useTodayOslo";
import {
  getFirstAboveSnowRasterLayerId,
  getFirstPointOverlayLayerId,
} from "@/lib/map/layer-order";
import {
  addDays,
  getSkiSeasonStart,
  getSliderDatesForMode,
  listIsoDates,
  rolloverSnowDates,
  validateSnowPeriod,
} from "@/lib/snow/dates";
import {
  SNOW_DEFAULT_FORECAST_OFFSET_DAYS,
  SNOW_DEFAULT_PAST_OFFSET_DAYS,
} from "@/lib/snow/snow-ui";
import {
  SNOW_POINT_HALO_LAYER_ID,
  SNOW_RASTER_LAYER_ID,
  syncSnowPointMarker,
  syncSnowRasterLayer,
} from "@/lib/snow/snow-map-layer";
import type { MapSelection } from "@/types/selection";
import type {
  SnowLayerTheme,
  SnowMapMode,
  SnowPointResponse,
  SnowPresetId,
} from "@/types/snow";

export interface SnowMapRefs {
  readonly snowEnabledRef: RefObject<boolean>;
  readonly snowThemeRef: RefObject<SnowLayerTheme>;
  readonly snowTileDateRef: RefObject<string>;
  readonly snowOpacityRef: RefObject<number>;
  readonly selectedSnowCoordsRef: RefObject<{
    readonly lat: number;
    readonly lng: number;
  } | null>;
}

interface UseSnowLayerParams {
  readonly mapRef: RefObject<maplibregl.Map | null>;
  readonly styleLoadedRef: RefObject<boolean>;
  readonly enabled: boolean;
  readonly onToggleEnabled: () => void;
  readonly selection: MapSelection;
  readonly pointMode: PointSelectionMode | null;
  readonly onSelectSnowPoint: (lat: number, lng: number) => void;
  readonly onClearSnowSelection: () => void;
}

/**
 * Styrer NVE seNorge snøkartlag, dato/periode, midnatt-rullering i Europe/Oslo,
 * avspilling, punkt-tidsserier og kartlagssynkronisering.
 */
export function useSnowLayer({
  mapRef,
  styleLoadedRef,
  enabled,
  onToggleEnabled,
  selection,
  pointMode,
  onSelectSnowPoint,
  onClearSnowSelection,
}: UseSnowLayerParams) {
  const todayOslo = useTodayOslo();
  const prevTodayOsloRef = useRef<string>(todayOslo);

  const snowEnabledRef = useRef(false);
  const snowThemeRef = useRef<SnowLayerTheme>("sd");
  const snowTileDateRef = useRef("");
  const snowOpacityRef = useRef(DEFAULT_SNOW_OPACITY);
  const selectedSnowCoordsRef = useRef<{
    readonly lat: number;
    readonly lng: number;
  } | null>(null);

  const [snowMode, setSnowMode] = useState<SnowMapMode>("aggregated");
  const [snowTheme, setSnowTheme] = useState<SnowLayerTheme>("sd");
  const [snowOpacity, setSnowOpacity] = useState(DEFAULT_SNOW_OPACITY);
  const [snowPeriodFrom, setSnowPeriodFrom] = useState<string>(() =>
    addDays(todayOslo, SNOW_DEFAULT_PAST_OFFSET_DAYS),
  );
  const [snowPeriodTo, setSnowPeriodTo] = useState<string>(() =>
    addDays(todayOslo, SNOW_DEFAULT_FORECAST_OFFSET_DAYS),
  );
  const [snowSelectedDate, setSnowSelectedDate] = useState<string>(() => todayOslo);
  const [snowTileDate, setSnowTileDate] = useState<string>(() => todayOslo);
  const snowDatesRef = useRef({
    periodFrom: snowPeriodFrom,
    periodTo: snowPeriodTo,
    selectedDate: snowSelectedDate,
    tileDate: snowTileDate,
  });
  const [snowPlaying, setSnowPlaying] = useState(false);
  const [snowPointData, setSnowPointData] = useState<SnowPointResponse | null>(null);
  const [snowPointLoading, setSnowPointLoading] = useState(false);
  const [snowPointError, setSnowPointError] = useState<string | null>(null);
  const [snowPointRetryable, setSnowPointRetryable] = useState(false);
  const [snowRefreshTick, setSnowRefreshTick] = useState(0);

  const selectedSnowCoords = useMemo<{
    readonly lat: number;
    readonly lng: number;
  } | null>(() => {
    if (!enabled || selection.kind !== "point" || pointMode !== "snow") {
      return null;
    }
    return { lat: selection.lat, lng: selection.lng };
  }, [enabled, selection, pointMode]);

  const snowSliderDates = useMemo(() => {
    if (
      snowMode === "aggregated" &&
      snowPeriodFrom === addDays(todayOslo, SNOW_DEFAULT_PAST_OFFSET_DAYS) &&
      snowPeriodTo === addDays(todayOslo, SNOW_DEFAULT_FORECAST_OFFSET_DAYS)
    ) {
      return listIsoDates(snowPeriodFrom, snowPeriodTo);
    }
    return getSliderDatesForMode(snowMode, snowPeriodTo, todayOslo);
  }, [snowMode, snowPeriodFrom, snowPeriodTo, todayOslo]);

  const snowPeriodValidation = useMemo(
    () => validateSnowPeriod(snowPeriodFrom, snowPeriodTo, todayOslo),
    [snowPeriodFrom, snowPeriodTo, todayOslo],
  );

  const snowActivePreset = useMemo<SnowPresetId | null>(() => {
    if (
      snowPeriodFrom === addDays(todayOslo, SNOW_DEFAULT_PAST_OFFSET_DAYS) &&
      snowPeriodTo === addDays(todayOslo, SNOW_DEFAULT_FORECAST_OFFSET_DAYS)
    ) {
      return "10d";
    }
    if (snowPeriodFrom === addDays(todayOslo, -29) && snowPeriodTo === todayOslo) {
      return "30d";
    }
    if (snowPeriodFrom === getSkiSeasonStart(todayOslo) && snowPeriodTo === todayOslo) {
      return "season";
    }
    if (snowPeriodFrom === todayOslo && snowPeriodTo === addDays(todayOslo, 9)) {
      return "forecast10d";
    }
    return null;
  }, [snowPeriodFrom, snowPeriodTo, todayOslo]);

  useEffect(() => {
    snowEnabledRef.current = enabled;
    snowThemeRef.current = snowTheme;
    snowTileDateRef.current = snowTileDate;
    snowOpacityRef.current = snowOpacity;
    selectedSnowCoordsRef.current = selectedSnowCoords;
    snowDatesRef.current = {
      periodFrom: snowPeriodFrom,
      periodTo: snowPeriodTo,
      selectedDate: snowSelectedDate,
      tileDate: snowTileDate,
    };
  }, [
    enabled,
    snowTheme,
    snowTileDate,
    snowOpacity,
    selectedSnowCoords,
    snowPeriodFrom,
    snowPeriodTo,
    snowSelectedDate,
  ]);

  useEffect(() => {
    const prevToday = prevTodayOsloRef.current;
    if (prevToday === todayOslo) return;
    prevTodayOsloRef.current = todayOslo;

    const current = snowDatesRef.current;
    const next = rolloverSnowDates(current, prevToday, todayOslo);
    if (next === current) return;

    snowDatesRef.current = next;
    if (next.periodFrom !== current.periodFrom) setSnowPeriodFrom(next.periodFrom);
    if (next.periodTo !== current.periodTo) setSnowPeriodTo(next.periodTo);
    if (next.selectedDate !== current.selectedDate) setSnowSelectedDate(next.selectedDate);
    if (next.tileDate !== current.tileDate) setSnowTileDate(next.tileDate);
  }, [todayOslo]);

  // Debounce flis-dato ved draing på tidsslider for å unngå storm av WMS-forespørsler
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSnowTileDate(snowSelectedDate);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [snowSelectedDate]);

  // Avspilling av 10-dagers tidsslider (stopper når laget slås av)
  useEffect(() => {
    if (!enabled || !snowPlaying || snowSliderDates.length === 0) {
      return;
    }
    const interval = window.setInterval(() => {
      setSnowSelectedDate((current) => {
        const idx = snowSliderDates.indexOf(current);
        if (idx < 0 || idx >= snowSliderDates.length - 1) {
          return snowSliderDates[0];
        }
        return snowSliderDates[idx + 1];
      });
    }, 900);
    return () => window.clearInterval(interval);
  }, [enabled, snowPlaying, snowSliderDates]);

  // Synkroniser NVE seNorge WMS rasterlag
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;
    if (!enabled && !map.getLayer(SNOW_RASTER_LAYER_ID)) return;

    syncSnowRasterLayer(map, {
      enabled,
      theme: snowTheme,
      date: snowTileDate,
      opacityPercent: snowOpacity,
      beforeLayerId: getFirstAboveSnowRasterLayerId(map),
    });
  }, [mapRef, styleLoadedRef, enabled, snowTheme, snowTileDate, snowOpacity]);

  // Synkroniser valgt snødybdepunkt-markør
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;
    if (!enabled && !map.getLayer(SNOW_POINT_HALO_LAYER_ID)) return;

    syncSnowPointMarker(
      map,
      selectedSnowCoords,
      enabled,
      getFirstPointOverlayLayerId(map),
    );
  }, [mapRef, styleLoadedRef, enabled, selectedSnowCoords]);

  // Hent punkt-tidsserie fra NVE GTS når snølaget er aktivt og punkt er valgt
  useEffect(() => {
    if (!enabled || !selectedSnowCoords || !snowPeriodValidation.ok) {
      return;
    }

    const controller = new AbortController();
    setSnowPointLoading(true);
    setSnowPointError(null);
    setSnowPointRetryable(false);

    const params = new URLSearchParams({
      lat: selectedSnowCoords.lat.toFixed(5),
      lon: selectedSnowCoords.lng.toFixed(5),
      from: snowPeriodValidation.from,
      to: snowPeriodValidation.to,
    });

    fetch(`/api/snow/point?${params.toString()}`, {
      signal: controller.signal,
      cache: snowRefreshTick > 0 ? "no-store" : "default",
    })
      .then(async (response) => {
        if (response.status === 404) {
          let message =
            "Ingen snødata for dette punktet (vann eller utenfor NVE-rutenettet). Klikk på land.";
          try {
            const payload = (await response.json()) as { error?: string };
            if (typeof payload.error === "string" && payload.error.trim() !== "") {
              message = payload.error;
            }
          } catch {
            // Bruk standardmelding
          }
          setSnowPointData(null);
          setSnowPointError(message);
          setSnowPointRetryable(false);
          return;
        }
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const json = (await response.json()) as SnowPointResponse;
        setSnowPointData(json);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setSnowPointError("Kunne ikke hente snødata fra NVE seNorge akkurat nå.");
        setSnowPointRetryable(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setSnowPointLoading(false);
        }
      });

    return () => controller.abort();
  }, [enabled, selectedSnowCoords, snowPeriodValidation, snowRefreshTick]);

  const clearPointData = useCallback(() => {
    setSnowPointData(null);
    setSnowPointError(null);
    setSnowPointRetryable(false);
  }, []);

  const handleSelectSnowPoint = useCallback(
    (lat: number, lng: number) => {
      clearPointData();
      onSelectSnowPoint(lat, lng);
    },
    [clearPointData, onSelectSnowPoint],
  );

  const handleToggleSnow = useCallback(() => {
    if (enabled) {
      setSnowPlaying(false);
      clearPointData();
      onClearSnowSelection();
    }
    onToggleEnabled();
  }, [enabled, clearPointData, onClearSnowSelection, onToggleEnabled]);

  const handleChangeSnowMode = useCallback(
    (nextMode: SnowMapMode) => {
      setSnowPlaying(false);
      setSnowMode(nextMode);
      if (nextMode === "forecast") {
        setSnowTheme("sdfsw");
        setSnowPeriodFrom(todayOslo);
        setSnowPeriodTo(addDays(todayOslo, 9));
        setSnowSelectedDate(todayOslo);
      } else {
        setSnowTheme("sd");
        setSnowPeriodFrom(addDays(todayOslo, -9));
        setSnowPeriodTo(todayOslo);
        setSnowSelectedDate(todayOslo);
      }
    },
    [todayOslo],
  );

  const handleChangeSnowTheme = useCallback((nextTheme: SnowLayerTheme) => {
    setSnowPlaying(false);
    setSnowTheme(nextTheme);
  }, []);

  const handleSelectSnowDate = useCallback((date: string) => {
    setSnowPlaying(false);
    setSnowSelectedDate(date);
  }, []);

  const handleToggleSnowPlaying = useCallback(() => {
    setSnowPlaying((prev) => !prev);
  }, []);

  const handleChangeSnowPeriodFrom = useCallback((nextFrom: string) => {
    setSnowPlaying(false);
    setSnowPeriodFrom(nextFrom);
  }, []);

  const handleChangeSnowPeriodTo = useCallback(
    (nextTo: string) => {
      setSnowPlaying(false);
      setSnowPeriodTo(nextTo);
      if (snowMode === "aggregated" && nextTo) {
        const nextSliderDates = getSliderDatesForMode("aggregated", nextTo, todayOslo);
        if (nextSliderDates.length > 0 && !nextSliderDates.includes(snowSelectedDate)) {
          setSnowSelectedDate(nextSliderDates[nextSliderDates.length - 1]);
        }
      }
    },
    [snowMode, todayOslo, snowSelectedDate],
  );

  const handleApplySnowPreset = useCallback(
    (preset: SnowPresetId) => {
      setSnowPlaying(false);
      if (preset === "10d") {
        setSnowMode("aggregated");
        setSnowPeriodFrom(addDays(todayOslo, SNOW_DEFAULT_PAST_OFFSET_DAYS));
        setSnowPeriodTo(addDays(todayOslo, SNOW_DEFAULT_FORECAST_OFFSET_DAYS));
        setSnowSelectedDate(todayOslo);
      } else if (preset === "30d") {
        setSnowMode("aggregated");
        setSnowPeriodFrom(addDays(todayOslo, -29));
        setSnowPeriodTo(todayOslo);
        setSnowSelectedDate(todayOslo);
      } else if (preset === "season") {
        setSnowMode("aggregated");
        setSnowPeriodFrom(getSkiSeasonStart(todayOslo));
        setSnowPeriodTo(todayOslo);
        setSnowSelectedDate(todayOslo);
      } else if (preset === "forecast10d") {
        setSnowMode("forecast");
        setSnowPeriodFrom(todayOslo);
        setSnowPeriodTo(addDays(todayOslo, 9));
        setSnowSelectedDate(todayOslo);
      }
    },
    [todayOslo],
  );

  const handleRetrySnowPoint = useCallback(() => {
    setSnowRefreshTick((prev) => prev + 1);
  }, []);

  const handleCloseSnowPanel = useCallback(() => {
    clearPointData();
    onClearSnowSelection();
  }, [clearPointData, onClearSnowSelection]);

  const snowMapRefs = useMemo<SnowMapRefs>(
    () => ({
      snowEnabledRef,
      snowThemeRef,
      snowTileDateRef,
      snowOpacityRef,
      selectedSnowCoordsRef,
    }),
    [],
  );

  return {
    todayOslo,
    snowMode,
    snowTheme,
    snowOpacity,
    setSnowOpacity,
    snowPeriodFrom,
    snowPeriodTo,
    snowSelectedDate,
    snowPlaying,
    selectedSnowCoords,
    snowPointData,
    snowPointLoading,
    snowPointError,
    snowPointRetryable,
    snowSliderDates,
    snowPeriodValidation,
    snowActivePreset,
    snowMapRefs,
    handleSelectSnowPoint,
    handleToggleSnow,
    handleChangeSnowMode,
    handleChangeSnowTheme,
    handleSelectSnowDate,
    handleToggleSnowPlaying,
    handleChangeSnowPeriodFrom,
    handleChangeSnowPeriodTo,
    handleApplySnowPreset,
    handleRetrySnowPoint,
    handleCloseSnowPanel,
  };
}
