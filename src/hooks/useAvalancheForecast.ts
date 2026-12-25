"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { INDRE_SOGN_REGION_ID, buildVarsomRegionUrl } from "@/config/avalanche";
import { useTodayOslo } from "@/hooks/useTodayOslo";
import {
  type ForecastFreshness,
  getForecastFreshness,
} from "@/lib/avalanche/validity";
import type {
  AvalancheDayForecast,
  AvalancheForecastResponse,
} from "@/types/avalanche";

const STALE_REFETCH_MS = 30 * 60 * 1000;

export interface UseAvalancheForecastResult {
  readonly data: AvalancheForecastResponse | null;
  readonly loading: boolean;
  readonly refreshing: boolean;
  readonly error: string | null;
  readonly refreshError: string | null;
  readonly todayOslo: string;
  readonly nowMs: number;
  readonly selectedDayIndex: number;
  readonly selectDay: (index: number) => void;
  readonly activeDay: AvalancheDayForecast | null;
  readonly activeFreshness: ForecastFreshness | null;
  readonly hasTodayForecast: boolean;
  readonly varsomUrl: string;
  readonly retry: () => void;
}

/**
 * Henter og holder skredvarsel fra `/api/avalanche/forecast` med:
 * - automatisk oppdatering ved datoskifte i `Europe/Oslo` (`cache: "no-store"`)
 * - oppdatering når fanen blir synlig etter > 30 min eller ved `online`
 * - bevaring av sist hentede varsel (stale fallback) ved bakgrunnsfeil
 * - ferskhetsvurdering (`current` / `expired` / `future`) i `Europe/Oslo`
 */
