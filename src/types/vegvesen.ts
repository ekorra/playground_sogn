import type { BoundingBox } from "@/config/sogndal";

export type CameraProvider = "vegvesen" | "local";

export type CameraStatus = "available" | "unavailable" | "unknown";

export type CameraFreshness = "fresh" | "stale" | "unavailable" | "unknown";

export type WeatherFreshness = "fresh" | "stale" | "unknown";

/**
 * Delt kamerakontrakt mellom Spec 04 (Statens vegvesen) og Spec 05 (lokale kameraer).
 */
export interface CameraSource {
  readonly id: string;
  readonly name: string;
  readonly provider: CameraProvider;
  readonly lat: number;
  readonly lon: number;
  readonly elevationM: number | null;
  readonly orientation: string | null;
  readonly roadNumber: string | null;
  readonly roadLabel: string | null;
  readonly imageUrl: string | null;
  readonly pageUrl: string;
  readonly updatedAt: string | null;
  readonly publicationTime: string | null;
  readonly status: CameraStatus;
  readonly rawAvailability: string | null;
  readonly freshness: CameraFreshness;
  readonly ageMinutes: number | null;
  readonly attribution: string;
  readonly embedAllowed: boolean;
}

export interface VegvesenCameraFeature {
  readonly type: "Feature";
  readonly id: string;
  readonly geometry: {
    readonly type: "Point";
    readonly coordinates: readonly [number, number];
  };
  readonly properties: CameraSource;
}

export interface VegvesenCamerasResponse {
  readonly type: "FeatureCollection";
  readonly features: readonly VegvesenCameraFeature[];
  readonly meta: {
    readonly totalCount: number;
    readonly availableCount: number;
    readonly unavailableCount: number;
    readonly staleCount: number;
    readonly availableOnly: boolean;
    readonly fetchedAt: string;
    readonly stale: boolean;
    readonly bbox: BoundingBox;
    readonly attribution: string;
  };
}

export interface VegvesenWeatherStation {
  readonly id: string;
  readonly name: string;
  readonly roadNumber: string | null;
  readonly roadLabel: string | null;
  readonly county: string | null;
  readonly lat: number;
  readonly lon: number;
  readonly measuredAt: string | null;
  readonly freshness: WeatherFreshness;
  readonly ageMinutes: number | null;
  readonly airTemperatureC: number | null;
  readonly roadSurfaceTemperatureC: number | null;
  readonly windSpeedMs: number | null;
  readonly maxWindSpeedMs: number | null;
  readonly windDirectionDeg: number | null;
  readonly windDirectionLabel: string | null;
  readonly precipitationIntensityMmH: number | null;
  readonly precipitationType: string | null;
  readonly relativeHumidityPct: number | null;
  readonly dewPointC: number | null;
  readonly snowDepthMm: number | null;
  readonly visibilityM: number | null;
  readonly attribution: string;
}

export interface VegvesenWeatherFeature {
  readonly type: "Feature";
  readonly id: string;
  readonly geometry: {
    readonly type: "Point";
    readonly coordinates: readonly [number, number];
  };
  readonly properties: VegvesenWeatherStation;
}

export interface VegvesenWeatherResponse {
  readonly type: "FeatureCollection";
  readonly features: readonly VegvesenWeatherFeature[];
  readonly meta: {
    readonly totalCount: number;
    readonly freshCount: number;
    readonly staleCount: number;
    readonly fetchedAt: string;
    readonly stale: boolean;
    readonly bbox: BoundingBox;
    readonly attribution: string;
  };
}
