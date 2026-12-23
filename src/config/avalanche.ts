import type {
  AvalancheDangerLevel,
  CompassDirection,
  RegobsObservationCategory,
} from "@/types/avalanche";

export const INDRE_SOGN_REGION_ID = 3029;
export const INDRE_SOGN_REGION_NAME = "Indre Sogn";
export const VARSOM_REGION_ID_MIN = 3001;
export const VARSOM_REGION_ID_MAX = 3099;

export const VARSOM_API_BASE_URL =
  "https://api01.nve.no/hydrology/forecast/avalanche/v6.3.2/api";
export const VARSOM_FORECAST_DAYS = 3;

export const REGOBS_API_BASE_URL = "https://api.regobs.no/v5";
export const REGOBS_SNOW_GEOHAZARD_TID = 10;

export const VARSOM_FORECAST_TTL_MS = 20 * 60 * 1000;
export const REGOBS_OBSERVATIONS_TTL_MS = 7 * 60 * 1000;

export const REGOBS_DEFAULT_DAYS = 3;
export const REGOBS_MIN_DAYS = 1;
export const REGOBS_MAX_DAYS = 14;
export const REGOBS_MAX_RECORDS = 100;

export const REGOBS_TIME_WINDOW_OPTIONS = [
  { days: 1, label: "Siste 24t" },
  { days: 3, label: "3 dager" },
  { days: 7, label: "7 dager" },
] as const;

export const COMPASS_DIRECTIONS: readonly CompassDirection[] = [
  "N",
  "NØ",
  "Ø",
  "SØ",
  "S",
  "SV",
  "V",
  "NV",
];

export const VARSOM_ATTRIBUTION =
  "Varsler fra Snøskredvarslingen i Norge og www.varsom.no";
export const REGOBS_ATTRIBUTION =
  "Observasjoner fra Varsom Regobs (regobs.no, NLOD / CC BY 4.0)";
export const AVALANCHE_DISCLAIMER =
  "Alltid sjekk offisielt varsel på varsom.no og gjør egne vurderinger i fjellet.";

export interface DangerLevelMeta {
  readonly level: AvalancheDangerLevel;
  readonly label: string;
  readonly bgHex: string;
  readonly textHex: string;
  readonly badgeClass: string;
  readonly borderClass: string;
}

/**
 * Offisiell EAWS-fargekoding for skredfaregrader (0 = ikke vurdert, 1–5).
 */
export const DANGER_LEVEL_META: Record<AvalancheDangerLevel, DangerLevelMeta> = {
  0: {
    level: 0,
    label: "Ikke vurdert",
    bgHex: "#64748b",
    textHex: "#f8fafc",
    badgeClass: "bg-slate-500 text-slate-50",
    borderClass: "border-slate-500/60",
  },
  1: {
    level: 1,
    label: "Liten",
    bgHex: "#65a30d",
    textHex: "#0f172a",
    badgeClass: "bg-lime-600 text-slate-950",
    borderClass: "border-lime-500/60",
  },
  2: {
    level: 2,
    label: "Moderat",
    bgHex: "#eab308",
    textHex: "#0f172a",
    badgeClass: "bg-yellow-500 text-slate-950",
    borderClass: "border-yellow-500/60",
  },
  3: {
    level: 3,
    label: "Betydelig",
    bgHex: "#f97316",
    textHex: "#0f172a",
    badgeClass: "bg-orange-500 text-slate-950",
    borderClass: "border-orange-500/60",
  },
  4: {
    level: 4,
    label: "Stor",
    bgHex: "#dc2626",
    textHex: "#ffffff",
    badgeClass: "bg-red-600 text-white",
    borderClass: "border-red-500/70",
  },
  5: {
    level: 5,
    label: "Meget stor",
    bgHex: "#111827",
    textHex: "#fef2f2",
    badgeClass: "bg-neutral-950 text-red-50 ring-1 ring-red-500",
    borderClass: "border-red-500/80",
  },
};

export const REGOBS_CATEGORY_ORDER: readonly RegobsObservationCategory[] = [
  "avalanche_activity",
  "danger_sign",
  "snow_cover",
  "weather",
  "general",
];

export interface RegobsCategoryMeta {
  readonly id: RegobsObservationCategory;
  readonly label: string;
  readonly shortLabel: string;
  readonly colorHex: string;
  readonly badgeClass: string;
}

export const REGOBS_CATEGORY_META: Record<
  RegobsObservationCategory,
  RegobsCategoryMeta
> = {
  avalanche_activity: {
    id: "avalanche_activity",
    label: "Snøskredaktivitet",
    shortLabel: "Skred",
    colorHex: "#ef4444",
    badgeClass: "bg-red-500/20 text-red-200 border-red-500/40",
  },
  danger_sign: {
    id: "danger_sign",
    label: "Faretegn",
    shortLabel: "Faretegn",
    colorHex: "#f97316",
    badgeClass: "bg-orange-500/20 text-orange-200 border-orange-500/40",
  },
  snow_cover: {
    id: "snow_cover",
    label: "Snødekke",
    shortLabel: "Snø",
    colorHex: "#0ea5e9",
    badgeClass: "bg-sky-500/20 text-sky-200 border-sky-500/40",
  },
  weather: {
    id: "weather",
    label: "Vær",
    shortLabel: "Vær",
    colorHex: "#a855f7",
    badgeClass: "bg-purple-500/20 text-purple-200 border-purple-500/40",
  },
  general: {
    id: "general",
    label: "Generelt",
    shortLabel: "Generelt",
    colorHex: "#94a3b8",
    badgeClass: "bg-slate-500/20 text-slate-200 border-slate-500/40",
  },
};

export function isRegobsObservationCategory(
  value: string,
): value is RegobsObservationCategory {
  return (
    value === "avalanche_activity" ||
    value === "danger_sign" ||
    value === "snow_cover" ||
    value === "weather" ||
    value === "general"
  );
}

/**
 * Bygger lenke til regionens offisielle varsel på varsom.no.
 */
export function buildVarsomRegionUrl(regionName?: string | null): string {
  const trimmed = regionName?.trim();
  if (!trimmed) {
    return "https://www.varsom.no/snoskred/varsling/";
  }
  return `https://www.varsom.no/snoskred/varsling/varsel/${encodeURIComponent(trimmed)}/`;
}

/**
 * Bygger lenke til en spesifikk observasjon på regobs.no.
 */
export function buildRegobsRegistrationUrl(regId: number): string {
  return `https://www.regobs.no/Registration/${regId}`;
}
