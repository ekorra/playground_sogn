"use client";

import { StatusNote } from "@/components/ui/StatusNote";
import { WeatherIcon } from "@/components/ui/WeatherIcon";
import {
  EMPTY_VALUE,
  formatDateTimeOslo,
  formatNumber,
  formatShortTemperature,
  formatTemperature,
  formatTimeOslo,
  formatWind,
  shouldShowWindGust,
} from "@/lib/format";
import {
  formatWeatherStepLabel,
  getVisibleStepPrecipitationMm,
} from "@/lib/point-card";
import { formatNorwegianWeekdayDate } from "@/lib/snow/snow-ui";
import {
  buildYrForecastUrl,
  degreesToCompass,
  describeWeatherSymbol,
} from "@/lib/weather/symbols";
import type { PointWeatherForecast, WeatherHourlyEntry } from "@/types/weather";

export interface PointWeatherProps {
  readonly lat: number;
  readonly lon: number;
  readonly forecast: PointWeatherForecast | null;
  readonly loading: boolean;
  readonly error: string | null;
  readonly selectedDay: string;
  readonly todayOslo: string;
  readonly onRetry: () => void;
}

function WeatherSkeleton() {
  return (
    <div className="min-h-[140px] space-y-2.5">
      <StatusNote tone="loading">Henter værvarsel fra MET…</StatusNote>
      <div className="h-14 rounded-control bg-fill motion-safe:animate-pulse" aria-hidden="true" />
    </div>
  );
}

