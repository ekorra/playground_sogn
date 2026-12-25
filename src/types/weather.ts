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

export interface WeatherDaySummary {
  readonly date: string; // YYYY-MM-DD i Europe/Oslo
  readonly temperatureMinC: number | null;
  readonly temperatureMaxC: number | null;
  readonly windMaxMs: number | null;
  readonly windMaxDirectionDeg: number | null;
  readonly gustMaxMs: number | null; // null når MET ikke leverer kast
  readonly precipitationMm: number | null;
  readonly symbolCode: string | null;
  readonly coverageHours: number; // timer av døgnet som er dekket
}

export interface WeatherDay {
  readonly date: string;
  readonly stepHours: 1 | 6; // groveste steg i dagen
  readonly summary: WeatherDaySummary;
  readonly entries: readonly WeatherHourlyEntry[];
}

export interface PointWeatherForecast {
  readonly location: WeatherLocation;
  readonly current: WeatherHourlyEntry;
  readonly hourly: readonly WeatherHourlyEntry[];
  readonly days: readonly WeatherDay[]; // i dag først, maks 10
  readonly updatedAt: string | null;
  readonly fetchedAt: string;
  readonly stale: boolean;
  readonly attribution: string;
}

export interface SpotWeather {
  readonly spotId: string;
  readonly status: "ok" | "error";
  readonly stale: boolean;
  readonly days: readonly WeatherDaySummary[]; // tom ved feil
  readonly error?: string;
}

export interface SpotWeatherResponse {
  readonly spots: readonly SpotWeather[]; // samme rekkefølge som konfigurasjonen
  readonly fetchedAt: string;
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
