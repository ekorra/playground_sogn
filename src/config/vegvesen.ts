import type { CameraFreshness } from "@/types/vegvesen";

export const VEGVESEN_OGC_ORIGIN = "https://ogckart-sn1.atlas.vegvesen.no";
export const VEGVESEN_OGC_BASE_URL = `${VEGVESEN_OGC_ORIGIN}/ogc/features/v1`;
export const VEGVESEN_CCTV_COLLECTION = "datex_3_1:CctvSimple_v2";
export const VEGVESEN_WEATHER_COLLECTION = "datex_3_1:WeatherSimple_v2";

export const VEGVESEN_IMAGE_BASE_URL = "https://kamera.atlas.vegvesen.no/api/images";
export const VEGVESEN_TRAFIKK_URL = "https://www.vegvesen.no/trafikk/";

export const VEGVESEN_CACHE_TTL_MS = 5 * 60 * 1000;
export const VEGVESEN_CAMERA_STALE_AFTER_MS = 60 * 60 * 1000;
export const VEGVESEN_WEATHER_STALE_AFTER_MS = 60 * 60 * 1000;

export const VEGVESEN_MAX_PAGES = 5;
export const VEGVESEN_CAMERAS_PAGE_LIMIT = 1000;
export const VEGVESEN_WEATHER_PAGE_LIMIT = 500;

export const VEGVESEN_ATTRIBUTION =
  "Inneholder data under norsk lisens for offentlige data (NLOD) tilgjengeliggjort av Statens vegvesen";
export const VEGVESEN_SHORT_ATTRIBUTION = "Statens vegvesen (NLOD)";
export const VEGVESEN_USER_AGENT_FALLBACK =
  "playground-sogn/0.1 (https://github.com/ekorra/playground_sogn)";

export interface CameraFreshnessMeta {
  readonly id: CameraFreshness;
  readonly label: string;
  readonly shortLabel: string;
  readonly colorHex: string;
  readonly badgeClass: string;
}

export const CAMERA_FRESHNESS_META: Record<CameraFreshness, CameraFreshnessMeta> = {
  fresh: {
    id: "fresh",
    label: "Oppdatert",
    shortLabel: "Aktiv",
    colorHex: "#10b981",
    badgeClass: "border-emerald-500/40 bg-emerald-500/20 text-emerald-200",
  },
  stale: {
    id: "stale",
    label: "Gammelt bilde (> 60 min)",
    shortLabel: "Gammelt",
    colorHex: "#f59e0b",
    badgeClass: "border-amber-500/40 bg-amber-500/20 text-amber-200",
  },
  unavailable: {
    id: "unavailable",
    label: "Utilgjengelig",
    shortLabel: "Utilgj.",
    colorHex: "#64748b",
    badgeClass: "border-rose-500/40 bg-rose-500/20 text-rose-200",
  },
  unknown: {
    id: "unknown",
    label: "Ukjent status",
    shortLabel: "Ukjent",
    colorHex: "#38bdf8",
    badgeClass: "border-sky-500/40 bg-sky-500/20 text-sky-200",
  },
};

const COMPASS_LABELS = ["N", "NØ", "Ø", "SØ", "S", "SV", "V", "NV"] as const;

const PRECIPITATION_TYPE_MAP: Record<string, string> = {
  rain: "Regn",
  snow: "Snø",
  sleet: "Sludd",
  drizzle: "Yr",
  freezingrain: "Underkjølt regn",
  hail: "Hagl",
  noprecipitation: "Ingen nedbør",
  unknown: "Ukjent",
};

/**
 * Formaterer vegnummer fra DATEX (f.eks. "R55" -> "Rv 55", "F55" -> "Fv 55", "E16" -> "E16").
 */
export function formatRoadNumber(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/\s+/g, "").trim().toUpperCase();
  if (!cleaned) return null;

  const match = /^([ERFK])(\d+[A-Z]?)$/.exec(cleaned);
  if (!match) {
    return raw.trim();
  }

  const [, prefix, number] = match;
  if (prefix === "E") return `E${number}`;
  if (prefix === "R") return `Rv ${number}`;
  if (prefix === "F") return `Fv ${number}`;
  if (prefix === "K") return `Kv ${number}`;
  return cleaned;
}

/**
 * Konverterer vindretning i grader (0–360) til norsk himmelretning.
 */
export function formatWindBearingToCompass(
  bearingDeg: number | null | undefined,
): string | null {
  if (bearingDeg === null || bearingDeg === undefined || !Number.isFinite(bearingDeg)) {
    return null;
  }
  const normalized = ((bearingDeg % 360) + 360) % 360;
  const index = Math.round(normalized / 45) % COMPASS_LABELS.length;
  return COMPASS_LABELS[index];
}

/**
 * Oversetter DATEX II nedbørstype til norsk visningstekst.
 */
export function formatPrecipitationType(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const mapped = PRECIPITATION_TYPE_MAP[trimmed.toLowerCase()];
  return mapped ?? trimmed;
}

/**
 * Oversetter DATEX II kamerastatus til forståelig norsk tekst.
 */
export function formatCameraAvailabilityReason(raw: string | null | undefined): string {
  if (!raw) return "Ukjent status";
  const trimmed = raw.trim();
  if (!trimmed) return "Ukjent status";

  if (trimmed === "videoOrImagesAvailable") {
    return "Tilgjengelig";
  }

  const lower = trimmed.toLowerCase();
  if (lower.includes("camerafault")) {
    return "Utilgjengelig (kamerafeil)";
  }
  if (lower.includes("communicationfault")) {
    return "Utilgjengelig (kommunikasjonsfeil)";
  }
  if (lower.includes("powerfault")) {
    return "Utilgjengelig (strømfeil)";
  }
  if (lower.includes("maintenance")) {
    return "Utilgjengelig (vedlikehold)";
  }
  if (lower.includes("unavailable")) {
    return "Midlertidig utilgjengelig";
  }

  return "Ukjent status";
}

/**
 * Formaterer alder i minutter til kompakt norsk tekst.
 */
export function formatAgeLabel(ageMinutes: number | null | undefined): string | null {
  if (ageMinutes === null || ageMinutes === undefined || !Number.isFinite(ageMinutes)) {
    return null;
  }
  const minutes = Math.max(0, Math.floor(ageMinutes));
  if (minutes < 1) {
    return "under 1 min";
  }
  if (minutes < 60) {
    return `${minutes} min`;
  }
  if (minutes < 1440) {
    const hours = Math.floor(minutes / 60);
    const remMinutes = minutes % 60;
    return remMinutes === 0 ? `${hours} t` : `${hours} t ${remMinutes} min`;
  }
  const days = Math.floor(minutes / 1440);
  const remHours = Math.floor((minutes % 1440) / 60);
  return remHours === 0 ? `${days} d` : `${days} d ${remHours} t`;
}
