import type { BoundingBox } from "@/config/sogndal";
import type {
  CameraFeature,
  CameraFreshness,
  CameraProvider,
  CameraSource,
  CameraStatus,
} from "@/types/cameras";

export type {
  CameraFeature,
  CameraFreshness,
  CameraProvider,
  CameraSource,
  CameraStatus,
};

export type WeatherFreshness = "fresh" | "stale" | "unknown";

export type VegvesenCameraFeature = CameraFeature;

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
