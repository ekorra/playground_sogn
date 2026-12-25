"use client";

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
}: WeatherDetailPanelProps) {
  const isVisible = Boolean(station || forecast || forecastLoading || forecastError);
  if (!isVisible) {
    return null;
  }

  return (
    <aside
      role="region"
      aria-label="Værdetaljer"
      className="pointer-events-auto max-h-[60dvh] w-[min(26rem,calc(100vw-1.5rem))] overflow-y-auto rounded-xl border border-slate-700/80 bg-slate-900/95 p-4 text-slate-100 shadow-2xl backdrop-blur"
    >
      {station ? (
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full border border-sky-500/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-200">
                  Målestasjon
                </span>
                {station.elevationM !== null && (
                  <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                    {station.elevationM} moh.
                  </span>
                )}
              </div>
              <h2 className="text-sm font-semibold text-slate-100">{station.name}</h2>
              <p className="text-[11px] text-slate-400">
                ID: <span className="font-mono">{station.id}</span>
                {station.observedAt ? ` · Målt ${formatDateTime(station.observedAt)}` : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Lukk værdetaljer"
              className="shrink-0 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-xs text-slate-300 transition hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
            >
              Lukk
            </button>
          </div>

          <dl className="grid grid-cols-2 gap-2 rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs">
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Temperatur
              </dt>
              <dd
                className={`mt-0.5 text-base font-bold ${
                  station.temperatureC !== null && station.temperatureC <= 0
                    ? "text-sky-300"
                    : "text-amber-200"
                }`}
              >
                {formatTemp(station.temperatureC)}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Vind / kast
              </dt>
              <dd className="mt-0.5 font-medium text-slate-100">
                {formatWind(
                  station.windSpeedMs,
                  station.windGustMs,
                  station.windDirectionDeg,
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Snødybde
              </dt>
              <dd className="mt-0.5 font-medium text-slate-100">
                {station.snowDepthCm !== null ? `${Math.round(station.snowDepthCm)} cm` : "–"}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Nedbør (1t)
              </dt>
              <dd className="mt-0.5 font-medium text-slate-100">
                {station.precipitation1hMm !== null
                  ? `${station.precipitation1hMm.toFixed(1)} mm`
                  : "–"}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2.5">
            <button
              type="button"
              onClick={() => onRequestStationForecast(station)}
              className="rounded-md border border-sky-500/50 bg-sky-500/20 px-3 py-1.5 text-xs font-medium text-sky-200 transition hover:bg-sky-500/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
            >
              Vis Yr-varsel her
            </button>
            <p className="text-[10px] text-slate-500">
              Måledata fra MET Norway Frost API
            </p>
          </div>
        </div>
      ) : forecastLoading ? (
        <div className="flex items-center justify-between gap-3 py-2">
          <p className="text-xs text-slate-300">Henter høydekorrigert værvarsel fra MET…</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Lukk værdetaljer"
            className="shrink-0 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-xs text-slate-300 transition hover:bg-slate-700"
          >
            Lukk
          </button>
        </div>
      ) : forecastError ? (
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs text-amber-200">{forecastError}</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Lukk værdetaljer"
            className="shrink-0 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-xs text-slate-300 transition hover:bg-slate-700"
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
                      {forecast.location.elevationM !== null && (
                        <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2 py-0.5 font-mono text-[10px] text-slate-200">
                          {forecast.location.elevationM} moh.
                          {sourceText ? ` (${sourceText})` : ""}
                        </span>
                      )}
                      {forecast.stale && (
                        <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                          Bufret varsel
                        </span>
                      )}
                    </div>
                    <h2 className="text-sm font-semibold text-slate-100">{title}</h2>
                    <p className="font-mono text-[11px] text-slate-400">
                      {forecast.location.lat.toFixed(3)}°N, {forecast.location.lon.toFixed(3)}°E
                      {forecast.updatedAt
                        ? ` · Oppdatert ${formatDateTime(forecast.updatedAt)}`
                        : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Lukk værdetaljer"
                    className="shrink-0 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-xs text-slate-300 transition hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
                  >
                    Lukk
                  </button>
                </div>

                {/* Nåværende vær */}
                <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl" aria-hidden="true">
                      {currentMeta.icon}
                    </span>
                    <div>
                      <p
                        className={`text-lg font-bold leading-tight ${
                          forecast.current.temperatureC !== null &&
                          forecast.current.temperatureC <= 0
                            ? "text-sky-300"
                            : "text-amber-200"
                        }`}
                      >
                        {formatTemp(forecast.current.temperatureC)}
                      </p>
                      <p className="text-xs text-slate-300">{currentMeta.label}</p>
                    </div>
                  </div>
                  <div className="space-y-0.5 text-right text-xs text-slate-300">
                    <p>
                      Vind:{" "}
                      <span className="font-medium text-slate-100">
                        {formatWind(
                          forecast.current.windSpeedMs,
                          forecast.current.windGustMs,
                          forecast.current.windDirectionDeg,
                        )}
                      </span>
                    </p>
                    <p>
                      Nedbør:{" "}
                      <span className="font-medium text-slate-100">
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
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Neste {forecast.hourly.length} timer
                  </h3>
                  <div
                    className="flex gap-1.5 overflow-x-auto pb-1"
                    aria-label="Timesvarsel neste 24 timer"
                  >
                    {forecast.hourly.map((hour) => {
                      const meta = describeWeatherSymbol(hour.symbolCode);
                      const compass = degreesToCompass(hour.windDirectionDeg);
                      return (
                        <div
                          key={hour.time}
                          className="flex w-16 shrink-0 flex-col items-center rounded-lg border border-slate-800 bg-slate-950/60 px-1.5 py-2 text-center"
                        >
                          <span className="font-mono text-[10px] text-slate-400">
                            {formatHour(hour.time)}
                          </span>
                          <span
                            className="my-0.5 text-base"
                            role="img"
                            aria-label={meta.label}
                          >
                            {meta.icon}
                          </span>
                          <span
                            className={`text-xs font-semibold ${
                              hour.temperatureC !== null && hour.temperatureC <= 0
                                ? "text-sky-300"
                                : "text-amber-200"
                            }`}
                          >
                            {hour.temperatureC !== null
                              ? `${Math.round(hour.temperatureC)}°`
                              : "–"}
                          </span>
                          <span className="mt-0.5 text-[10px] text-slate-300">
                            {hour.windSpeedMs !== null
                              ? `${Math.round(hour.windSpeedMs)} m/s`
                              : "–"}
                            {compass ? ` ${compass}` : ""}
                          </span>
                          {hour.windGustMs !== null &&
                            hour.windSpeedMs !== null &&
                            hour.windGustMs - hour.windSpeedMs >= 3 && (
                              <span className="text-[10px] leading-tight text-slate-400">
                                (kast {hour.windGustMs.toFixed(1)})
                              </span>
                            )}
                          <span className="text-[10px] text-sky-400">
                            {hour.precipitation1hMm !== null && hour.precipitation1hMm > 0
                              ? `${hour.precipitation1hMm.toFixed(1)} mm`
                              : ""}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2.5 text-[11px] text-slate-400">
                  <a
                    href={yrUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-sky-300 underline decoration-sky-500/60 hover:text-sky-200"
                  >
                    Se detaljert varsel på Yr ↗
                  </a>
                  <p className="text-[10px] text-slate-500">{forecast.attribution}</p>
                </div>
              </>
            );
          })()}
        </div>
      ) : null}
    </aside>
  );
}
