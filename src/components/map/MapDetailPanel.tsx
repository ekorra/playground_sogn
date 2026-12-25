"use client";

import { RegobsDetailPanel } from "@/components/avalanche/RegobsDetailPanel";
import { PointCard } from "@/components/point/PointCard";
import { VegvesenWeatherDetailPanel } from "@/components/vegvesen/VegvesenWeatherDetailPanel";
import { StationDetail } from "@/components/weather/StationDetail";
import type { UseAvalancheForecastResult } from "@/hooks/useAvalancheForecast";
import { joinClasses } from "@/lib/ui/primitives";
import type { RegobsObservationFeature } from "@/types/avalanche";
import type { PointSelection } from "@/types/selection";
import type { SnowPointResponse } from "@/types/snow";
import type { VegvesenWeatherFeature } from "@/types/vegvesen";
import type {
  PointWeatherForecast,
  WeatherStationObservation,
} from "@/types/weather";

interface MapDetailPanelProps {
  readonly positioning?: "fixed" | "absolute" | "embedded";
  readonly selectedObservation: RegobsObservationFeature | null;
  readonly onCloseObservation: () => void;
  readonly selectedStation: WeatherStationObservation | null;
  readonly onRequestStationForecast: (station: WeatherStationObservation) => void;
  readonly onCloseStation: () => void;
  readonly selectedWeatherStation: VegvesenWeatherFeature | null;
  readonly roadWeatherLoading: boolean;
  readonly onRefreshRoadWeather: () => void;
  readonly onCloseRoadWeather: () => void;
  readonly pointSelection: PointSelection | null;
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
  readonly onClosePoint: () => void;
  readonly registerPointCardElement?: (el: HTMLElement | null) => void;
}

/**
 * Nedre detaljvisning på kartflaten (eller inni bunnark på mobil):
 * viser kun én detaljvisning om gangen — Regobs, Frost-stasjon, vegværstasjon
 * eller det samlede punktkortet (`PointCard`).
 */
export function MapDetailPanel({
  positioning = "fixed",
  selectedObservation,
  onCloseObservation,
  selectedStation,
  onRequestStationForecast,
  onCloseStation,
  selectedWeatherStation,
  roadWeatherLoading,
  onRefreshRoadWeather,
  onCloseRoadWeather,
  pointSelection,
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
  onClosePoint,
  registerPointCardElement,
}: MapDetailPanelProps) {
  const embedded = positioning === "embedded";
  const compactWrapperClass = embedded
    ? "w-full min-w-0"
    : joinClasses(
        "pointer-events-none left-1/2 z-20 max-w-[calc(100%-2rem)] -translate-x-1/2",
        positioning === "absolute" ? "absolute bottom-10" : "fixed bottom-8 sm:bottom-10",
      );
  const pointWrapperClass = embedded
    ? "w-full min-w-0"
    : joinClasses(
        "pointer-events-none inset-x-4 z-20",
        positioning === "absolute" ? "absolute bottom-10" : "fixed bottom-8 sm:bottom-10",
      );

  if (selectedObservation) {
    return (
      <div className={compactWrapperClass}>
        <RegobsDetailPanel
          feature={selectedObservation}
          onClose={onCloseObservation}
          embedded={embedded}
        />
      </div>
    );
  }
  if (selectedStation) {
    return (
      <div className={compactWrapperClass}>
        <StationDetail
          station={selectedStation}
          onRequestStationForecast={onRequestStationForecast}
          onClose={onCloseStation}
          embedded={embedded}
        />
      </div>
    );
  }
  if (selectedWeatherStation) {
    return (
      <div className={compactWrapperClass}>
        <VegvesenWeatherDetailPanel
          station={selectedWeatherStation}
          refreshing={roadWeatherLoading}
          onRefresh={onRefreshRoadWeather}
          onClose={onCloseRoadWeather}
          embedded={embedded}
        />
      </div>
    );
  }
  if (pointSelection) {
    return (
      <div className={pointWrapperClass}>
        <PointCard
          point={pointSelection}
          weatherForecast={weatherForecast}
          weatherLoading={weatherLoading}
          weatherError={weatherError}
          onRetryWeather={onRetryWeather}
          snowData={snowData}
          snowLoading={snowLoading}
          snowError={snowError}
          snowRetryable={snowRetryable}
          onRetrySnow={onRetrySnow}
          avalancheForecast={avalancheForecast}
          selectedDay={selectedDay}
          todayOslo={todayOslo}
          onSelectDay={onSelectDay}
          onOpenAvalancheTheme={onOpenAvalancheTheme}
          onClose={onClosePoint}
          registerCardElement={embedded ? undefined : registerPointCardElement}
          embedded={embedded}
        />
      </div>
    );
  }
  return null;
}
