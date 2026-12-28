"use client";

import { SENORGE_PORTAL_URL, SNOW_ATTRIBUTION } from "@/config/snow-layers";
import { SnowMapEstimateNote } from "@/components/snow/SnowMapEstimateNote";
import { SnowBars } from "@/components/ui/SnowBars";
import { StatusNote } from "@/components/ui/StatusNote";
import { formatSnowGridAltitudeNote } from "@/lib/point-card";
import { formatSnowCm } from "@/lib/snow/snow-ui";
import type { SnowPointResponse } from "@/types/snow";

export interface PointSnowProps {
  readonly data: SnowPointResponse | null;
  readonly loading: boolean;
  readonly error: string | null;
  readonly retryable: boolean;
  readonly lat: number;
  readonly lng: number;
  readonly selectedDay: string;
  readonly pointElevationM: number | null;
  readonly onSelectDay: (day: string) => void;
  readonly onRetry: () => void;
}

/**
 * Snødel av samlet punktkort (Spec 14, `task-029`).
 * Bruker alltid «beregnet» om seNorge-modellen og merker høydeavvik > 150 m.
 */
export function PointSnow({
  data,
  loading,
  error,
  retryable,
  lat,
  lng,
  selectedDay,
  pointElevationM,
  onSelectDay,
  onRetry,
}: PointSnowProps) {
  const activeDay = data?.daily.find((day) => day.date === selectedDay) ?? null;
  const gridAltitudeNote = formatSnowGridAltitudeNote(
    data?.location.gridAltitudeM,
    pointElevationM,
  );

  const freshSnowText =
    activeDay === null
      ? data
        ? "Valgt dag ligger utenfor hentet snøperiode."
        : null
      : activeDay.freshSnowCm === null
        ? "Beregnet nysnø mangler for denne dagen."
        : activeDay.isForecast
          ? `${formatSnowCm(activeDay.freshSnowCm)} beregnet nysnø ventet denne dagen.`
          : `${formatSnowCm(activeDay.freshSnowCm)} beregnet nysnø denne dagen.`;

  return (
    <section
      role="region"
      aria-label="Snødybde"
      className="min-w-0 space-y-2.5"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="rounded-full border border-line bg-fill px-2.5 py-0.5 text-xs font-semibold text-ink">
          {activeDay?.isForecast ? "Prognose" : "Beregnet"}
        </span>
        {data?.stale ? (
          <span className="rounded-full border border-outline bg-fill px-2.5 py-0.5 text-xs font-semibold text-ink">
            Hurtigbufret
          </span>
        ) : null}
      </div>

      {loading && !data ? (
        <div className="min-h-[140px] space-y-2.5">
          <StatusNote tone="loading">Henter beregnet snødybde fra seNorge…</StatusNote>
          <div className="h-14 rounded-control bg-fill motion-safe:animate-pulse" aria-hidden="true" />
        </div>
      ) : error ? (
        <div className="min-h-[140px] space-y-2.5">
          {retryable ? (
            <>
              <SnowMapEstimateNote lat={lat} lng={lng} date={selectedDay} />
              <StatusNote tone="error" onAction={onRetry} actionLabel="Prøv igjen">
                {error}
              </StatusNote>
            </>
          ) : (
            <StatusNote tone="empty">{error}</StatusNote>
          )}
        </div>
      ) : data ? (
        <div className="min-h-[140px] space-y-2">
          <div className="flex items-baseline gap-2">
            <p className="text-[32px] font-extrabold leading-none text-ink lg:text-[28px]">
              {activeDay ? formatSnowCm(activeDay.snowDepthCm) : "—"}
            </p>
            <span className="text-[13px] text-muted">snødybde</span>
          </div>

          {data.daily.length > 0 ? (
            <SnowBars
              daily={data.daily}
              selectedDate={selectedDay}
              onSelectDate={onSelectDay}
              heightClassName="h-14 lg:h-12"
            />
          ) : null}

          {freshSnowText ? (
            <p className="text-[13px] leading-snug text-muted">{freshSnowText}</p>
          ) : null}

          {gridAltitudeNote ? (
            <p className="text-[13px] font-medium leading-snug text-ink">
              {gridAltitudeNote}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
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
      ) : null}
    </section>
  );
}
