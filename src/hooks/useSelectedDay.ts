"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTodayOslo } from "@/hooks/useTodayOslo";
import { isHistoricDay, rolloverSelectedDay } from "@/lib/day-strip";
import { clampDateToSeNorgeRange } from "@/lib/snow/dates";

export interface SetSelectedDayOptions {
  /** Sett til `false` under avspilling for å unngå URL-skriving for hvert steg. */
  readonly syncUrl?: boolean;
}

interface UseSelectedDayParams {
  readonly onCommitDayToUrl: (day: string | undefined) => void;
}

/**
 * Felles valgt dag (`YYYY-MM-DD` i `Europe/Oslo`) delt mellom Skred, Snø, Vær,
 * Kamera og `DayStrip`. Følger automatisk med ved midnatt dersom brukeren står
 * på «i dag».
 */
export function useSelectedDay({ onCommitDayToUrl }: UseSelectedDayParams) {
  const todayOslo = useTodayOslo();
  const [selectedDay, setSelectedDayState] = useState<string>(() => todayOslo);
  const selectedDayRef = useRef<string>(selectedDay);
  const todayOsloRef = useRef<string>(todayOslo);
  const prevTodayOsloRef = useRef<string>(todayOslo);
  const onCommitDayToUrlRef = useRef(onCommitDayToUrl);

  useEffect(() => {
    selectedDayRef.current = selectedDay;
    todayOsloRef.current = todayOslo;
    onCommitDayToUrlRef.current = onCommitDayToUrl;
  });

  // Rull valgt dag over midnatt i Europe/Oslo
  useEffect(() => {
    const prevToday = prevTodayOsloRef.current;
    if (prevToday === todayOslo) return;
    prevTodayOsloRef.current = todayOslo;

    const next = rolloverSelectedDay(selectedDayRef.current, prevToday, todayOslo);
    if (next !== selectedDayRef.current) {
      selectedDayRef.current = next;
      setSelectedDayState(next);
      onCommitDayToUrlRef.current(next === todayOslo ? undefined : next);
    } else if (selectedDayRef.current === todayOslo) {
      onCommitDayToUrlRef.current(undefined);
    }
  }, [todayOslo]);

  const applyInitialDay = useCallback((initialDay: string | undefined) => {
    const currentToday = todayOsloRef.current;
    const next = initialDay
      ? clampDateToSeNorgeRange(initialDay, currentToday)
      : currentToday;
    selectedDayRef.current = next;
    setSelectedDayState(next);
  }, []);

  const setSelectedDay = useCallback(
    (day: string, options?: SetSelectedDayOptions) => {
      const currentToday = todayOsloRef.current;
      const clamped = clampDateToSeNorgeRange(day, currentToday);
      selectedDayRef.current = clamped;
      setSelectedDayState(clamped);
      if (options?.syncUrl !== false) {
        onCommitDayToUrlRef.current(clamped === currentToday ? undefined : clamped);
      }
    },
    [],
  );

  const commitSelectedDayToUrl = useCallback(() => {
    const currentDay = selectedDayRef.current;
    const currentToday = todayOsloRef.current;
    onCommitDayToUrlRef.current(currentDay === currentToday ? undefined : currentDay);
  }, []);

  const goToToday = useCallback(() => {
    const currentToday = todayOsloRef.current;
    selectedDayRef.current = currentToday;
    setSelectedDayState(currentToday);
    onCommitDayToUrlRef.current(undefined);
  }, []);

  const isToday = selectedDay === todayOslo;
  const isHistoric = isHistoricDay(selectedDay, todayOslo);

  return {
    todayOslo,
    selectedDay,
    selectedDayRef,
    isToday,
    isHistoric,
    setSelectedDay,
    commitSelectedDayToUrl,
    goToToday,
    applyInitialDay,
  };
}
