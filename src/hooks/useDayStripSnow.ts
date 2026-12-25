"use client";

import { useEffect, useMemo, useState } from "react";
import { getDayStripReferenceSpot } from "@/config/ski-spots";
import { DAY_STRIP_DAYS, doesSnowDataCoverStrip } from "@/lib/day-strip";
import { addDays } from "@/lib/snow/dates";
import { formatSnowCoord } from "@/lib/snow/snow-ui";
import type { PointSelectionMode } from "@/hooks/useMapSelection";
import type { MapSelection } from "@/types/selection";
import type { SnowDailyPoint, SnowPointResponse } from "@/types/snow";

interface UseDayStripSnowParams {
  readonly mapLoaded: boolean;
  readonly todayOslo: string;
  readonly selection: MapSelection;
  readonly pointMode?: PointSelectionMode | null;
  readonly snowPointData: SnowPointResponse | null;
  readonly snowPointLoading?: boolean;
}

interface DayStripSnowFetchState {
  readonly key: string;
  readonly daily: readonly SnowDailyPoint[] | null;
  readonly loading: boolean;
  readonly error: boolean;
}

/**
 * Henter nysnø (`sdfsw`) for de 10 dagene i `DayStrip` fra `/api/snow/point`
 * etter at kartet er lastet. Bruker valgt punkt når et punkt er aktivt, eller
 * referansestedet (`DAY_STRIP_REFERENCE_SPOT_ID`, dvs. Rindabotn).
 * Gjenbruker eksisterende `snowPointData` når det allerede dekker vinduet.
 */
export function useDayStripSnow({
  mapLoaded,
  todayOslo,
  selection,
  pointMode = null,
  snowPointData,
  snowPointLoading = false,
}: UseDayStripSnowParams) {
  const referenceSpot = useMemo(() => getDayStripReferenceSpot(), []);

  const target = useMemo(() => {
    if (selection.kind === "point") {
      const placeName =
        selection.label?.trim() ||
        `${formatSnowCoord(selection.lat, "N", "S")} ${formatSnowCoord(selection.lng, "Ø", "V")}`;
      return {
        lat: selection.lat,
        lon: selection.lng,
        placeName,
      };
    }
    return {
      lat: referenceSpot.lat,
      lon: referenceSpot.lon,
      placeName: referenceSpot.name,
    };
  }, [selection, referenceSpot]);

  const toDate = useMemo(() => addDays(todayOslo, DAY_STRIP_DAYS - 1), [todayOslo]);
  const targetKey = `${target.lat.toFixed(5)}:${target.lon.toFixed(5)}:${todayOslo}:${toDate}`;
  const waitingForSnowLayer =
    selection.kind === "point" && pointMode === "snow" && snowPointLoading;

  const matchingExistingSnow = useMemo(() => {
    if (!snowPointData || selection.kind !== "point") return null;
    const sameLat = Math.abs(snowPointData.location.lat - target.lat) < 0.001;
    const sameLon = Math.abs(snowPointData.location.lon - target.lon) < 0.001;
    if (!sameLat || !sameLon) return null;
    return doesSnowDataCoverStrip(snowPointData.daily, todayOslo)
      ? snowPointData.daily
      : null;
  }, [snowPointData, selection.kind, target.lat, target.lon, todayOslo]);

  const [fetchState, setFetchState] = useState<DayStripSnowFetchState>({
    key: "",
    daily: null,
    loading: false,
    error: false,
  });

  useEffect(() => {
    if (!mapLoaded || waitingForSnowLayer || matchingExistingSnow !== null) {
      return;
    }

    const controller = new AbortController();
    setFetchState({
      key: targetKey,
      daily: null,
      loading: true,
      error: false,
    });

    const params = new URLSearchParams({
      lat: target.lat.toFixed(5),
      lon: target.lon.toFixed(5),
      from: todayOslo,
      to: toDate,
    });

    fetch(`/api/snow/point?${params.toString()}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const json = (await response.json()) as SnowPointResponse;
        if (controller.signal.aborted) return;
        setFetchState({
          key: targetKey,
          daily: json.daily,
          loading: false,
          error: false,
        });
      })
      .catch((err: unknown) => {
        if (
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === "AbortError")
        ) {
          return;
        }
        setFetchState({
          key: targetKey,
          daily: null,
          loading: false,
          error: true,
        });
      });

    return () => controller.abort();
  }, [
    mapLoaded,
    waitingForSnowLayer,
    matchingExistingSnow,
    targetKey,
    target.lat,
    target.lon,
    todayOslo,
    toDate,
  ]);

  if (matchingExistingSnow !== null) {
    return {
      placeName: target.placeName,
      daily: matchingExistingSnow,
      loading: false,
      error: false,
    };
  }

  const isCurrent = fetchState.key === targetKey;
  return {
    placeName: target.placeName,
    daily: isCurrent ? fetchState.daily : null,
    loading: !mapLoaded || waitingForSnowLayer || (isCurrent ? fetchState.loading : true),
    error: isCurrent ? fetchState.error : false,
  };
}
