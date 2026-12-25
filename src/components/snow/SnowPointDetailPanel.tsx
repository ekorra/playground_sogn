"use client";

import { useState } from "react";
import { SENORGE_PORTAL_URL, SNOW_ATTRIBUTION } from "@/config/snow-layers";
import { StatusNote } from "@/components/ui/StatusNote";
import { formatNorwegianDateFull, formatNorwegianDateShort } from "@/lib/snow/dates";
import { COLOR_TOKENS } from "@/lib/ui/tokens";
import { joinClasses } from "@/lib/ui/primitives";
import type { SnowDailyPoint, SnowMapMode, SnowPointResponse } from "@/types/snow";

interface SnowPointDetailPanelProps {
  readonly coords: { readonly lat: number; readonly lng: number };
  readonly mode: SnowMapMode;
  readonly selectedDate: string;
  readonly data: SnowPointResponse | null;
  readonly loading: boolean;
  readonly error: string | null;
  readonly retryable: boolean;
  readonly onSelectDate: (date: string) => void;
  readonly onRetry: () => void;
  readonly onClose: () => void;
  readonly embedded?: boolean;
}

function formatCm(value: number | null): string {
  if (value === null) return "—";
  return `${value.toFixed(1).replace(".", ",")} cm`;
}

function formatDeltaCm(value: number | null): string {
  if (value === null) return "—";
  const prefix = value > 0 ? "+" : "";
  return `${prefix}${value.toFixed(1).replace(".", ",")} cm`;
}

function formatCoord(value: number, pos: string, neg: string): string {
  const dir = value >= 0 ? pos : neg;
  return `${Math.abs(value).toFixed(3).replace(".", ",")}°${dir}`;
}

interface DailyBarChartProps {
  readonly daily: readonly SnowDailyPoint[];
  readonly selectedDate: string;
  readonly onSelectDate: (date: string) => void;
}

function DailyBarChart({ daily, selectedDate, onSelectDate }: DailyBarChartProps) {
  if (daily.length === 0) return null;

  const maxDepth = daily.reduce(
    (max, item) =>
      item.snowDepthCm !== null && item.snowDepthCm > max ? item.snowDepthCm : max,
    0,
  );
  const maxFresh = daily.reduce(
    (max, item) =>
      item.freshSnowCm !== null && item.freshSnowCm > max ? item.freshSnowCm : max,
    0,
  );
  const scaleMax = Math.max(maxDepth, maxFresh, 1);

  const width = 360;
  const height = 84;
  const padTop = 6;
  const padBottom = 8;
  const plotHeight = height - padTop - padBottom;
  const slotWidth = width / daily.length;
  const barWidth = Math.max(1.5, Math.min(20, slotWidth * 0.72));

  return (
    <div className="space-y-1.5 rounded-control border border-line bg-fill p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>Utvikling ({daily.length} dager)</span>
        <span className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-snow-past" />
            Beregnet
          </span>
          <span className="inline-flex items-center gap-1">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-sm border border-snow-past bg-snow-forecast"
            />
            Prognose
          </span>
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-[5.25rem] w-full overflow-visible"
        role="img"
        aria-label="Dag-for-dag diagram for snødybde og nysnø"
      >
        <line
          x1={0}
          y1={height - padBottom}
          x2={width}
          y2={height - padBottom}
          stroke={COLOR_TOKENS.outline}
          strokeWidth={1}
        />

        {daily.map((day, idx) => {
          const centerX = idx * slotWidth + slotWidth / 2;
          const barX = centerX - barWidth / 2;
          const depthVal = day.snowDepthCm ?? 0;
          const depthH =
            day.snowDepthCm !== null ? Math.max(1, (depthVal / scaleMax) * plotHeight) : 0;
          const freshVal = day.freshSnowCm ?? 0;
          const freshH =
            day.freshSnowCm !== null && freshVal > 0
              ? Math.max(2, (freshVal / scaleMax) * plotHeight)
              : 0;
          const isSelected = day.date === selectedDate;
          const tooltip = `${formatNorwegianDateFull(day.date)}: snødybde ${formatCm(day.snowDepthCm)}, nysnø ${formatCm(day.freshSnowCm)}`;

          return (
            <g
              key={day.date}
              className="cursor-pointer"
              onClick={() => onSelectDate(day.date)}
            >
              <title>{tooltip}</title>
              <rect
                x={idx * slotWidth}
                y={0}
                width={slotWidth}
                height={height}
                fill={isSelected ? "rgba(18, 36, 43, 0.08)" : "transparent"}
              />
              {depthH > 0 ? (
                <rect
                  x={barX}
                  y={height - padBottom - depthH}
                  width={barWidth}
                  height={depthH}
                  rx={Math.min(2, barWidth / 3)}
                  fill={
                    isSelected
                      ? COLOR_TOKENS.ink
                      : day.isForecast
                        ? COLOR_TOKENS.snowForecast
                        : COLOR_TOKENS.snowPast
                  }
                  stroke={
                    isSelected
                      ? COLOR_TOKENS.ink
                      : day.isForecast
                        ? COLOR_TOKENS.snowPast
                        : "none"
                  }
                  strokeWidth={day.isForecast || isSelected ? 1.2 : 0}
                />
              ) : null}
              {freshH > 0 ? (
                <rect
                  x={barX + barWidth * 0.25}
                  y={height - padBottom - freshH}
                  width={Math.max(1, barWidth * 0.5)}
                  height={freshH}
                  rx={1}
                  fill={isSelected ? COLOR_TOKENS.surface : COLOR_TOKENS.ink}
                  fillOpacity={isSelected ? 0.55 : 0.25}
                />
              ) : null}
            </g>
          );
        })}
      </svg>

      <div className="flex items-center justify-between text-xs text-muted">
        <span>{formatNorwegianDateShort(daily[0].date)}</span>
        <span>Maks {formatCm(maxDepth > 0 ? maxDepth : null)}</span>
        <span>{formatNorwegianDateShort(daily[daily.length - 1].date)}</span>
      </div>
    </div>
  );
}

