"use client";

import { useEffect, useState } from "react";
import {
  AVALANCHE_DISCLAIMER,
  DANGER_LEVEL_META,
  INDRE_SOGN_REGION_ID,
  buildVarsomRegionUrl,
} from "@/config/avalanche";
import { AspectCompass } from "@/components/avalanche/AspectCompass";
import type {
  AvalancheDayForecast,
  AvalancheForecastResponse,
} from "@/types/avalanche";

interface AvalancheForecastCardProps {
  readonly regionId?: number;
  readonly defaultExpanded?: boolean;
  readonly compact?: boolean;
}

function formatDayLabel(validFrom: string, index: number): string {
  const datePart = validFrom.slice(0, 10);
  const parts = datePart.split("-");
  const shortDate =
    parts.length === 3 ? `${Number(parts[2])}.${Number(parts[1])}` : datePart;
  if (index === 0) return `I dag (${shortDate})`;
  if (index === 1) return `I morgen (${shortDate})`;
  return shortDate;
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
}: AvalancheForecastCardProps) {
  const [data, setData] = useState<AvalancheForecastResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetch(`/api/avalanche/forecast?regionId=${regionId}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const json = (await response.json()) as AvalancheForecastResponse;
        setData(json);
        const currentIdx = json.current
          ? json.days.findIndex((day) => day.regId === json.current?.regId)
          : -1;
        setSelectedDayIndex(currentIdx >= 0 ? currentIdx : 0);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setError("Kunne ikke hente skredvarsel fra Varsom akkurat nå.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [regionId]);

  const activeDay: AvalancheDayForecast | null =
    data?.days[selectedDayIndex] ?? data?.current ?? null;
  const currentMeta = activeDay ? DANGER_LEVEL_META[activeDay.dangerLevel] : null;
  const varsomUrl =
    activeDay?.varsomUrl ?? data?.varsomUrl ?? buildVarsomRegionUrl("Indre Sogn");

  return (
    <section
      aria-label="Skredvarsel fra Varsom"
      className={`rounded-xl border bg-slate-900/92 text-slate-100 shadow-xl backdrop-blur ${
        currentMeta ? currentMeta.borderClass : "border-slate-700/80"
      } ${compact ? "p-3 max-w-sm" : "p-4 sm:p-5"}`}
    >
      {loading && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Varsom skredvarsel
            </span>
            <span className="text-[11px] text-slate-500">Henter…</span>
          </div>
          <p className="text-xs text-slate-400">Laster varsel for Indre Sogn…</p>
        </div>
      )}

      {!loading && (error || !activeDay || !currentMeta) && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-100">
              Skredvarsel · Indre Sogn
            </h2>
            <a
              href={varsomUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-sky-300 underline decoration-sky-500/60 hover:text-sky-200"
            >
              varsom.no
            </a>
          </div>
          <p className="text-xs text-amber-300">
            {error ?? "Ingen aktivt skredvarsel tilgjengelig akkurat nå."}
          </p>
        </div>
      )}

      {!loading && activeDay && currentMeta && (
        <div className="space-y-3">
          <div className="flex items-start gap-3">
            <div
              className={`flex shrink-0 flex-col items-center justify-center rounded-lg px-2.5 py-1.5 font-bold shadow ${currentMeta.badgeClass} ${
                compact ? "min-w-12" : "min-w-14 py-2"
              }`}
              aria-label={`Faregrad ${activeDay.dangerLevel}: ${currentMeta.label}`}
            >
              <span className={compact ? "text-xl leading-none" : "text-2xl leading-none"}>
                {activeDay.dangerLevel === 0 ? "?" : activeDay.dangerLevel}
              </span>
              <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-tight">
                {currentMeta.label}
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h2
                  className={`font-semibold text-slate-100 ${
                    compact ? "text-sm" : "text-base"
                  }`}
                >
                  {activeDay.regionName}
                </h2>
                <span className="font-mono text-[11px] text-slate-400">
                  {formatValidDate(activeDay.validFrom)}
                </span>
                {activeDay.isExpired && (
                  <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-200 ring-1 ring-rose-500/40">
                    Utløpt
                  </span>
                )}
                {activeDay.isTendency && (
                  <span className="rounded bg-slate-700/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-200">
                    Redusert varsel
                  </span>
                )}
                {data?.stale && (
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-medium text-amber-200">
                    Hurtigbufret
                  </span>
                )}
              </div>

              <p
                className={`leading-snug text-slate-200 ${
                  compact && !expanded ? "line-clamp-3 text-xs" : "text-xs sm:text-sm"
                }`}
              >
                {activeDay.mainText}
              </p>

              {activeDay.emergencyWarning && (
                <p className="rounded border border-red-500/50 bg-red-950/60 px-2 py-1 text-[11px] font-medium text-red-200">
                  Nødvarsel: {activeDay.emergencyWarning}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2">
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              aria-expanded={expanded}
              className="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
            >
              {expanded ? "Skjul detaljer" : "Vis skredproblemer & råd"}
            </button>

            <a
              href={varsomUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-sky-300 underline decoration-sky-500/60 hover:text-sky-200"
            >
              Se på varsom.no ↗
            </a>
          </div>

          {expanded && (
            <div className="max-h-[45vh] space-y-3 overflow-y-auto border-t border-slate-800 pt-3 pr-1">
              {data && data.days.length > 1 && (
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
                        onClick={() => setSelectedDayIndex(index)}
                        className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                          isSelected
                            ? "border-sky-400 bg-sky-500/20 text-sky-100"
                            : "border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-800"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: dayMeta.bgHex }}
                        />
                        <span>{formatDayLabel(day.validFrom, index)}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {activeDay.problems.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Skredproblemer
                  </h3>
                  <ul className="space-y-2">
                    {activeDay.problems.map((problem) => (
                      <li
                        key={problem.id}
                        className="flex items-start gap-3 rounded-lg border border-slate-800 bg-slate-950/70 p-2.5"
                      >
                        <AspectCompass exposed={problem.validExpositions} size={52} />
                        <div className="min-w-0 flex-1 space-y-1 text-xs">
                          <p className="font-semibold text-slate-100">
                            {problem.problemTypeName}
                          </p>
                          <p className="text-[11px] text-sky-300">
                            {problem.exposedHeight.label}
                            {problem.validExpositions.length > 0
                              ? ` · ${problem.validExpositions.join(", ")}`
                              : ""}
                          </p>
                          <p className="text-[11px] text-slate-300">
                            {[
                              problem.triggerSensitivityName,
                              problem.destructiveSizeName,
                              problem.propagationName,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                          {problem.causeName && (
                            <p className="text-[11px] text-slate-400">
                              Svakt lag: {problem.causeName}
                            </p>
                          )}
                          {problem.summaryText && (
                            <p className="text-[11px] leading-snug text-slate-300">
                              {problem.summaryText}
                            </p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {activeDay.advices.length > 0 && (
                <div className="space-y-1.5">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Ferdselsråd
                  </h3>
                  <ul className="list-disc space-y-1 pl-4 text-xs text-slate-200">
                    {activeDay.advices.map((advice) => (
                      <li key={advice.id}>{advice.text}</li>
                    ))}
                  </ul>
                </div>
              )}

              {(activeDay.snowSurface || activeDay.currentWeakLayers) && (
                <div className="space-y-1.5 border-t border-slate-800 pt-2 text-xs text-slate-300">
                  {activeDay.currentWeakLayers && (
                    <p>
                      <span className="font-semibold text-slate-200">Svake lag: </span>
                      {activeDay.currentWeakLayers}
                    </p>
                  )}
                  {activeDay.snowSurface && (
                    <p>
                      <span className="font-semibold text-slate-200">Snødekke: </span>
                      {activeDay.snowSurface}
                    </p>
                  )}
                </div>
              )}

              {data?.attribution && (
                <p className="text-[10px] text-slate-500">{data.attribution}</p>
              )}
            </div>
          )}
        </div>
      )}

      <p className="mt-2.5 border-t border-slate-800/80 pt-2 text-[10px] leading-snug text-slate-400">
        {data?.disclaimer ?? AVALANCHE_DISCLAIMER}
      </p>
    </section>
  );
}
