"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { formatNorwegianDateShort } from "@/lib/snow/dates";
import { formatSnowCm, formatSnowDeltaCm } from "@/lib/snow/snow-ui";
import { joinClasses } from "@/lib/ui/primitives";
import type { SnowDailyPoint, SnowPointPeriod, SnowPointSummary } from "@/types/snow";

export interface SnowSummaryGridProps {
  readonly summary: SnowPointSummary;
  readonly period: SnowPointPeriod;
}

/**
 * Kompakt oppsummering av beregnet snøutvikling i valgt periode.
 */
export function SnowSummaryGrid({ summary, period }: SnowSummaryGridProps) {
  return (
    <div className="space-y-2">
      <dl className="grid grid-cols-3 gap-2">
        <div className="rounded-control border border-line bg-fill p-2.5">
          <dt className="text-xs font-medium text-muted">Endring</dt>
          <dd className="mt-0.5 text-[15px] font-extrabold text-ink">
            {formatSnowDeltaCm(summary.snowDepthChangeCm)}
          </dd>
        </div>

        <div className="rounded-control border border-line bg-fill p-2.5">
          <dt className="text-xs font-medium text-muted">Samlet nysnø</dt>
          <dd className="mt-0.5 text-[15px] font-extrabold text-ink">
            {formatSnowCm(summary.totalFreshSnowCm)}
          </dd>
        </div>

        <div className="rounded-control border border-line bg-fill p-2.5">
          <dt className="text-xs font-medium text-muted">Største dybde</dt>
          <dd className="mt-0.5 text-[15px] font-extrabold text-ink">
            {formatSnowCm(summary.maxSnowDepthCm)}
          </dd>
        </div>
      </dl>

      <p className="text-[13px] text-muted">
        {period.days} dager ({formatNorwegianDateShort(period.from)}–
        {formatNorwegianDateShort(period.to)})
        {summary.forecastFreshSnowCm !== null
          ? ` · Ventet nysnø (prognose): ${formatSnowCm(summary.forecastFreshSnowCm)}`
          : ""}
      </p>
    </div>
  );
}

export interface SnowDailyTableProps {
  readonly daily: readonly SnowDailyPoint[];
  readonly selectedDate: string;
  readonly onSelectDate: (date: string) => void;
  readonly defaultExpanded?: boolean;
  readonly className?: string;
}

/**
 * Sammenfoldbar dag-for-dag-tabell delt mellom `SnowTheme` og `SnowPointDetailPanel`.
 */
export function SnowDailyTable({
  daily,
  selectedDate,
  onSelectDate,
  defaultExpanded = false,
  className,
}: SnowDailyTableProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (daily.length === 0) {
    return null;
  }

  return (
    <div className={joinClasses("space-y-2", className)}>
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="ui-focus-ring flex min-h-11 w-full cursor-pointer items-center justify-between rounded-button border border-outline bg-fill px-3 py-1.5 text-[14px] font-semibold text-ink transition-colors hover:bg-fill-strong lg:min-h-9 lg:text-[13px]"
      >
        <span>
          {expanded
            ? "Skjul dag-for-dag tabell"
            : `Vis dag-for-dag tabell (${daily.length} dager)`}
        </span>
        <Icon
          name="chevron-down"
          size={16}
          className={joinClasses(
            "text-muted transition-transform motion-reduce:transition-none",
            expanded && "rotate-180",
          )}
        />
      </button>

      {expanded ? (
        <div className="max-h-52 overflow-y-auto rounded-control border border-line bg-surface">
          <table className="w-full text-left text-[13px]">
            <thead className="sticky top-0 bg-fill text-xs font-bold text-muted">
              <tr>
                <th className="px-2.5 py-2">Dato</th>
                <th className="px-2.5 py-2 text-right">Snødybde</th>
                <th className="px-2.5 py-2 text-right">Nysnø</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {daily.map((day) => {
                const isSelected = day.date === selectedDate;
                return (
                  <tr
                    key={day.date}
                    onClick={() => onSelectDate(day.date)}
                    className={joinClasses(
                      "cursor-pointer transition-colors hover:bg-fill",
                      isSelected ? "bg-fill-strong font-bold text-ink" : "text-ink",
                    )}
                  >
                    <td className="px-2.5 py-1.5">
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        onClick={(event) => {
                          event.stopPropagation();
                          onSelectDate(day.date);
                        }}
                        className="ui-focus-ring inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-control-sm text-left lg:min-h-7"
                      >
                        <span>{formatNorwegianDateShort(day.date)}</span>
                        <span className="text-xs font-normal text-muted">
                          {day.isForecast ? "prognose" : "beregnet"}
                        </span>
                      </button>
                    </td>
                    <td className="px-2.5 py-1.5 text-right">
                      {formatSnowCm(day.snowDepthCm)}
                    </td>
                    <td className="px-2.5 py-1.5 text-right">
                      {formatSnowCm(day.freshSnowCm)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
