export type SnowMapMode = "aggregated" | "forecast";
export type SnowLayerTheme = "sd" | "sdfsw";
export type SnowPresetId = "10d" | "30d" | "season" | "forecast10d";

export interface SnowDailyPoint {
  readonly date: string;
  readonly snowDepthCm: number | null;
  readonly freshSnowCm: number | null;
  readonly isForecast: boolean;
}

export interface SnowPointLocation {
  readonly lat: number;
  readonly lon: number;
  readonly utm33X: number;
  readonly utm33Y: number;
  readonly gridAltitudeM: number | null;
}

export interface SnowPointPeriod {
  readonly from: string;
  readonly to: string;
  readonly days: number;
}

export interface SnowPointSummary {
  readonly startSnowDepthCm: number | null;
  readonly endSnowDepthCm: number | null;
  readonly snowDepthChangeCm: number | null;
  readonly totalFreshSnowCm: number | null;
  readonly forecastFreshSnowCm: number | null;
  readonly maxSnowDepthCm: number | null;
}

export interface SnowPointResponse {
  readonly location: SnowPointLocation;
  readonly period: SnowPointPeriod;
  readonly summary: SnowPointSummary;
  readonly daily: readonly SnowDailyPoint[];
  readonly fetchedAt: string;
  readonly stale: boolean;
  readonly attribution: string;
}
