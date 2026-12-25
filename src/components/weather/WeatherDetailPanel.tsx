"use client";

import { StatusNote } from "@/components/ui/StatusNote";
import { WeatherIcon } from "@/components/ui/WeatherIcon";
import {
  buildYrForecastUrl,
  degreesToCompass,
  describeWeatherSymbol,
} from "@/lib/weather/symbols";
import type {
  ElevationSource,
  PointWeatherForecast,
  WeatherStationObservation,
} from "@/types/weather";

interface WeatherDetailPanelProps {
  readonly forecast: PointWeatherForecast | null;
  readonly forecastLoading: boolean;
  readonly forecastError: string | null;
  readonly station: WeatherStationObservation | null;
  readonly onRequestStationForecast: (station: WeatherStationObservation) => void;
  readonly onClose: () => void;
  readonly embedded?: boolean;
}

function formatHour(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("nb-NO", {
    timeZone: "Europe/Oslo",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("nb-NO", {
    timeZone: "Europe/Oslo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatTemp(value: number | null): string {
  if (value === null) return "–";
  const rounded = Math.round(value * 10) / 10;
  return `${rounded.toFixed(1)} °C`;
}

function formatWind(
  speed: number | null,
  gust: number | null,
  directionDeg: number | null,
): string {
  if (speed === null) return "–";
  const compass = degreesToCompass(directionDeg);
  const gustPart = gust !== null ? ` (kast ${gust.toFixed(1)})` : "";
  const dirPart = compass ? ` ${compass}` : "";
  return `${speed.toFixed(1)} m/s${gustPart}${dirPart}`;
}

function formatPrecipitation(mm1h: number | null, mm6h?: number | null): string {
  if (mm1h !== null) {
    return `${mm1h.toFixed(1)} mm/t`;
  }
  if (mm6h !== null && mm6h !== undefined) {
    return `${mm6h.toFixed(1)} mm/6t`;
  }
  return "0.0 mm";
}

function elevationSourceLabel(source: ElevationSource): string | null {
  switch (source) {
    case "kartverket":
      return "Kartverket";
    case "provided":
      return "oppgitt";
    case "met-model":
      return "MET-modell";
    default:
      return null;
  }
}

export function WeatherDetailPanel({
  forecast,
  forecastLoading,
  forecastError,
  station,
  onRequestStationForecast,
  onClose,
  embedded = false,
}: WeatherDetailPanelProps) {
  const isVisible = Boolean(station || forecast || forecastLoading || forecastError);
  if (!isVisible) {
    return null;
  }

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
      {station ? (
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
                ID: {station.id}
                {station.observedAt ? ` · Målt ${formatDateTime(station.observedAt)}` : ""}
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
                {formatTemp(station.temperatureC)}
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
                  station.windDirectionDeg,
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-muted">
                Snødybde
              </dt>
              <dd className="mt-0.5 text-sm font-semibold text-ink">
                {station.snowDepthCm !== null ? `${Math.round(station.snowDepthCm)} cm` : "–"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-muted">
                Nedbør (1t)
              </dt>
              <dd className="mt-0.5 text-sm font-semibold text-ink">
                {station.precipitation1hMm !== null
                  ? `${station.precipitation1hMm.toFixed(1)} mm`
                  : "–"}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5">
            <button
              type="button"
              onClick={() => onRequestStationForecast(station)}
              className="ui-focus-ring min-h-9 cursor-pointer rounded-button bg-ink px-3 py-1.5 text-[13px] font-semibold text-surface transition-opacity hover:opacity-90"
            >
              Vis Yr-varsel her
            </button>
            <p className="text-xs text-muted">Måledata fra MET Norway Frost API</p>
          </div>
        </div>
      ) : forecastLoading ? (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <StatusNote tone="loading">
              Henter høydekorrigert værvarsel fra MET…
            </StatusNote>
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
      ) : forecastError ? (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <StatusNote tone="error">{forecastError}</StatusNote>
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
      ) : forecast ? (
        <div className="space-y-3">
          {(() => {
            const currentMeta = describeWeatherSymbol(forecast.current.symbolCode);
            const sourceText = elevationSourceLabel(forecast.location.elevationSource);
            const title =
              forecast.location.label ??
              `${forecast.location.lat.toFixed(3)}°N, ${forecast.location.lon.toFixed(3)}°E`;
            const yrUrl = buildYrForecastUrl(
              forecast.location.lat,
              forecast.location.lon,
            );

            return (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {forecast.location.elevationM !== null ? (
                        <span className="rounded-full border border-line bg-fill px-2.5 py-0.5 text-xs font-medium text-ink">
                          {forecast.location.elevationM} moh.
                          {sourceText ? ` (${sourceText})` : ""}
                        </span>
                      ) : null}
                      {forecast.stale ? (
                        <span className="rounded-full border border-outline bg-fill px-2.5 py-0.5 text-xs font-semibold text-ink">
                          Bufret varsel
                        </span>
                      ) : null}
                    </div>
                    <h2 className="text-base font-bold text-ink">{title}</h2>
                    <p className="text-[13px] text-muted">
                      {forecast.location.lat.toFixed(3)}°N,{" "}
                      {forecast.location.lon.toFixed(3)}°E
                      {forecast.updatedAt
                        ? ` · Oppdatert ${formatDateTime(forecast.updatedAt)}`
                        : ""}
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

                {/* Nåværende vær */}
                <div className="flex items-center justify-between gap-3 rounded-control border border-line bg-fill p-3">
                  <div className="flex items-center gap-2.5">
                    <WeatherIcon
                      symbolCode={forecast.current.symbolCode}
                      size={30}
                      decorative
                    />
                    <div>
                      <p className="text-xl font-extrabold leading-tight text-ink">
                        {formatTemp(forecast.current.temperatureC)}
                      </p>
                      <p className="text-[13px] text-muted">{currentMeta.label}</p>
                    </div>
                  </div>
                  <div className="space-y-0.5 text-right text-[13px] text-muted">
                    <p>
                      Vind:{" "}
                      <span className="font-semibold text-ink">
                        {formatWind(
                          forecast.current.windSpeedMs,
                          forecast.current.windGustMs,
                          forecast.current.windDirectionDeg,
                        )}
                      </span>
                    </p>
                    <p>
                      Nedbør:{" "}
                      <span className="font-semibold text-ink">
                        {formatPrecipitation(
                          forecast.current.precipitation1hMm,
                          forecast.current.precipitation6hMm,
                        )}
                      </span>
                    </p>
                  </div>
                </div>

                {/* 24-timers oversikt */}
                <div className="space-y-1.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                    Neste {forecast.hourly.length} timer
                  </h3>
                  <div
                    className="flex gap-1.5 overflow-x-auto pb-1"
                    aria-label="Timesvarsel neste 24 timer"
                  >
                    {forecast.hourly.map((hour) => {
                      const compass = degreesToCompass(hour.windDirectionDeg);
                      return (
                        <div
                          key={hour.time}
                          className="flex w-[4.5rem] shrink-0 flex-col items-center rounded-control border border-line bg-fill px-1.5 py-2 text-center"
                        >
                          <span className="text-xs text-muted">
                            {formatHour(hour.time)}
                          </span>
                          <WeatherIcon
                            symbolCode={hour.symbolCode}
                            size={22}
                            className="my-0.5"
                          />
                          <span className="text-sm font-bold text-ink">
                            {hour.temperatureC !== null
                              ? `${Math.round(hour.temperatureC)}°`
                              : "–"}
                          </span>
                          <span className="mt-0.5 text-xs text-muted">
                            {hour.windSpeedMs !== null
                              ? `${Math.round(hour.windSpeedMs)} m/s`
                              : "–"}
                            {compass ? ` ${compass}` : ""}
                          </span>
                          {hour.windGustMs !== null &&
                          hour.windSpeedMs !== null &&
                          hour.windGustMs - hour.windSpeedMs >= 3 ? (
                            <span className="text-xs leading-tight text-muted">
                              (kast {hour.windGustMs.toFixed(1)})
                            </span>
                          ) : null}
                          <span className="text-xs font-semibold text-ink">
                            {hour.precipitation1hMm !== null &&
                            hour.precipitation1hMm > 0
                              ? `${hour.precipitation1hMm.toFixed(1)} mm`
                              : ""}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5 text-xs text-muted">
                  <a
                    href={yrUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ui-focus-ring font-semibold text-ink underline decoration-outline underline-offset-2 hover:text-muted"
                  >
                    Se detaljert varsel på Yr ↗
                  </a>
                  <p className="text-xs text-muted">{forecast.attribution}</p>
                </div>
              </>
            );
          })()}
        </div>
      ) : null}
    </aside>
  );
}
