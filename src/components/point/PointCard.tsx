"use client";

import { useEffect } from "react";
import { AVALANCHE_DISCLAIMER, DANGER_LEVEL_META } from "@/config/avalanche";
import { PointAvalanche } from "@/components/point/PointAvalanche";
import { PointSnow } from "@/components/point/PointSnow";
import { PointWeather } from "@/components/point/PointWeather";
import { Icon } from "@/components/ui/Icon";
import type { UseAvalancheForecastResult } from "@/hooks/useAvalancheForecast";
import { formatTemperature } from "@/lib/format";
import {
  formatPointCoordinates,
  formatPointElevation,
} from "@/lib/point-card";
import { formatSnowCm } from "@/lib/snow/snow-ui";
import { joinClasses } from "@/lib/ui/primitives";
import type { PointSelection } from "@/types/selection";
import type { SnowPointResponse } from "@/types/snow";
import type { PointWeatherForecast } from "@/types/weather";

export interface PointCardProps {
  readonly point: PointSelection;
  readonly weatherForecast: PointWeatherForecast | null;
  readonly weatherLoading: boolean;
  readonly weatherError: string | null;
  readonly onRetryWeather: () => void;
  readonly snowData: SnowPointResponse | null;
  readonly snowLoading: boolean;
  readonly snowError: string | null;
  readonly snowRetryable: boolean;
  readonly onRetrySnow: () => void;
  readonly avalancheForecast: UseAvalancheForecastResult;
  readonly selectedDay: string;
  readonly todayOslo: string;
  readonly onSelectDay: (day: string) => void;
  readonly onOpenAvalancheTheme: () => void;
  readonly onClose: () => void;
  readonly registerCardElement?: (el: HTMLElement | null) => void;
  readonly embedded?: boolean;
}

/**
 * Samlet punktkort (Spec 14, `task-029`):
 * viser vær, snødybde og skredvarsel for ett sted uansett tema og aktive kartlag.
 * - Web: 3 kolonner (vær 3 : snø 2 : skred 2), maks 45 % høyde, lukkes med `Escape`.
 * - Mobil (`embedded`): inni bunnarket, rekkefølge vær → skred → snø.
 */
export function PointCard({
  point,
  weatherForecast,
  weatherLoading,
  weatherError,
  onRetryWeather,
  snowData,
  snowLoading,
  snowError,
  snowRetryable,
  onRetrySnow,
  avalancheForecast,
  selectedDay,
  todayOslo,
  onSelectDay,
  onOpenAvalancheTheme,
  onClose,
  registerCardElement,
  embedded = false,
}: PointCardProps) {
  useEffect(() => {
    if (embedded) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const activeDialog = document.querySelector('[role="dialog"][aria-modal="true"]');
      if (activeDialog) return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [embedded, onClose]);

  const title =
    point.label?.trim() ||
    weatherForecast?.location.label?.trim() ||
    "Valgt punkt";

  const elevationM =
    weatherForecast?.location.elevationM ?? point.altitudeM ?? null;
  const elevationSource =
    weatherForecast?.location.elevationSource ??
    (point.altitudeM !== null ? "provided" : null);

  const elevationText = formatPointElevation(elevationM, elevationSource);
  const coordText = formatPointCoordinates(point.lat, point.lng);
  const metaText = elevationText ? `${elevationText}, ${coordText}` : coordText;

  const activeSnowDay =
    snowData?.daily.find((day) => day.date === selectedDay) ?? null;
  const activeDangerDay = avalancheForecast.activeDay;

  const liveAnnouncement =
    !weatherLoading && !snowLoading
      ? [
          `${title} lastet`,
          elevationText,
          weatherForecast
            ? formatTemperature(weatherForecast.current.temperatureC)
            : null,
          activeSnowDay
            ? `snødybde ${formatSnowCm(activeSnowDay.snowDepthCm)}`
            : null,
          activeDangerDay
            ? `faregrad ${activeDangerDay.dangerLevel} ${DANGER_LEVEL_META[activeDangerDay.dangerLevel].label}`
            : null,
        ]
          .filter(Boolean)
          .join(", ")
      : "";

  return (
    <aside
      ref={registerCardElement}
      role="region"
      aria-label="Valgt punkt"
      data-testid="point-card"
      className={
        embedded
          ? "w-full min-w-0 text-ink"
          : "pointer-events-auto max-h-[45dvh] w-full overflow-y-auto rounded-card border border-line bg-surface p-4 text-ink shadow-map-card"
      }
    >
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      <div className="space-y-3">
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <h2 className="text-[20px] font-extrabold leading-tight text-ink">
                {title}
              </h2>
              <p className="text-[13px] text-muted">{metaText}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {/* Reservert plass for fremtidig lagre-knapp (task-011), skjult inntil videre */}
            <div data-slot="point-save-slot" aria-hidden="true" className="hidden" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Lukk valgt punkt"
              className="ui-focus-ring inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-button border border-outline bg-fill text-ink transition-colors hover:bg-fill-strong lg:min-h-9 lg:min-w-9"
            >
              <Icon name="close" size={18} />
            </button>
          </div>
        </header>

        <div
          className={joinClasses(
            "grid grid-cols-1 gap-4",
            !embedded &&
              "min-[1200px]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)_minmax(0,2fr)] min-[1200px]:gap-5",
          )}
        >
          {/* Vær: alltid først */}
          <div className="order-1 min-w-0">
            <PointWeather
              lat={point.lat}
              lon={point.lng}
              forecast={weatherForecast}
              loading={weatherLoading}
              error={weatherError}
              selectedDay={selectedDay}
              todayOslo={todayOslo}
              onRetry={onRetryWeather}
            />
          </div>

          {/* Snø: kolonne 2 på web, del 3 på mobil */}
          <div
            className={joinClasses(
              "order-3 min-w-0 border-t border-line pt-3",
              !embedded &&
                "min-[1200px]:order-2 min-[1200px]:border-l min-[1200px]:border-t-0 min-[1200px]:pl-5 min-[1200px]:pt-0",
            )}
          >
            <PointSnow
              data={snowData}
              loading={snowLoading}
              error={snowError}
              retryable={snowRetryable}
              selectedDay={selectedDay}
              pointElevationM={elevationM}
              onSelectDay={onSelectDay}
              onRetry={onRetrySnow}
            />
          </div>

          {/* Skred: kolonne 3 på web, del 2 på mobil */}
          <div
            className={joinClasses(
              "order-2 min-w-0 border-t border-line pt-3",
              !embedded &&
                "min-[1200px]:order-3 min-[1200px]:border-l min-[1200px]:border-t-0 min-[1200px]:pl-5 min-[1200px]:pt-0",
            )}
          >
            <PointAvalanche
              forecast={avalancheForecast}
              elevationM={elevationM}
              elevationSource={elevationSource}
              onOpenAvalancheTheme={onOpenAvalancheTheme}
            />
          </div>
        </div>

        <p className="border-t border-line pt-2 text-xs leading-snug text-muted">
          {AVALANCHE_DISCLAIMER}
        </p>
      </div>
    </aside>
  );
}
