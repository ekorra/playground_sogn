import type { BoundingBox } from "@/config/sogndal";

export type AvalancheDangerLevel = 0 | 1 | 2 | 3 | 4 | 5;

export type CompassDirection = "N" | "NØ" | "Ø" | "SØ" | "S" | "SV" | "V" | "NV";

export type ExposedHeightFill = 0 | 1 | 2 | 3 | 4;

export interface ExposedHeightBand {
  readonly fill: ExposedHeightFill;
  readonly height1M: number | null;
  readonly height2M: number | null;
  readonly label: string;
}

export interface AvalancheProblem {
  readonly id: number;
  readonly problemTypeId: number;
  readonly problemTypeName: string;
  readonly avalancheExtName: string | null;
  readonly causeName: string | null;
  readonly probabilityName: string | null;
  readonly triggerSensitivityName: string | null;
  readonly destructiveSizeId: number | null;
  readonly destructiveSizeName: string | null;
  readonly propagationName: string | null;
  readonly validExpositions: readonly CompassDirection[];
  readonly exposedHeight: ExposedHeightBand;
  readonly summaryText: string | null;
  readonly dangerLevel: AvalancheDangerLevel | null;
}

export interface AvalancheAdvice {
  readonly id: number;
  readonly text: string;
}

export interface AvalancheDayForecast {
  readonly regId: number;
  readonly regionId: number;
  readonly regionName: string;
  readonly dangerLevel: AvalancheDangerLevel;
  readonly dangerLevelName: string;
  readonly mainText: string;
  readonly avalancheDanger: string | null;
  readonly emergencyWarning: string | null;
  readonly snowSurface: string | null;
  readonly currentWeakLayers: string | null;
  readonly latestAvalancheActivity: string | null;
  readonly latestObservations: string | null;
  readonly validFrom: string;
  readonly validTo: string;
  readonly publishTime: string | null;
  readonly nextWarningTime: string | null;
  readonly isTendency: boolean;
  readonly isExpired: boolean;
  readonly isNotAssessed: boolean;
  readonly problems: readonly AvalancheProblem[];
  readonly advices: readonly AvalancheAdvice[];
  readonly varsomUrl: string;
}

export interface AvalancheForecastResponse {
  readonly regionId: number;
  readonly regionName: string;
  readonly fetchedAt: string;
  readonly stale: boolean;
  readonly current: AvalancheDayForecast | null;
  readonly days: readonly AvalancheDayForecast[];
  readonly varsomUrl: string;
  readonly attribution: string;
  readonly disclaimer: string;
}

export type RegobsObservationCategory =
  | "avalanche_activity"
  | "danger_sign"
  | "snow_cover"
  | "weather"
  | "general";

export type RegobsCategoryFilter = "all" | RegobsObservationCategory;

export interface RegobsAttachment {
  readonly id: number;
  readonly thumbnailUrl: string;
  readonly mediumUrl: string;
  readonly largeUrl: string;
  readonly comment: string | null;
  readonly photographer: string | null;
  readonly copyright: string | null;
  readonly aspect: number | null;
}

export interface RegobsDetailItem {
  readonly label: string;
  readonly value: string;
}

export interface RegobsObservationProperties {
  readonly regId: number;
  readonly observedAt: string;
  readonly registeredAt: string | null;
  readonly locationName: string;
  readonly municipalName: string | null;
  readonly elevationM: number | null;
  readonly forecastRegionName: string | null;
  readonly observerNickName: string;
  readonly observerCompetence: string | null;
  readonly observerGroupName: string | null;
  readonly primaryCategory: RegobsObservationCategory;
  readonly categories: readonly RegobsObservationCategory[];
  readonly headline: string;
  readonly summary: string;
  readonly details: readonly RegobsDetailItem[];
  readonly attachments: readonly RegobsAttachment[];
  readonly regobsUrl: string;
}

export interface RegobsObservationFeature {
  readonly type: "Feature";
  readonly id: number;
  readonly geometry: {
    readonly type: "Point";
    readonly coordinates: readonly [number, number];
  };
  readonly properties: RegobsObservationProperties;
}

export interface RegobsObservationsResponse {
  readonly type: "FeatureCollection";
  readonly features: readonly RegobsObservationFeature[];
  readonly meta: {
    readonly days: number;
    readonly category: RegobsCategoryFilter;
    readonly totalCount: number;
    readonly filteredCount: number;
    readonly fetchedAt: string;
    readonly stale: boolean;
    readonly bbox: BoundingBox;
    readonly attribution: string;
    readonly disclaimer: string;
  };
}
