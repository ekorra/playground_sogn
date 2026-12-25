"use client";

import { StatusNote } from "@/components/ui/StatusNote";
import {
  formatMeasuredTimeLabel,
  formatNumber,
  formatSnowDepthCm,
  formatTemperature,
  formatWind,
} from "@/lib/format";
import { degreesToCompass } from "@/lib/weather/symbols";
import type { WeatherStationObservation } from "@/types/weather";

export interface StationDetailProps {
  readonly station: WeatherStationObservation;
  readonly onRequestStationForecast: (station: WeatherStationObservation) => void;
  readonly onClose: () => void;
  readonly embedded?: boolean;
}

/**
 * Detaljvisning for målt Frost-værstasjon (skilt ut fra `WeatherDetailPanel` i `task-029`).
 * «Vis Yr-varsel her» åpner det samlede punktkortet for stasjonens posisjon og høyde.
 */
export function StationDetail({
  station,
  onRequestStationForecast,
  onClose,
  embedded = false,
}: StationDetailProps) {
  return (
    <aside
      role="region"
      aria-label="Værdetaljer"
      className={
        embedded
          ? "w-full min-w-0 text-ink"
          : "pointer-events-auto max-h-[55dvh] [@media(max-height:799px)]:max-h-[45dvh] w-[min(27rem,calc(100vw-2rem))] overflow-y-auto rounded-card border border-line bg-surface p-4 text-ink shadow-map-card"
      }
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full border border-line bg-fill px-2.5 py-0.5 text-xs font-semibold text-ink">
                Målestasjon
              </span>
              {station.elevationM !== null ? (
                <span className="rounded-full border border-line bg-fill px-2.5 py-0.5 text-xs text-muted">
                  {station.elevationM} moh.
                </span>
              ) : null}
            </div>
            <h2 className="text-base font-bold text-ink">{station.name}</h2>
            <p className="text-[13px] text-muted">
              ID: {station.id} · {formatMeasuredTimeLabel(station.observedAt)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Lukk værdetaljer"
            className="ui-focus-ring min-h-11 min-w-11 shrink-0 cursor-pointer rounded-button border border-outline bg-fill px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-fill-strong lg:min-h-9 lg:min-w-0 lg:px-2.5 lg:py-1"
          >
            Lukk
          </button>
        </div>

        <dl className="grid grid-cols-2 gap-2.5 rounded-control border border-line bg-fill p-3 text-sm">
          <div>
            <dt className="text-xs font-bold uppercase tracking-wider text-muted">
              Temperatur
            </dt>
            <dd className="mt-0.5 text-lg font-extrabold text-ink">
              {formatTemperature(station.temperatureC)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-wider text-muted">
              Vind / kast
            </dt>
            <dd className="mt-0.5 text-sm font-semibold text-ink">
              {formatWind(
                station.windSpeedMs,
                station.windGustMs,
                degreesToCompass(station.windDirectionDeg),
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-wider text-muted">
              Snødybde
            </dt>
            <dd className="mt-0.5 text-sm font-semibold text-ink">
              {formatSnowDepthCm(station.snowDepthCm)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-wider text-muted">
              Nedbør (1t)
            </dt>
            <dd className="mt-0.5 text-sm font-semibold text-ink">
              {formatNumber(station.precipitation1hMm, 1, "mm")}
            </dd>
          </div>
        </dl>

        {station.observedAt === null ? (
          <StatusNote tone="empty">Måletidspunkt mangler fra Frost.</StatusNote>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5">
          <button
            type="button"
            onClick={() => onRequestStationForecast(station)}
            className="ui-focus-ring min-h-11 cursor-pointer rounded-button bg-ink px-3 py-1.5 text-[13px] font-semibold text-surface transition-opacity hover:opacity-90 lg:min-h-9"
          >
            Vis Yr-varsel her
          </button>
          <p className="text-xs text-muted">Måledata fra MET Norway Frost API</p>
        </div>
      </div>
    </aside>
  );
}