export function useAvalancheForecast(
  regionId: number = INDRE_SOGN_REGION_ID,
): UseAvalancheForecastResult {
  const todayOslo = useTodayOslo();
  const [data, setData] = useState<AvalancheForecastResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const abortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);
  const lastRegionIdRef = useRef<number>(regionId);
  const prevTodayOsloRef = useRef<string>(todayOslo);
  const lastSuccessMsRef = useRef<number | null>(null);
  const forceNoStoreRef = useRef(false);
  const hasDataRef = useRef(false);
  const selectedRegIdRef = useRef<number | null>(null);

  const fetchForecast = useCallback(
    (options?: { readonly isRollover?: boolean; readonly isRegionChange?: boolean }) => {
      const isRegionChange = Boolean(options?.isRegionChange);
      const isRollover = Boolean(options?.isRollover);

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      inFlightRef.current = true;

      if (isRegionChange) {
        hasDataRef.current = false;
        lastSuccessMsRef.current = null;
        forceNoStoreRef.current = false;
        selectedRegIdRef.current = null;
        setData(null);
        setSelectedDayIndex(0);
        setLoading(true);
        setRefreshing(false);
        setError(null);
        setRefreshError(null);
      } else if (hasDataRef.current) {
        setRefreshing(true);
        setRefreshError(null);
      } else {
        setLoading(true);
        setError(null);
      }

      const useNoStore = isRollover || forceNoStoreRef.current;

      fetch(`/api/avalanche/forecast?regionId=${regionId}`, {
        signal: controller.signal,
        ...(useNoStore ? { cache: "no-store" } : {}),
      })
        .then(async (response) => {
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }
          const json = (await response.json()) as AvalancheForecastResponse;
          if (controller.signal.aborted) {
            return;
          }
          const fetchedNow = Date.now();
          lastSuccessMsRef.current = fetchedNow;
          forceNoStoreRef.current = false;
          hasDataRef.current = true;
          setNowMs(fetchedNow);
          setData(json);
          setError(null);
          setRefreshError(null);

          const currentIdx = json.current
            ? json.days.findIndex((day) => day.regId === json.current?.regId)
            : -1;
          const fallbackIdx = currentIdx >= 0 ? currentIdx : 0;

          if (isRegionChange || isRollover || selectedRegIdRef.current === null) {
            setSelectedDayIndex(fallbackIdx);
            selectedRegIdRef.current =
              json.days[fallbackIdx]?.regId ?? json.current?.regId ?? null;
          } else {
            const matchedIdx = json.days.findIndex(
              (day) => day.regId === selectedRegIdRef.current,
            );
            const nextIdx = matchedIdx >= 0 ? matchedIdx : fallbackIdx;
            setSelectedDayIndex(nextIdx);
            selectedRegIdRef.current =
              json.days[nextIdx]?.regId ?? json.current?.regId ?? null;
          }
        })
        .catch((err: unknown) => {
          if (
            controller.signal.aborted ||
            (err instanceof DOMException && err.name === "AbortError")
          ) {
            return;
          }
          if (hasDataRef.current) {
            setRefreshError(
              "Kunne ikke oppdatere skredvarsel. Viser sist hentede varsel.",
            );
          } else {
            setError("Kunne ikke hente skredvarsel fra Varsom akkurat nå.");
          }
        })
        .finally(() => {
          if (abortRef.current === controller) {
            inFlightRef.current = false;
            abortRef.current = null;
          }
          if (!controller.signal.aborted) {
            setLoading(false);
            setRefreshing(false);
          }
        });
    },
    [regionId],
  );

  useEffect(() => {
    const isRegionChange = lastRegionIdRef.current !== regionId;
    lastRegionIdRef.current = regionId;
    fetchForecast({ isRegionChange });

    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
      inFlightRef.current = false;
    };
  }, [regionId, fetchForecast]);

  useEffect(() => {
    if (prevTodayOsloRef.current === todayOslo) {
      return;
    }
    prevTodayOsloRef.current = todayOslo;
    forceNoStoreRef.current = true;
    setNowMs(Date.now());
    fetchForecast({ isRollover: true });
  }, [todayOslo, fetchForecast]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState !== "visible") {
        return;
      }
      const now = Date.now();
      setNowMs(now);
      const lastSuccess = lastSuccessMsRef.current;
      const isStale = lastSuccess === null || now - lastSuccess > STALE_REFETCH_MS;
      if (isStale && !inFlightRef.current) {
        fetchForecast({ isRollover: forceNoStoreRef.current });
      }
    };

    const handleFocus = () => {
      setNowMs(Date.now());
    };

    const handleOnline = () => {
      setNowMs(Date.now());
      fetchForecast({ isRollover: forceNoStoreRef.current });
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleFocus);
    window.addEventListener("online", handleOnline);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("online", handleOnline);
    };
  }, [fetchForecast]);

  const activeDay: AvalancheDayForecast | null =
    data?.days[selectedDayIndex] ?? data?.current ?? null;

  const activeFreshness = useMemo(
    () => (activeDay ? getForecastFreshness(activeDay, new Date(nowMs)) : null),
    [activeDay, nowMs],
  );

  const hasTodayForecast = data
    ? data.days.some((day) => day.validFrom.slice(0, 10) === todayOslo)
    : true;

  const varsomUrl =
    activeDay?.varsomUrl ?? data?.varsomUrl ?? buildVarsomRegionUrl("Indre Sogn");

  useEffect(() => {
    selectedRegIdRef.current = activeDay?.regId ?? null;
  }, [activeDay]);

  const selectDay = useCallback(
    (index: number) => {
      setSelectedDayIndex(index);
      const nextDay = data?.days[index];
      selectedRegIdRef.current = nextDay?.regId ?? null;
    },
    [data],
  );

  const retry = useCallback(() => {
    setNowMs(Date.now());
    fetchForecast({ isRollover: forceNoStoreRef.current });
  }, [fetchForecast]);

  return {
    data,
    loading,
    refreshing,
    error,
    refreshError,
    todayOslo,
    nowMs,
    selectedDayIndex,
    selectDay,
    activeDay,
    activeFreshness,
    hasTodayForecast,
    varsomUrl,
    retry,
  };
}
