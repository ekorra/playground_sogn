"use client";

import { StatusNote } from "@/components/ui/StatusNote";
import { WeatherIcon } from "@/components/ui/WeatherIcon";
import {
  EMPTY_VALUE,
  formatDateTimeOslo,
  formatMeasuredTimeLabel,
  formatNumber,
  formatPrecipitation,
  formatShortTemperature,
  formatSnowDepthCm,
  formatTemperature,
  formatTimeOslo,
  formatWind,
  shouldShowWindGust,
} from "@/lib/format";
import { formatNorwegianWeekdayDate } from "@/lib/snow/snow-ui";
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
  readonly selectedDay?: string;
  readonly todayOslo?: string;
  readonly embedded?: boolean;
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
  selectedDay,
  todayOslo,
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
            const updatedAtText = formatDateTimeOslo(forecast.updatedAt);
            const title =
              forecast.location.label ??
              `${forecast.location.lat.toFixed(3)}°N, ${forecast.location.lon.toFixed(3)}°E`;
            const yrUrl = buildYrForecastUrl(
              forecast.location.lat,
              forecast.location.lon,
            );

            const isOtherDay = Boolean(
              selectedDay && todayOslo && selectedDay !== todayOslo,
            );
            const selectedDayData = isOtherDay
              ? forecast.days?.find((day) => day.date === selectedDay) ?? null
              : null;
            const selectedDaySymbol = selectedDayData
              ? describeWeatherSymbol(selectedDayData.summary.symbolCode)
              : null;
            const selectedDayLabel = selectedDay
              ? formatNorwegianWeekdayDate(selectedDay)
              : null;

            return (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full border border-line bg-fill px-2.5 py-0.5 text-xs font-semibold text-ink">
                        Varsel fra MET
                      </span>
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
                      {updatedAtText ? ` · Oppdatert ${updatedAtText}` : ""}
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

                {isOtherDay && selectedDayData ? (
                  <>
                    <div className="flex items-center justify-between gap-3 rounded-control border border-line bg-fill p-3">
                      <div className="flex items-center gap-2.5">
                        <WeatherIcon
                          symbolCode={selectedDayData.summary.symbolCode}
                          size={30}
                          decorative
                        />
                        <div>
                          <p className="text-xl font-extrabold leading-tight text-ink">
                            {formatShortTemperature(selectedDayData.summary.temperatureMinC)}
                            {" / "}
                            {formatShortTemperature(selectedDayData.summary.temperatureMaxC)}
                          </p>
                          <p className="text-[13px] text-muted capitalize">
                            {selectedDayLabel}
                            {selectedDaySymbol ? ` · ${selectedDaySymbol.label}` : ""}
                          </p>
                        </div>
                      </div>
                      <div className="space-y-0.5 text-right text-[13px] text-muted">
                        <p>
                          Maks vind:{" "}
                          <span className="font-semibold text-ink">
                            {formatWind(
                              selectedDayData.summary.windMaxMs,
                              selectedDayData.summary.gustMaxMs,
                              degreesToCompass(selectedDayData.summary.windMaxDirectionDeg),
                            )}
                          </span>
                        </p>
                        <p>
                          Nedbør:{" "}
                          <span className="font-semibold text-ink">
                            {formatNumber(selectedDayData.summary.precipitationMm, 1, "mm")}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                        Hele døgnet · {selectedDayLabel}
                      </h3>
                      <div
                        className="flex gap-1.5 overflow-x-auto pb-1"
                        aria-label={`Værvarsel for ${selectedDayLabel}`}
                      >
                        {selectedDayData.entries.map((hour) => {
                          const compass = degreesToCompass(hour.windDirectionDeg);
                          const hourLabel = formatTimeOslo(hour.time) ?? hour.time;
                          const precipVal =
                            hour.precipitation1hMm !== null
                              ? hour.precipitation1hMm
                              : hour.precipitation6hMm;
                          return (
                            <div
                              key={hour.time}
                              className="flex w-[4.5rem] shrink-0 flex-col items-center rounded-control border border-line bg-fill px-1.5 py-2 text-center"
                            >
                              <span className="text-xs text-muted">{hourLabel}</span>
                              <WeatherIcon
                                symbolCode={hour.symbolCode}
                                size={22}
                                className="my-0.5"
                              />
                              <span className="text-sm font-bold text-ink">
                                {formatShortTemperature(hour.temperatureC)}
                              </span>
                              <span className="mt-0.5 text-xs text-muted">
                                {hour.windSpeedMs !== null
                                  ? formatNumber(hour.windSpeedMs, 0, "m/s")
                                  : EMPTY_VALUE}
                                {compass ? ` ${compass}` : ""}
                              </span>
                              {shouldShowWindGust(hour.windSpeedMs, hour.windGustMs) ? (
                                <span className="text-xs leading-tight text-muted">
                                  (kast {formatNumber(hour.windGustMs, 1)})
                                </span>
                              ) : null}
                              <span className="text-xs font-semibold text-ink">
                                {precipVal !== null && precipVal > 0
                                  ? formatNumber(precipVal, 1, "mm")
                                  : ""}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                ) : isOtherDay ? (
                  <StatusNote tone="empty">
                    {selectedDay && todayOslo && selectedDay < todayOslo
                      ? "Historisk værvarsel er ikke tilgjengelig for valgt dag."
                      : "Værvarsel mangler for valgt dag."}
                  </StatusNote>
                ) : (
                  <>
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
                            {formatTemperature(forecast.current.temperatureC)}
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
                              degreesToCompass(forecast.current.windDirectionDeg),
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
                          const hourLabel = formatTimeOslo(hour.time) ?? hour.time;
                          return (
                            <div
                              key={hour.time}
                              className="flex w-[4.5rem] shrink-0 flex-col items-center rounded-control border border-line bg-fill px-1.5 py-2 text-center"
                            >
                              <span className="text-xs text-muted">{hourLabel}</span>
                              <WeatherIcon
                                symbolCode={hour.symbolCode}
                                size={22}
                                className="my-0.5"
                              />
                              <span className="text-sm font-bold text-ink">
                                {formatShortTemperature(hour.temperatureC)}
                              </span>
                              <span className="mt-0.5 text-xs text-muted">
                                {hour.windSpeedMs !== null
                                  ? formatNumber(hour.windSpeedMs, 0, "m/s")
                                  : EMPTY_VALUE}
                                {compass ? ` ${compass}` : ""}
                              </span>
                              {shouldShowWindGust(hour.windSpeedMs, hour.windGustMs) ? (
                                <span className="text-xs leading-tight text-muted">
                                  (kast {formatNumber(hour.windGustMs, 1)})
                                </span>
                              ) : null}
                              <span className="text-xs font-semibold text-ink">
                                {hour.precipitation1hMm !== null &&
                                hour.precipitation1hMm > 0
                                  ? formatNumber(hour.precipitation1hMm, 1, "mm")
                                  : ""}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}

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
