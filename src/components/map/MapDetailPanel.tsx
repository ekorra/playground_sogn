"use client";

import { RegobsDetailPanel } from "@/components/avalanche/RegobsDetailPanel";
import { SnowPointDetailPanel } from "@/components/snow/SnowPointDetailPanel";
import { VegvesenWeatherDetailPanel } from "@/components/vegvesen/VegvesenWeatherDetailPanel";
import { WeatherDetailPanel } from "@/components/weather/WeatherDetailPanel";
import { joinClasses } from "@/lib/ui/primitives";
import type { RegobsObservationFeature } from "@/types/avalanche";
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
  readonly weatherForecast: PointWeatherForecast | null;
  readonly forecastLoading: boolean;
  readonly forecastError: string | null;
  readonly onRequestStationForecast: (station: WeatherStationObservation) => void;
  readonly onCloseWeather: () => void;
  readonly selectedDay?: string;
  readonly todayOslo?: string;
  readonly selectedWeatherStation: VegvesenWeatherFeature | null;
  readonly roadWeatherLoading: boolean;
  readonly onRefreshRoadWeather: () => void;
  readonly onCloseRoadWeather: () => void;
  readonly snowEnabled: boolean;
  readonly selectedSnowCoords: { readonly lat: number; readonly lng: number } | null;
  readonly snowSelectedDate: string;
  readonly snowPointData: SnowPointResponse | null;
  readonly snowPointLoading: boolean;
  readonly snowPointError: string | null;
  readonly snowPointRetryable: boolean;
  readonly onSelectSnowDate: (date: string) => void;
  readonly onRetrySnowPoint: () => void;
  readonly onCloseSnowPoint: () => void;
}

/**
 * Nedre midt i kartflaten (eller inni bunnark på mobil): viser kun ett
 * detaljpanel om gangen (Regobs, MET/Frost, vegværstasjon eller snøpunkt).
 */
export function MapDetailPanel({
  positioning = "fixed",
  selectedObservation,
  onCloseObservation,
  selectedStation,
  weatherForecast,
  forecastLoading,
  forecastError,
  onRequestStationForecast,
  onCloseWeather,
  selectedDay,
  todayOslo,
  selectedWeatherStation,
  roadWeatherLoading,
  onRefreshRoadWeather,
  onCloseRoadWeather,
  snowEnabled,
  selectedSnowCoords,
  snowSelectedDate,
  snowPointData,
  snowPointLoading,
  snowPointError,
  snowPointRetryable,
  onSelectSnowDate,
  onRetrySnowPoint,
  onCloseSnowPoint,
}: MapDetailPanelProps) {
  const hasWeatherPanel = Boolean(
    selectedStation || weatherForecast || forecastLoading || forecastError,
  );
  const embedded = positioning === "embedded";
  const wrapperClass = embedded
    ? "w-full min-w-0"
    : joinClasses(
        "pointer-events-none left-1/2 z-20 max-w-[calc(100%-2rem)] -translate-x-1/2",
        positioning === "absolute" ? "absolute bottom-10" : "fixed bottom-8 sm:bottom-10",
      );

  if (selectedObservation) {
    return (
      <div className={wrapperClass}>
        <RegobsDetailPanel
          feature={selectedObservation}
          onClose={onCloseObservation}
          embedded={embedded}
        />
      </div>
    );
  }
  if (hasWeatherPanel) {
    return (
      <div className={wrapperClass}>
        <WeatherDetailPanel
          forecast={weatherForecast}
          forecastLoading={forecastLoading}
          forecastError={forecastError}
          station={selectedStation}
          onRequestStationForecast={onRequestStationForecast}
          onClose={onCloseWeather}
          selectedDay={selectedDay}
          todayOslo={todayOslo}
          embedded={embedded}
        />
      </div>
    );
  }
  if (selectedWeatherStation) {
    return (
      <div className={wrapperClass}>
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
  if (snowEnabled && selectedSnowCoords) {
    return (
      <div className={wrapperClass}>
        <SnowPointDetailPanel
          coords={selectedSnowCoords}
          selectedDate={snowSelectedDate}
          data={snowPointData}
          loading={snowPointLoading}
          error={snowPointError}
          retryable={snowPointRetryable}
          onSelectDate={onSelectSnowDate}
          onRetry={onRetrySnowPoint}
          onClose={onCloseSnowPoint}
          embedded={embedded}
        />
      </div>
    );
  }
  return null;
}
