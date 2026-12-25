"use client";

import { DANGER_LEVEL_META, INDRE_SOGN_REGION_NAME } from "@/config/avalanche";
import { DangerBadge } from "@/components/ui/DangerBadge";
import type { UseAvalancheForecastResult } from "@/hooks/useAvalancheForecast";
import { summarizeAvalancheForPoint } from "@/lib/avalanche/elevation-match";
import { describeExpositions } from "@/lib/avalanche/expositions";
import type { ElevationSource } from "@/types/weather";

export interface PointAvalancheProps {
  readonly forecast: UseAvalancheForecastResult;
  readonly elevationM: number | null;
  readonly elevationSource: ElevationSource | null;
  readonly onOpenAvalancheTheme: () => void;
}

/**
 * Skreddel av samlet punktkort (Spec 14, `task-029`).
 * Gjenbruker allerede hentet `useAvalancheForecast(selectedDay)` uten nytt API-kall.
 * Beskriver kun varselets høydelag og gir ingen terrengvurdering.
 */
export function PointAvalanche({
  forecast,
  elevationM,
  elevationSource,
  onOpenAvalancheTheme,
}: PointAvalancheProps) {
  const day = forecast.activeDay;
  const summary = summarizeAvalancheForPoint({
    day,
    elevationM,
    elevationSource,
    loading: forecast.loading,
    hasError: Boolean(forecast.error),
  });

  const levelMeta = day ? DANGER_LEVEL_META[day.dangerLevel] : null;
  const headingLabel = levelMeta
    ? levelMeta.label
    : forecast.loading
      ? "Laster varsel"
      : forecast.error
        ? "Varsel utilgjengelig"
        : "Ikke varslet ennå";
  const regionName =
    day?.regionName ?? forecast.data?.regionName ?? INDRE_SOGN_REGION_NAME;

  const expositionNotes = summary.insideProblems
    .filter((problem) => problem.validExpositions.length > 0)
    .map(
      (problem) =>
        `${problem.problemTypeName}: ${describeExpositions(problem.validExpositions)}`,
    );

  return (
    <section
      role="region"
      aria-label="Skredvarsel for punktet"
      className="min-w-0 space-y-2.5"
    >
      <div className="flex items-start gap-2.5">
        <DangerBadge level={day?.dangerLevel ?? null} size={48} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="text-[18px] font-extrabold leading-tight text-ink">
              {headingLabel}
            </p>
            {day?.isTendency ? (
              <span className="rounded-full border border-dashed border-outline bg-fill px-2 py-0.5 text-xs font-semibold text-ink">
                Tendens
              </span>
            ) : null}
          </div>
          <p className="text-[13px] text-muted">{regionName}</p>
        </div>
      </div>

      <p className="text-[14px] leading-snug text-ink">{summary.text}</p>

      {summary.secondaryText ? (
        <p className="text-[13px] leading-snug text-muted">{summary.secondaryText}</p>
      ) : null}

      {expositionNotes.length > 0 ? (
        <p className="text-[13px] leading-snug text-muted">
          Himmelretninger i varselet: {expositionNotes.join(" · ")}.
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs">
        <button
          type="button"
          onClick={onOpenAvalancheTheme}
          className="ui-focus-ring inline-flex min-h-11 cursor-pointer items-center font-semibold text-ink underline decoration-outline underline-offset-2 hover:text-muted lg:min-h-8"
        >
          Les hele varselet i Skred
        </button>
        <a
          href={forecast.varsomUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="ui-focus-ring inline-flex min-h-11 items-center font-semibold text-muted underline decoration-outline underline-offset-2 hover:text-ink lg:min-h-8"
        >
          varsom.no ↗
        </a>
      </div>
    </section>
  );
}
