"use client";

import { SENORGE_PORTAL_URL, SNOW_ATTRIBUTION } from "@/config/snow-layers";
import { SnowDailyTable } from "@/components/snow/SnowDailyTable";
import { SnowBars } from "@/components/ui/SnowBars";
import { StatusNote } from "@/components/ui/StatusNote";
import { formatNorwegianDateFull, formatNorwegianDateShort } from "@/lib/snow/dates";
import {
  formatSnowCm,
  formatSnowCoord,
  formatSnowDeltaCm,
} from "@/lib/snow/snow-ui";
import type { SnowMapMode, SnowPointResponse } from "@/types/snow";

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
  return formatSnowCm(value, { decimals: 1 });
}

function formatDeltaCm(value: number | null): string {
  return formatSnowDeltaCm(value, { decimals: 1 });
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
  const selectedDay = data?.daily.find((day) => day.date === selectedDate) ?? null;
  const fallbackDay =
    data && data.daily.length > 0 ? data.daily[data.daily.length - 1] : null;
  const activeDay = selectedDay ?? fallbackDay;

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
              {formatSnowCoord(coords.lat, "N", "S")},{" "}
              {formatSnowCoord(coords.lng, "Ø", "V")}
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

            <SnowBars
              daily={data.daily}
              selectedDate={selectedDate}
              onSelectDate={onSelectDate}
            />

            <SnowDailyTable
              daily={data.daily}
              selectedDate={selectedDate}
              onSelectDate={onSelectDate}
              defaultExpanded={data.daily.length <= 14}
            />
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
