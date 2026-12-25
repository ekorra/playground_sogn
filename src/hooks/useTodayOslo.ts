"use client";

import { useEffect, useState } from "react";
import { getTodayEuropeOslo, msUntilNextOsloMidnight } from "@/lib/snow/dates";

const ROLLOVER_BUFFER_MS = 5_000;

/**
 * Returnerer dagens dato (`YYYY-MM-DD`) i `Europe/Oslo` og oppdaterer den ved
 * neste midnatt (+5 s), samt når fanen blir synlig igjen eller får fokus.
 *
 * Unngår unødvendige ny-renderinger når datoen ikke har endret seg.
 * Merk: Unngå å rendre verdien direkte under SSR dersom siden kan bli statisk
 * generert eller lastes rett rundt midnatt.
 */
export function useTodayOslo(): string {
  const [today, setToday] = useState<string>(() => getTodayEuropeOslo());

  useEffect(() => {
    let timerId: number | null = null;
    let cancelled = false;

    const clearTimer = () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
    };

    const syncAndSchedule = () => {
      if (cancelled) return;
      const now = new Date();
      const nextToday = getTodayEuropeOslo(now);
      setToday((prev) => (prev === nextToday ? prev : nextToday));

      clearTimer();
      const delayMs = msUntilNextOsloMidnight(now) + ROLLOVER_BUFFER_MS;
      timerId = window.setTimeout(syncAndSchedule, delayMs);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        syncAndSchedule();
      }
    };

    const handleFocus = () => {
      syncAndSchedule();
    };

    syncAndSchedule();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleFocus);

    return () => {
      cancelled = true;
      clearTimer();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleFocus);
    };
  }, []);

  return today;
}
