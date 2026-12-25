"use client";

import { RegobsDetailPanel } from "@/components/avalanche/RegobsDetailPanel";
import { SnowPointDetailPanel } from "@/components/snow/SnowPointDetailPanel";
import { VegvesenWeatherDetailPanel } from "@/components/vegvesen/VegvesenWeatherDetailPanel";
import { WeatherDetailPanel } from "@/components/weather/WeatherDetailPanel";
import type { RegobsObservationFeature } from "@/types/avalanche";
import type { SnowMapMode, SnowPointResponse } from "@/types/snow";
import type { VegvesenWeatherFeature } from "@/types/vegvesen";
import type {
  PointWeatherForecast,
  WeatherStationObservation,
} from "@/types/weather";

interface MapDetailPanelProps {
  readonly selectedObservation: RegobsObservationFeature | null;
  readonly onCloseObservation: () => void;
  readonly selectedStation: WeatherStationObservation | null;
  readonly weatherForecast: PointWeatherForecast | null;
  readonly forecastLoading: boolean;
  readonly forecastError: string | null;
  readonly onRequestStationForecast: (station: WeatherStationObservation) => void;
  readonly onCloseWeather: () => void;
  readonly selectedWeatherStation: VegvesenWeatherFeature | null;
  readonly roadWeatherLoading: boolean;
  readonly onRefreshRoadWeather: () => void;
  readonly onCloseRoadWeather: () => void;
  readonly snowEnabled: boolean;
  readonly selectedSnowCoords: { readonly lat: number; readonly lng: number } | null;
  readonly snowMode: SnowMapMode;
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
 * Nedre midt: viser kun ett detaljpanel om gangen (Regobs, MET/Frost,
 * vegværstasjon eller snøpunkt).
 */
export function MapDetailPanel({
  selectedObservation,
  onCloseObservation,
  selectedStation,
  weatherForecast,
  forecastLoading,
  forecastError,
  onRequestStationForecast,
  onCloseWeather,
  selectedWeatherStation,
  roadWeatherLoading,
  onRefreshRoadWeather,
  onCloseRoadWeather,
  snowEnabled,
  selectedSnowCoords,
  snowMode,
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

  if (selectedObservation) {
    return (
      <div className="pointer-events-none fixed bottom-3 left-1/2 z-20 -translate-x-1/2 sm:bottom-4">
        <RegobsDetailPanel feature={selectedObservation} onClose={onCloseObservation} />
      </div>
    );
  }
  if (hasWeatherPanel) {
    return (
      <div className="pointer-events-none fixed bottom-3 left-1/2 z-20 -translate-x-1/2 sm:bottom-4">
        <WeatherDetailPanel
          forecast={weatherForecast}
          forecastLoading={forecastLoading}
          forecastError={forecastError}
          station={selectedStation}
          onRequestStationForecast={onRequestStationForecast}
          onClose={onCloseWeather}
        />
      </div>
    );
  }
  if (selectedWeatherStation) {
    return (
      <div className="pointer-events-none fixed bottom-3 left-1/2 z-20 -translate-x-1/2 sm:bottom-4">
        <VegvesenWeatherDetailPanel
          station={selectedWeatherStation}
          refreshing={roadWeatherLoading}
          onRefresh={onRefreshRoadWeather}
          onClose={onCloseRoadWeather}
        />
      </div>
    );
  }
  if (snowEnabled && selectedSnowCoords) {
    return (
      <div className="pointer-events-none fixed bottom-3 left-1/2 z-20 -translate-x-1/2 sm:bottom-4">
        <SnowPointDetailPanel
          coords={selectedSnowCoords}
          mode={snowMode}
          selectedDate={snowSelectedDate}
          data={snowPointData}
          loading={snowPointLoading}
          error={snowPointError}
          retryable={snowPointRetryable}
          onSelectDate={onSelectSnowDate}
          onRetry={onRetrySnowPoint}
          onClose={onCloseSnowPoint}
        />
      </div>
    );
  }
  return null;
}
