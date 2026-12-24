import type { BoundingBox } from "@/config/sogndal";

export type CameraProvider = "vegvesen" | "local";

export type CameraSourceFilter = "all" | CameraProvider;

export type CameraStatus = "available" | "unavailable" | "unknown";

export type CameraFreshness = "fresh" | "stale" | "unavailable" | "unknown";

export type CameraDisplayMode = "embed" | "link-only";

export type CameraRightsStatus =
  | "public-page-attribution"
  | "explicit-permission"
  | "link-only";

/**
 * Delt kamerakontrakt mellom Spec 04 (Statens vegvesen) og Spec 05 (lokale kameraer).
 */
export interface CameraSource {
  readonly id: string;
  readonly name: string;
  readonly area?: string | null;
  readonly provider: CameraProvider;
  readonly lat: number;
  readonly lon: number;
  readonly elevationM: number | null;
  readonly direction?: string | null;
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
  readonly rightsStatus?: CameraRightsStatus;
  readonly rightsNotes?: string;
}

export interface CameraFeature {
  readonly type: "Feature";
  readonly id: string;
  readonly geometry: {
    readonly type: "Point";
    readonly coordinates: readonly [number, number];
  };
  readonly properties: CameraSource;
}

export interface LocalCamerasResponse {
  readonly bbox: BoundingBox;
  readonly fetchedAt: string;
  readonly count: number;
  readonly cameras: readonly CameraSource[];
}
