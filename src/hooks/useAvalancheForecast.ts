"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { INDRE_SOGN_REGION_ID, buildVarsomRegionUrl } from "@/config/avalanche";
import { useTodayOslo } from "@/hooks/useTodayOslo";
import {
  type ForecastFreshness,
  getForecastFreshness,
} from "@/lib/avalanche/validity";
import {
  loadVarsomCache,
  saveVarsomCache,
  shouldRefetchVarsomCache,
} from "@/lib/avalanche/varsom-local-cache";
import { findAvalancheDayForDate } from "@/lib/day-strip";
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
  readonly activeDay: AvalancheDayForecast | null;
  readonly activeFreshness: ForecastFreshness | null;
  readonly hasTodayForecast: boolean;
  readonly varsomUrl: string;
  readonly retry: () => void;
}

/**
 * Henter og holder skredvarsel fra `/api/avalanche/forecast` med:
 * - oppslag av `activeDay` strictly på felles `selectedDay` (`YYYY-MM-DD`)
 * - automatisk oppdatering ved datoskifte i `Europe/Oslo` (`cache: "no-store"`)
 * - oppdatering når fanen blir synlig og lokal cache krever det (`shouldRefetchVarsomCache`) eller ved `online`
 * - lokal lagring (`localStorage`) av sist hentede varsel som vises umiddelbart ved oppstart
 * - bevaring av sist hentede varsel (stale fallback) ved bakgrunnsfeil
 * - ferskhetsvurdering (`current` / `expired` / `future`) i `Europe/Oslo`
 */
export function useAvalancheForecast(
  selectedDay?: string,
  regionId: number = INDRE_SOGN_REGION_ID,
): UseAvalancheForecastResult {
  const todayOslo = useTodayOslo();
  const effectiveSelectedDay = selectedDay ?? todayOslo;
  const [data, setData] = useState<AvalancheForecastResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const abortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);
  const lastRegionIdRef = useRef<number>(regionId);
  const prevTodayOsloRef = useRef<string>(todayOslo);
  const lastSuccessMsRef = useRef<number | null>(null);
  const forceNoStoreRef = useRef(false);
  const hasDataRef = useRef(false);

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
        setData(null);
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
          saveVarsomCache(regionId, json, new Date(fetchedNow));
          setNowMs(fetchedNow);
          setData(json);
          setError(null);
          setRefreshError(null);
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

    const cached = loadVarsomCache(regionId);
    if (cached) {
      // Vis lagret varsel umiddelbart; hent kun på nytt når smart logikk krever det.
      forceNoStoreRef.current = false;
      hasDataRef.current = true;
      lastSuccessMsRef.current = Date.parse(cached.fetchedAt);
      setData(cached.data);
      setLoading(false);
      setError(null);
      setRefreshError(null);
      setNowMs(Date.now());
      if (shouldRefetchVarsomCache(cached, new Date()).shouldRefetch) {
        fetchForecast();
      }
    } else {
      fetchForecast({ isRegionChange });
    }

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
      const cached = loadVarsomCache(regionId);
      const lastSuccess = lastSuccessMsRef.current;
      const isStale = cached
        ? shouldRefetchVarsomCache(cached, new Date(now)).shouldRefetch
        : lastSuccess === null || now - lastSuccess > STALE_REFETCH_MS;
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
  }, [fetchForecast, regionId]);

  const activeDay = useMemo(
    () => findAvalancheDayForDate(data, effectiveSelectedDay),
    [data, effectiveSelectedDay],
  );

  const activeFreshness = useMemo(
    () => (activeDay ? getForecastFreshness(activeDay, new Date(nowMs)) : null),
    [activeDay, nowMs],
  );

  const hasTodayForecast = data
    ? data.days.some((day) => day.validFrom.slice(0, 10) === todayOslo)
    : true;

  const varsomUrl =
    activeDay?.varsomUrl ?? data?.varsomUrl ?? buildVarsomRegionUrl("Indre Sogn");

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
    activeDay,
    activeFreshness,
    hasTodayForecast,
    varsomUrl,
    retry,
  };
}
