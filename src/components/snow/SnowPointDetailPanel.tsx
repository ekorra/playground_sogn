"use client";

import { useState } from "react";
import { SENORGE_PORTAL_URL, SNOW_ATTRIBUTION } from "@/config/snow-layers";
import { formatNorwegianDateFull, formatNorwegianDateShort } from "@/lib/snow/dates";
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
    (max, item) => (item.snowDepthCm !== null && item.snowDepthCm > max ? item.snowDepthCm : max),
    0,
  );
  const maxFresh = daily.reduce(
    (max, item) => (item.freshSnowCm !== null && item.freshSnowCm > max ? item.freshSnowCm : max),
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
    <div className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
        <span>Utvikling ({daily.length} dager)</span>
        <span className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="h-2 w-2 rounded-sm bg-sky-400/80" />
            Historikk
          </span>
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="h-2 w-2 rounded-sm bg-violet-400/85" />
            Prognose
          </span>
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="h-2 w-2 rounded-sm bg-cyan-300" />
            Nysnø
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
          stroke="#334155"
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
                fill={isSelected ? "rgba(34, 211, 238, 0.14)" : "transparent"}
              />
              {depthH > 0 && (
                <rect
                  x={barX}
                  y={height - padBottom - depthH}
                  width={barWidth}
                  height={depthH}
                  rx={Math.min(2, barWidth / 3)}
                  fill={day.isForecast ? "rgba(167, 139, 250, 0.8)" : "rgba(56, 189, 248, 0.72)"}
                  stroke={isSelected ? "#f8fafc" : "none"}
                  strokeWidth={isSelected ? 1.2 : 0}
                />
              )}
              {freshH > 0 && (
                <rect
                  x={barX + barWidth * 0.2}
                  y={height - padBottom - freshH}
                  width={Math.max(1, barWidth * 0.6)}
                  height={freshH}
                  rx={1}
                  fill={day.isForecast ? "#e879f9" : "#22d3ee"}
                />
              )}
              {isSelected && (
                <circle
                  cx={centerX}
                  cy={height - 3}
                  r={2}
                  fill="#22d3ee"
                />
              )}
            </g>
          );
        })}
      </svg>

      <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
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
}: SnowPointDetailPanelProps) {
  const [tableExpanded, setTableExpanded] = useState(false);

  const selectedDay = data?.daily.find((day) => day.date === selectedDate) ?? null;
  const fallbackDay = data && data.daily.length > 0 ? data.daily[data.daily.length - 1] : null;
  const activeDay = selectedDay ?? fallbackDay;
  const showTableInline = Boolean(data && data.daily.length <= 14);
  const showTable = Boolean(data && (showTableInline || tableExpanded));

  return (
    <aside
      role="region"
      aria-label="Snødybde for valgt punkt"
      className="pointer-events-auto max-h-[58dvh] w-[min(25rem,calc(100vw-1.5rem))] overflow-y-auto rounded-xl border border-slate-700/80 bg-slate-900/95 p-4 text-slate-100 shadow-2xl backdrop-blur"
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                  mode === "forecast"
                    ? "border-violet-400/50 bg-violet-500/20 text-violet-200"
                    : "border-cyan-400/50 bg-cyan-500/20 text-cyan-200"
                }`}
              >
                {mode === "forecast" ? "Snø fremover" : "Aggregert snø"}
              </span>
              {data?.stale && (
                <span className="rounded-full border border-amber-500/40 bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                  Hurtigbufret
                </span>
              )}
            </div>
            <h2 className="text-sm font-semibold text-slate-100">Snødybde i punkt</h2>
            <p className="font-mono text-[11px] text-slate-400">
              {formatCoord(coords.lat, "N", "S")}, {formatCoord(coords.lng, "Ø", "V")}
              {data?.location.gridAltitudeM !== null &&
                data?.location.gridAltitudeM !== undefined && (
                  <span> · {data.location.gridAltitudeM} moh. (1×1 km)</span>
                )}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Lukk snødybdepanel"
            className="shrink-0 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-xs text-slate-300 transition hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
          >
            Lukk
          </button>
        </div>

        {loading && !data && (
          <p className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-4 text-center text-xs text-slate-300">
            Henter snødata fra NVE seNorge…
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="space-y-2 rounded-lg border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200"
          >
            <p>{error}</p>
            {retryable && (
              <button
                type="button"
                onClick={onRetry}
                className="rounded border border-rose-400/50 bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-100 transition hover:bg-rose-500/30"
              >
                Prøv igjen
              </button>
            )}
          </div>
        )}

        {data && (
          <>
            <dl className="grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                <dt className="flex items-center justify-between gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  <span>Snødybde</span>
                  {activeDay?.isForecast && (
                    <span className="rounded bg-violet-500/25 px-1 py-0.5 text-[9px] font-semibold normal-case text-violet-200">
                      Prognose
                    </span>
                  )}
                </dt>
                <dd className="mt-0.5 font-mono text-base font-semibold text-slate-100">
                  {formatCm(activeDay?.snowDepthCm ?? data.summary.endSnowDepthCm)}
                </dd>
                {activeDay && (
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {formatNorwegianDateFull(activeDay.date)}
                  </p>
                )}
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Netto endring (Δ)
                </dt>
                <dd
                  className={`mt-0.5 font-mono text-base font-semibold ${
                    data.summary.snowDepthChangeCm === null
                      ? "text-slate-100"
                      : data.summary.snowDepthChangeCm > 0
                        ? "text-cyan-200"
                        : data.summary.snowDepthChangeCm < 0
                          ? "text-amber-200"
                          : "text-slate-100"
                  }`}
                >
                  {formatDeltaCm(data.summary.snowDepthChangeCm)}
                </dd>
                <p className="mt-0.5 text-[10px] text-slate-400">
                  {formatCm(data.summary.startSnowDepthCm)} → {formatCm(data.summary.endSnowDepthCm)} · Maks{" "}
                  {formatCm(data.summary.maxSnowDepthCm)}
                </p>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Akkumulert nysnø
                </dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold text-cyan-200">
                  {formatCm(data.summary.totalFreshSnowCm)}
                </dd>
                <p className="mt-0.5 text-[10px] text-slate-400">
                  {data.period.days} dager ({formatNorwegianDateShort(data.period.from)}–
                  {formatNorwegianDateShort(data.period.to)})
                </p>
              </div>

              {data.summary.forecastFreshSnowCm !== null ? (
                <div className="rounded-lg border border-violet-500/35 bg-violet-950/30 p-2.5">
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-violet-300">
                    Forventet nysnø fremover
                  </dt>
                  <dd className="mt-0.5 font-mono text-sm font-semibold text-violet-100">
                    {formatCm(data.summary.forecastFreshSnowCm)}
                  </dd>
                  {activeDay && (
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      Nysnø {formatNorwegianDateShort(activeDay.date)}:{" "}
                      {formatCm(activeDay.freshSnowCm)}
                    </p>
                  )}
                </div>
              ) : (
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Nysnø valgt dag
                  </dt>
                  <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-100">
                    {formatCm(activeDay?.freshSnowCm ?? null)}
                  </dd>
                  {activeDay && (
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {formatNorwegianDateFull(activeDay.date)}
                    </p>
                  )}
                </div>
              )}
            </dl>

            <DailyBarChart
              daily={data.daily}
              selectedDate={selectedDate}
              onSelectDate={onSelectDate}
            />

            {!showTableInline && (
              <button
                type="button"
                aria-expanded={tableExpanded}
                onClick={() => setTableExpanded((prev) => !prev)}
                className="w-full rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-slate-700"
              >
                {tableExpanded
                  ? "Skjul dag-for-dag tabell"
                  : `Vis dag-for-dag tabell (${data.daily.length} dager)`}
              </button>
            )}

            {showTable && (
              <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-800 bg-slate-950/60">
                <table className="w-full text-left text-[11px]">
                  <thead className="sticky top-0 bg-slate-900 text-[10px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-2 py-1 font-semibold">Dato</th>
                      <th className="px-2 py-1 text-right font-semibold">Snødybde</th>
                      <th className="px-2 py-1 text-right font-semibold">Nysnø</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 font-mono">
                    {data.daily.map((day) => {
                      const isSelected = day.date === selectedDate;
                      return (
                        <tr
                          key={day.date}
                          onClick={() => onSelectDate(day.date)}
                          className={`cursor-pointer transition hover:bg-slate-800/70 ${
                            isSelected ? "bg-cyan-500/15 text-cyan-100" : "text-slate-200"
                          }`}
                        >
                          <td className="px-2 py-1">
                            {formatNorwegianDateShort(day.date)}{" "}
                            {day.isForecast && (
                              <span className="font-sans text-[9px] font-semibold text-violet-300">
                                prog.
                              </span>
                            )}
                          </td>
                          <td className="px-2 py-1 text-right">{formatCm(day.snowDepthCm)}</td>
                          <td className="px-2 py-1 text-right text-cyan-300">
                            {formatCm(day.freshSnowCm)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        <div className="flex items-center justify-between gap-2 border-t border-slate-800 pt-2 text-[10px] text-slate-400">
          <span>{SNOW_ATTRIBUTION}</span>
          <a
            href={SENORGE_PORTAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sky-300 underline decoration-sky-500/60 hover:text-sky-200"
          >
            senorge.no
          </a>
        </div>
      </div>
    </aside>
  );
}
