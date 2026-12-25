"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AVALANCHE_DISCLAIMER,
  DANGER_LEVEL_META,
  INDRE_SOGN_REGION_ID,
  buildVarsomRegionUrl,
} from "@/config/avalanche";
import { AspectCompass } from "@/components/avalanche/AspectCompass";
import { DangerBadge } from "@/components/ui/DangerBadge";
import { StatusNote } from "@/components/ui/StatusNote";
import { useTodayOslo } from "@/hooks/useTodayOslo";
import {
  formatDayLabel,
  getForecastFreshness,
} from "@/lib/avalanche/validity";
import { joinClasses } from "@/lib/ui/primitives";
import type {
  AvalancheDayForecast,
  AvalancheForecastResponse,
} from "@/types/avalanche";

const STALE_REFETCH_MS = 30 * 60 * 1000;

interface AvalancheForecastCardProps {
  readonly regionId?: number;
  readonly defaultExpanded?: boolean;
  readonly compact?: boolean;
  readonly embedded?: boolean;
}

function formatValidDate(validFrom: string): string {
  const datePart = validFrom.slice(0, 10);
  const parts = datePart.split("-");
  if (parts.length !== 3) return datePart;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

export function AvalancheForecastCard({
  regionId = INDRE_SOGN_REGION_ID,
  defaultExpanded = false,
  compact = false,
  embedded = false,
}: AvalancheForecastCardProps) {
  const todayOslo = useTodayOslo();
  const [data, setData] = useState<AvalancheForecastResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(defaultExpanded);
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
  const currentMeta = activeDay ? DANGER_LEVEL_META[activeDay.dangerLevel] : null;
  const varsomUrl =
    activeDay?.varsomUrl ?? data?.varsomUrl ?? buildVarsomRegionUrl("Indre Sogn");

  useEffect(() => {
    selectedRegIdRef.current = activeDay?.regId ?? null;
  }, [activeDay]);

  return (
    <section
      aria-label="Skredvarsel fra Varsom"
      className={joinClasses(
        "rounded-card border bg-surface text-ink",
        currentMeta ? currentMeta.borderClass : "border-line",
        embedded ? "w-full p-4" : "shadow-map-card",
        !embedded && (compact ? "max-w-sm p-3" : "p-4 sm:p-5"),
      )}
    >
      {loading ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">
              Varsom skredvarsel
            </span>
            <span className="text-xs text-muted">Henter…</span>
          </div>
          <p className="text-[13px] text-muted">Laster varsel for Indre Sogn…</p>
        </div>
      ) : null}

      {!loading && (error || !activeDay || !currentMeta) ? (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-ink">Skredvarsel · Indre Sogn</h2>
            <a
              href={varsomUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ui-focus-ring text-[13px] font-semibold text-ink underline decoration-outline underline-offset-2 hover:text-muted"
            >
              varsom.no
            </a>
          </div>
          <StatusNote tone="error">
            {error ?? "Ingen aktivt skredvarsel tilgjengelig akkurat nå."}
          </StatusNote>
        </div>
      ) : null}

      {!loading && activeDay && currentMeta ? (
        <div className="space-y-3">
          {!hasTodayForecast ? (
            <StatusNote tone="stale">
              Varselet for i dag er ikke hentet ennå. Sjekk{" "}
              <a
                href={varsomUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-ink underline decoration-outline underline-offset-2 hover:text-muted"
              >
                varsom.no
              </a>
              .
            </StatusNote>
          ) : null}

          {refreshError ? (
            <StatusNote tone="stale">{refreshError}</StatusNote>
          ) : null}

          <div className="flex items-start gap-3">
            <DangerBadge level={activeDay.dangerLevel} size={compact ? 48 : 64} />

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <h2
                  className={joinClasses(
                    "font-extrabold leading-tight text-ink",
                    compact ? "text-base" : "text-[22px]",
                  )}
                >
                  {currentMeta.label}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
                <span>{activeDay.regionName}</span>
                <span>{formatValidDate(activeDay.validFrom)}</span>
                {activeFreshness === "expired" ? (
                  <span className="rounded bg-fill px-1.5 py-0.5 text-xs font-semibold text-ink ring-1 ring-outline">
                    Utløpt
                  </span>
                ) : null}
                {activeDay.isTendency ? (
                  <span className="rounded bg-fill px-1.5 py-0.5 text-xs font-semibold text-ink">
                    Redusert varsel
                  </span>
                ) : null}
                {data?.stale ? (
                  <span className="rounded bg-fill px-1.5 py-0.5 text-xs font-semibold text-ink">
                    Hurtigbufret
                  </span>
                ) : null}
                {refreshing ? (
                  <span className="rounded bg-fill px-1.5 py-0.5 text-xs font-semibold text-ink">
                    Oppdaterer…
                  </span>
                ) : null}
              </div>

              <p
                className={joinClasses(
                  "leading-relaxed text-ink",
                  compact && !expanded ? "line-clamp-3 text-[13px]" : "text-[14px]",
                )}
              >
                {activeDay.mainText}
              </p>

              {activeDay.emergencyWarning ? (
                <StatusNote tone="error" title="Nødvarsel">
                  {activeDay.emergencyWarning}
                </StatusNote>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5">
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              aria-expanded={expanded}
              className="ui-focus-ring min-h-9 cursor-pointer rounded-button border border-outline bg-fill px-3 py-1.5 text-[13px] font-semibold text-ink transition-colors hover:bg-fill-strong"
            >
              {expanded ? "Skjul detaljer" : "Vis skredproblemer & råd"}
            </button>

            <a
              href={varsomUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ui-focus-ring text-[13px] font-semibold text-ink underline decoration-outline underline-offset-2 hover:text-muted"
            >
              Se på varsom.no ↗
            </a>
          </div>

          {expanded ? (
            <div className="space-y-3 border-t border-line pt-3">
              {data && data.days.length > 1 ? (
                <div
                  role="tablist"
                  aria-label="Velg varslingsdag"
                  className="flex flex-wrap gap-1.5"
                >
                  {data.days.map((day, index) => {
                    const isSelected = index === selectedDayIndex;
                    const dayMeta = DANGER_LEVEL_META[day.dangerLevel];
                    return (
                      <button
                        key={day.regId || day.validFrom}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        onClick={() => {
                          setSelectedDayIndex(index);
                          selectedRegIdRef.current = day.regId;
                        }}
                        className={joinClasses(
                          "ui-focus-ring flex min-h-9 cursor-pointer items-center gap-1.5 rounded-button border px-2.5 py-1 text-xs font-semibold transition-colors",
                          isSelected
                            ? "border-ink bg-ink text-surface"
                            : "border-line bg-fill text-ink hover:bg-fill-strong",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 rounded-full border border-ink/20"
                          style={{ backgroundColor: dayMeta.bgHex }}
                        />
                        <span>{formatDayLabel(day.validFrom, todayOslo)}</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {activeDay.problems.length > 0 ? (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                    Skredproblemer
                  </h3>
                  <ul className="space-y-2">
                    {activeDay.problems.map((problem) => (
                      <li
                        key={problem.id}
                        className="flex items-start gap-3 rounded-control border border-line bg-fill p-3"
                      >
                        <AspectCompass exposed={problem.validExpositions} size={56} />
                        <div className="min-w-0 flex-1 space-y-1 text-[13px]">
                          <p className="font-bold text-ink">{problem.problemTypeName}</p>
                          <p className="text-xs font-semibold text-muted">
                            {problem.exposedHeight.label}
                            {problem.validExpositions.length > 0
                              ? ` · ${problem.validExpositions.join(", ")}`
                              : ""}
                          </p>
                          <p className="text-xs text-ink">
                            {[
                              problem.triggerSensitivityName,
                              problem.destructiveSizeName,
                              problem.propagationName,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                          {problem.causeName ? (
                            <p className="text-xs text-muted">
                              Svakt lag: {problem.causeName}
                            </p>
                          ) : null}
                          {problem.summaryText ? (
                            <p className="text-xs leading-snug text-ink">
                              {problem.summaryText}
                            </p>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {activeDay.advices.length > 0 ? (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                    Ferdselsråd
                  </h3>
                  <ul className="list-disc space-y-1 pl-4 text-[13px] text-ink">
                    {activeDay.advices.map((advice) => (
                      <li key={advice.id}>{advice.text}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {(activeDay.snowSurface || activeDay.currentWeakLayers) ? (
                <div className="space-y-1.5 border-t border-line pt-2.5 text-[13px] text-ink">
                  {activeDay.currentWeakLayers ? (
                    <p>
                      <span className="font-semibold text-ink">Svake lag: </span>
                      {activeDay.currentWeakLayers}
                    </p>
                  ) : null}
                  {activeDay.snowSurface ? (
                    <p>
                      <span className="font-semibold text-ink">Snødekke: </span>
                      {activeDay.snowSurface}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {data?.attribution ? (
                <p className="text-xs text-muted">{data.attribution}</p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      <p className="mt-3 border-t border-line pt-2.5 text-xs leading-snug text-muted">
        {data?.disclaimer ?? AVALANCHE_DISCLAIMER}
      </p>
    </section>
  );
}
