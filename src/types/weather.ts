import type { BoundingBox } from "@/config/sogndal";

export type ElevationSource = "provided" | "kartverket" | "met-model" | "unknown";

export interface WeatherLocation {
  readonly lat: number;
  readonly lon: number;
  readonly elevationM: number | null;
  readonly elevationSource: ElevationSource;
  readonly label: string | null;
}

export interface WeatherHourlyEntry {
  readonly time: string;
  readonly temperatureC: number | null;
  readonly windSpeedMs: number | null;
  readonly windDirectionDeg: number | null;
  readonly windGustMs: number | null;
  readonly precipitation1hMm: number | null;
  readonly precipitation6hMm: number | null;
  readonly symbolCode: string | null;
}

export interface PointWeatherForecast {
  readonly location: WeatherLocation;
  readonly current: WeatherHourlyEntry;
  readonly hourly: readonly WeatherHourlyEntry[];
  readonly updatedAt: string | null;
  readonly fetchedAt: string;
  readonly stale: boolean;
  readonly attribution: string;
}

export interface WeatherStationObservation {
  readonly id: string;
  readonly name: string;
  readonly lat: number;
  readonly lon: number;
  readonly elevationM: number | null;
  readonly observedAt: string | null;
  readonly temperatureC: number | null;
  readonly windSpeedMs: number | null;
  readonly windDirectionDeg: number | null;
  readonly windGustMs: number | null;
  readonly snowDepthCm: number | null;
  readonly precipitation1hMm: number | null;
}

export interface StationsApiResponse {
  readonly bbox: BoundingBox;
  readonly configured: boolean;
  readonly stale: boolean;
  readonly fetchedAt: string;
  readonly attribution: string;
  readonly stations: readonly WeatherStationObservation[];
}