export function SnowPointDetailPanel({
  coords,
  mode,
  selectedDate,
  data,
  loading,
  error,
  retryable,
  onSelectDate,
  onRetry,
  onClose,
  embedded = false,
}: SnowPointDetailPanelProps) {
  const [tableExpanded, setTableExpanded] = useState(false);

  const selectedDay = data?.daily.find((day) => day.date === selectedDate) ?? null;
  const fallbackDay =
    data && data.daily.length > 0 ? data.daily[data.daily.length - 1] : null;
  const activeDay = selectedDay ?? fallbackDay;
  const showTableInline = Boolean(data && data.daily.length <= 14);
  const showTable = Boolean(data && (showTableInline || tableExpanded));

  return (
    <aside
      role="region"
      aria-label="Snødybde for valgt punkt"
      className={
        embedded
          ? "w-full min-w-0 text-ink"
          : "pointer-events-auto max-h-[55dvh] [@media(max-height:799px)]:max-h-[45dvh] w-[min(26rem,calc(100vw-2rem))] overflow-y-auto rounded-card border border-line bg-surface p-4 text-ink shadow-map-card"
      }
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full border border-line bg-fill px-2.5 py-0.5 text-xs font-semibold text-ink">
                {mode === "forecast" ? "Snø fremover" : "Aggregert snø"}
              </span>
              {data?.stale ? (
                <span className="rounded-full border border-outline bg-fill px-2.5 py-0.5 text-xs font-semibold text-ink">
                  Hurtigbufret
                </span>
              ) : null}
            </div>
            <h2 className="text-base font-bold text-ink">Snødybde i punkt</h2>
            <p className="text-[13px] text-muted">
              {formatCoord(coords.lat, "N", "S")}, {formatCoord(coords.lng, "Ø", "V")}
              {data?.location.gridAltitudeM !== null &&
              data?.location.gridAltitudeM !== undefined ? (
                <span> · {data.location.gridAltitudeM} moh. (1×1 km)</span>
              ) : null}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Lukk snødybdepanel"
            className="ui-focus-ring min-h-11 min-w-11 shrink-0 cursor-pointer rounded-button border border-outline bg-fill px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-fill-strong lg:min-h-9 lg:min-w-0 lg:px-2.5 lg:py-1"
          >
            Lukk
          </button>
        </div>

        {loading && !data ? (
          <StatusNote tone="loading">Henter snødata fra NVE seNorge…</StatusNote>
        ) : null}

        {error ? (
          <StatusNote
            tone="error"
            onAction={retryable ? onRetry : undefined}
            actionLabel="Prøv igjen"
          >
            {error}
          </StatusNote>
        ) : null}

        {data ? (
          <>
            <dl className="grid grid-cols-2 gap-2">
              <div className="rounded-control border border-line bg-fill p-2.5">
                <dt className="flex items-center justify-between gap-1 text-xs font-bold uppercase tracking-wider text-muted">
                  <span>Snødybde</span>
                  {activeDay?.isForecast ? (
                    <span className="rounded bg-snow-forecast px-1.5 py-0.5 text-xs font-semibold normal-case text-ink">
                      Prognose
                    </span>
                  ) : null}
                </dt>
                <dd className="mt-0.5 text-lg font-extrabold text-ink">
                  {formatCm(activeDay?.snowDepthCm ?? data.summary.endSnowDepthCm)}
                </dd>
                {activeDay ? (
                  <p className="mt-0.5 text-xs text-muted">
                    {formatNorwegianDateFull(activeDay.date)}
                  </p>
                ) : null}
              </div>

              <div className="rounded-control border border-line bg-fill p-2.5">
                <dt className="text-xs font-bold uppercase tracking-wider text-muted">
                  Netto endring (Δ)
                </dt>
                <dd className="mt-0.5 text-lg font-extrabold text-ink">
                  {formatDeltaCm(data.summary.snowDepthChangeCm)}
                </dd>
                <p className="mt-0.5 text-xs text-muted">
                  {formatCm(data.summary.startSnowDepthCm)} →{" "}
                  {formatCm(data.summary.endSnowDepthCm)} · Maks{" "}
                  {formatCm(data.summary.maxSnowDepthCm)}
                </p>
              </div>

              <div className="rounded-control border border-line bg-fill p-2.5">
                <dt className="text-xs font-bold uppercase tracking-wider text-muted">
                  Akkumulert nysnø
                </dt>
                <dd className="mt-0.5 text-base font-extrabold text-ink">
                  {formatCm(data.summary.totalFreshSnowCm)}
                </dd>
                <p className="mt-0.5 text-xs text-muted">
                  {data.period.days} dager ({formatNorwegianDateShort(data.period.from)}–
                  {formatNorwegianDateShort(data.period.to)})
                </p>
              </div>

              {data.summary.forecastFreshSnowCm !== null ? (
                <div className="rounded-control border border-snow-past bg-snow-forecast p-2.5">
                  <dt className="text-xs font-bold uppercase tracking-wider text-ink">
                    Forventet nysnø
                  </dt>
                  <dd className="mt-0.5 text-base font-extrabold text-ink">
                    {formatCm(data.summary.forecastFreshSnowCm)}
                  </dd>
                  {activeDay ? (
                    <p className="mt-0.5 text-xs text-muted">
                      Nysnø {formatNorwegianDateShort(activeDay.date)}:{" "}
                      {formatCm(activeDay.freshSnowCm)}
                    </p>
                  ) : null}
                </div>
              ) : (
                <div className="rounded-control border border-line bg-fill p-2.5">
                  <dt className="text-xs font-bold uppercase tracking-wider text-muted">
                    Nysnø valgt dag
                  </dt>
                  <dd className="mt-0.5 text-base font-extrabold text-ink">
                    {formatCm(activeDay?.freshSnowCm ?? null)}
                  </dd>
                  {activeDay ? (
                    <p className="mt-0.5 text-xs text-muted">
                      {formatNorwegianDateFull(activeDay.date)}
                    </p>
                  ) : null}
                </div>
              )}
            </dl>

            <DailyBarChart
              daily={data.daily}
              selectedDate={selectedDate}
              onSelectDate={onSelectDate}
            />

            {!showTableInline ? (
              <button
                type="button"
                aria-expanded={tableExpanded}
                onClick={() => setTableExpanded((prev) => !prev)}
                className="ui-focus-ring min-h-9 w-full cursor-pointer rounded-button border border-outline bg-fill px-3 py-1.5 text-[13px] font-semibold text-ink transition-colors hover:bg-fill-strong"
              >
                {tableExpanded
                  ? "Skjul dag-for-dag tabell"
                  : `Vis dag-for-dag tabell (${data.daily.length} dager)`}
              </button>
            ) : null}

            {showTable ? (
              <div className="max-h-40 overflow-y-auto rounded-control border border-line bg-surface">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-fill text-xs uppercase tracking-wider text-muted">
                    <tr>
                      <th className="px-2.5 py-1.5 font-bold">Dato</th>
                      <th className="px-2.5 py-1.5 text-right font-bold">Snødybde</th>
                      <th className="px-2.5 py-1.5 text-right font-bold">Nysnø</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {data.daily.map((day) => {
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
                            {formatNorwegianDateShort(day.date)}{" "}
                            {day.isForecast ? (
                              <span className="text-xs font-semibold text-muted">
                                prog.
                              </span>
                            ) : null}
                          </td>
                          <td className="px-2.5 py-1.5 text-right">
                            {formatCm(day.snowDepthCm)}
                          </td>
                          <td className="px-2.5 py-1.5 text-right">
                            {formatCm(day.freshSnowCm)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : null}
          </>
        ) : null}

        <div className="flex items-center justify-between gap-2 border-t border-line pt-2 text-xs text-muted">
          <span>{SNOW_ATTRIBUTION}</span>
          <a
            href={SENORGE_PORTAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="ui-focus-ring font-semibold text-ink underline decoration-outline underline-offset-2 hover:text-muted"
          >
            senorge.no
          </a>
        </div>
      </div>
    </aside>
  );
}