function StepStrip({
  entries,
  ariaLabel,
  dayStepHours,
}: {
  readonly entries: readonly WeatherHourlyEntry[];
  readonly ariaLabel: string;
  readonly dayStepHours?: 1 | 6;
}) {
  let prevStep: 1 | 6 | null = dayStepHours ?? null;

  return (
    <div
      className="flex gap-1.5 overflow-x-auto pb-1"
      aria-label={ariaLabel}
    >
      {entries.map((entry, idx) => {
        const nextEntry = entries[idx + 1];
        const { label, stepHours } = formatWeatherStepLabel(
          entry,
          nextEntry,
          prevStep,
        );
        prevStep = stepHours;

        const compass = degreesToCompass(entry.windDirectionDeg);
        const precipMm = getVisibleStepPrecipitationMm(entry, stepHours);
        const displayLabel =
          stepHours === 6 ? label : (formatTimeOslo(entry.time) ?? label);

        return (
          <div
            key={entry.time}
            className="flex w-[3.6rem] shrink-0 flex-col items-center rounded-control border border-line bg-fill px-1 py-1.5 text-center lg:w-[3.85rem]"
          >
            <span className="text-xs leading-tight text-muted">{displayLabel}</span>
            <WeatherIcon
              symbolCode={entry.symbolCode}
              size={22}
              className="my-0.5"
            />
            <span className="text-[14px] font-bold leading-tight text-ink">
              {formatShortTemperature(entry.temperatureC)}
            </span>
            <span className="mt-0.5 text-xs leading-tight text-muted">
              {entry.windSpeedMs !== null
                ? formatNumber(entry.windSpeedMs, 0, "m/s")
                : EMPTY_VALUE}
              {compass ? ` ${compass}` : ""}
            </span>
            {shouldShowWindGust(entry.windSpeedMs, entry.windGustMs) ? (
              <span className="text-xs leading-tight text-muted">
                kast {formatNumber(entry.windGustMs, 1)}
              </span>
            ) : null}
            {precipMm !== null ? (
              <span className="text-xs font-semibold leading-tight text-ink">
                {formatNumber(precipMm, 1, "mm")}
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Værdel av samlet punktkort (Spec 14, `task-029`).
 * Beholder `role="region"` og `aria-label="Værdetaljer"` for skjermlesere og E2E.
 */
export function PointWeather({
  lat,
  lon,
  forecast,
  loading,
  error,
  selectedDay,
  todayOslo,
  onRetry,
}: PointWeatherProps) {
  const isOtherDay = selectedDay !== todayOslo;
  const selectedDayData =
    isOtherDay && forecast
      ? (forecast.days?.find((day) => day.date === selectedDay) ?? null)
      : null;
  const yrUrl = buildYrForecastUrl(
    forecast?.location.lat ?? lat,
    forecast?.location.lon ?? lon,
  );
  const updatedAtText = forecast ? formatDateTimeOslo(forecast.updatedAt) : null;

  return (
    <section
      role="region"
      aria-label="Værdetaljer"
      className="min-w-0 space-y-2.5"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="rounded-full border border-line bg-fill px-2.5 py-0.5 text-xs font-semibold text-ink">
          Varsel fra MET
        </span>
        {forecast?.stale ? (
          <span className="rounded-full border border-outline bg-fill px-2.5 py-0.5 text-xs font-semibold text-ink">
            Bufret varsel
          </span>
        ) : null}
        {updatedAtText ? (
          <span className="text-xs text-muted">Oppdatert {updatedAtText}</span>
        ) : null}
      </div>

      {loading && !forecast ? (
        <WeatherSkeleton />
      ) : error ? (
        <div className="min-h-[140px]">
          <StatusNote tone="error" onAction={onRetry} actionLabel="Prøv igjen">
            {error}
          </StatusNote>
        </div>
      ) : forecast ? (
        <div className="min-h-[140px] space-y-2.5">
          {isOtherDay && selectedDayData ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <WeatherIcon
                    symbolCode={selectedDayData.summary.symbolCode}
                    size={28}
                    decorative
                  />
                  <div>
                    <p className="text-[28px] font-extrabold leading-none text-ink lg:text-[26px]">
                      {formatShortTemperature(selectedDayData.summary.temperatureMinC)}
                      {" / "}
                      {formatShortTemperature(selectedDayData.summary.temperatureMaxC)}
                    </p>
                    <p className="mt-0.5 text-[13px] capitalize text-muted">
                      {formatNorwegianWeekdayDate(selectedDay)}
                      {selectedDayData.summary.symbolCode
                        ? ` · ${describeWeatherSymbol(selectedDayData.summary.symbolCode).label}`
                        : ""}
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
                  {selectedDayData.summary.precipitationMm !== null &&
                  selectedDayData.summary.precipitationMm > 0 ? (
                    <p>
                      Nedbør:{" "}
                      <span className="font-semibold text-ink">
                        {formatNumber(selectedDayData.summary.precipitationMm, 1, "mm")}
                      </span>
                    </p>
                  ) : null}
                </div>
              </div>

              <StepStrip
                entries={selectedDayData.entries}
                ariaLabel={`Værvarsel for ${formatNorwegianWeekdayDate(selectedDay)}`}
                dayStepHours={selectedDayData.stepHours}
              />
            </>
          ) : isOtherDay ? (
            <StatusNote tone="empty">
              {selectedDay < todayOslo
                ? "Historisk værvarsel er ikke tilgjengelig for valgt dag."
                : "Værvarsel mangler for valgt dag."}
            </StatusNote>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <WeatherIcon
                    symbolCode={forecast.current.symbolCode}
                    size={28}
                    decorative
                  />
                  <div>
                    <p className="text-[32px] font-extrabold leading-none text-ink lg:text-[28px]">
                      {formatTemperature(forecast.current.temperatureC)}
                    </p>
                    <p className="mt-0.5 text-[13px] text-muted">
                      {describeWeatherSymbol(forecast.current.symbolCode).label}
                    </p>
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
                  {forecast.current.precipitation1hMm !== null &&
                  forecast.current.precipitation1hMm > 0 ? (
                    <p>
                      Nedbør:{" "}
                      <span className="font-semibold text-ink">
                        {formatNumber(forecast.current.precipitation1hMm, 1, "mm/t")}
                      </span>
                    </p>
                  ) : forecast.current.precipitation6hMm !== null &&
                    forecast.current.precipitation6hMm > 0 ? (
                    <p>
                      Nedbør:{" "}
                      <span className="font-semibold text-ink">
                        {formatNumber(forecast.current.precipitation6hMm, 1, "mm/6t")}
                      </span>
                    </p>
                  ) : null}
                </div>
              </div>

              <StepStrip
                entries={forecast.hourly}
                ariaLabel="Timesvarsel neste timer"
                dayStepHours={1}
              />
            </>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs text-muted">
            <a
              href={yrUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ui-focus-ring font-semibold text-ink underline decoration-outline underline-offset-2 hover:text-muted"
            >
              Se detaljert varsel på Yr ↗
            </a>
            <span>{forecast.attribution}</span>
          </div>
        </div>
      ) : null}
    </section>
  );
}
