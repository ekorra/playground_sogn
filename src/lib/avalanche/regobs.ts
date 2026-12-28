import {
  AVALANCHE_DISCLAIMER,
  REGOBS_API_BASE_URL,
  REGOBS_ATTRIBUTION,
  REGOBS_CATEGORY_META,
  REGOBS_CATEGORY_ORDER,
  REGOBS_DEFAULT_DAYS,
  REGOBS_MAX_DAYS,
  REGOBS_MAX_RECORDS,
  REGOBS_MIN_DAYS,
  REGOBS_OBSERVATIONS_TTL_MS,
  REGOBS_SNOW_GEOHAZARD_TID,
  buildRegobsRegistrationUrl,
  isRegobsObservationCategory,
} from "@/config/avalanche";
import { SOGNDAL_BBOX, isWithinBbox, type BoundingBox } from "@/config/sogndal";
import type { CacheStatus } from "@/lib/avalanche/varsom";
import { MemoryCache } from "@/lib/cache";
import type {
  RegobsAttachment,
  RegobsCategoryFilter,
  RegobsDetailItem,
  RegobsObservationCategory,
  RegobsObservationFeature,
  RegobsObservationsResponse,
} from "@/types/avalanche";

const UPSTREAM_TIMEOUT_MS = 10_000;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface RegobsSearchCriteria {
  readonly SelectedGeoHazards: readonly number[];
  readonly LangKey: number;
  readonly FromDtObsTime: string;
  readonly ToDtObsTime: string;
  readonly Extent: {
    readonly TopLeft: { readonly Latitude: number; readonly Longitude: number };
    readonly BottomRight: { readonly Latitude: number; readonly Longitude: number };
  };
  readonly NumberOfRecords: number;
  readonly OrderBy: "DtObsTime";
  readonly AscendingOrder: false;
}

export const regobsObservationsCache = new MemoryCache<RegobsObservationsResponse>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\r\n/g, "\n").trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  return null;
}

/** Regobs oppgir snødybder i meter, mens appen viser hele centimeter. */
function metersToCm(meters: number): number {
  return Math.round(meters * 100);
}

function toHttpsUrl(value: unknown): string | null {
  const raw = cleanString(value);
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function hasPopulatedArray(value: unknown): value is unknown[] {
  return Array.isArray(value) && value.length > 0;
}

/**
 * Validerer `days`-parameter (1–14 dager). Tom verdi gir standard 3 dager.
 */
export function parseObservationsDays(raw: string | null): number | null {
  if (raw === null || raw.trim() === "") {
    return REGOBS_DEFAULT_DAYS;
  }
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (parsed < REGOBS_MIN_DAYS || parsed > REGOBS_MAX_DAYS) {
    return null;
  }
  return parsed;
}

/**
 * Validerer `category`-parameter for filtrering av Regobs-observasjoner.
 */
export function parseObservationCategory(
  raw: string | null,
): RegobsCategoryFilter | null {
  if (raw === null || raw.trim() === "") {
    return "all";
  }
  const trimmed = raw.trim();
  if (trimmed === "all") return "all";
  return isRegobsObservationCategory(trimmed) ? trimmed : null;
}

/**
 * Bygger Regobs API v5 POST /Search-body avgrenset til snøobservasjoner i Sogndal-bbox.
 */
export function buildRegobsSearchBody(
  days: number,
  now: Date = new Date(),
  bbox: BoundingBox = SOGNDAL_BBOX,
): RegobsSearchCriteria {
  return {
    SelectedGeoHazards: [REGOBS_SNOW_GEOHAZARD_TID],
    LangKey: 1,
    FromDtObsTime: new Date(now.getTime() - days * DAY_MS).toISOString(),
    ToDtObsTime: now.toISOString(),
    Extent: {
      TopLeft: {
        Latitude: bbox.maxLat,
        Longitude: bbox.minLon,
      },
      BottomRight: {
        Latitude: bbox.minLat,
        Longitude: bbox.maxLon,
      },
    },
    NumberOfRecords: REGOBS_MAX_RECORDS,
    OrderBy: "DtObsTime",
    AscendingOrder: false,
  };
}

function mapRegistrationTidToCategory(tid: number): RegobsObservationCategory | null {
  if (tid === 11 || tid === 26 || tid === 27 || tid === 33) {
    return "avalanche_activity";
  }
  if (tid === 13 || tid === 24) {
    return "danger_sign";
  }
  if (
    tid === 22 ||
    tid === 23 ||
    tid === 25 ||
    tid === 28 ||
    tid === 30 ||
    tid === 31 ||
    tid === 32 ||
    tid === 34 ||
    tid === 35 ||
    tid === 36 ||
    tid === 37
  ) {
    return "snow_cover";
  }
  if (tid === 21) {
    return "weather";
  }
  if (tid === 10) {
    return "general";
  }
  return null;
}

function detectCategories(reg: Record<string, unknown>): RegobsObservationCategory[] {
  const found = new Set<RegobsObservationCategory>();

  if (
    hasPopulatedArray(reg.AvalancheActivityObs2) ||
    hasPopulatedArray(reg.AvalancheActivityObs) ||
    isRecord(reg.AvalancheObs) ||
    isRecord(reg.Incident)
  ) {
    found.add("avalanche_activity");
  }

  if (hasPopulatedArray(reg.DangerObs) || hasPopulatedArray(reg.AvalancheDangerObs)) {
    found.add("danger_sign");
  }

  if (
    isRecord(reg.SnowSurfaceObservation) ||
    isRecord(reg.SnowProfile2) ||
    hasPopulatedArray(reg.CompressionTest) ||
    isRecord(reg.SnowCoverObs) ||
    isRecord(reg.AvalancheEvaluation3) ||
    hasPopulatedArray(reg.AvalancheEvalProblem2)
  ) {
    found.add("snow_cover");
  }

  if (isRecord(reg.WeatherObservation)) {
    found.add("weather");
  }

  if (isRecord(reg.GeneralObservation)) {
    found.add("general");
  }

  if (Array.isArray(reg.Summaries)) {
    for (const summary of reg.Summaries) {
      if (!isRecord(summary)) continue;
      const tid = toFiniteNumber(summary.RegistrationTID);
      if (tid === null) continue;
      const mapped = mapRegistrationTidToCategory(Math.trunc(tid));
      if (mapped) found.add(mapped);
    }
  }

  if (found.size === 0) {
    found.add("general");
  }

  return REGOBS_CATEGORY_ORDER.filter((category) => found.has(category));
}

function extractAttachments(rawAttachments: unknown): RegobsAttachment[] {
  if (!Array.isArray(rawAttachments)) return [];
  const attachments: RegobsAttachment[] = [];

  rawAttachments.forEach((entry, index) => {
    if (!isRecord(entry)) return;
    const formats = isRecord(entry.UrlFormats) ? entry.UrlFormats : null;
    const originalUrl =
      toHttpsUrl(formats?.Original) ??
      toHttpsUrl(formats?.Large) ??
      toHttpsUrl(entry.Url) ??
      toHttpsUrl(formats?.Medium) ??
      toHttpsUrl(formats?.Thumbnail);
    if (!originalUrl) return;

    const thumbnailUrl =
      toHttpsUrl(formats?.Thumbnail) ?? toHttpsUrl(formats?.Medium) ?? originalUrl;
    const mediumUrl =
      toHttpsUrl(formats?.Medium) ?? toHttpsUrl(formats?.Large) ?? originalUrl;
    const largeUrl =
      toHttpsUrl(formats?.Large) ?? toHttpsUrl(formats?.Original) ?? originalUrl;

    const id = Math.trunc(toFiniteNumber(entry.AttachmentId) ?? index + 1);
    const aspect = toFiniteNumber(entry.Aspect);

    attachments.push({
      id,
      thumbnailUrl,
      mediumUrl,
      largeUrl,
      comment: cleanString(entry.Comment),
      photographer: cleanString(entry.Photographer),
      copyright: cleanString(entry.Copyright),
      aspect: aspect !== null ? Math.round(aspect) : null,
    });
  });

  return attachments;
}

function extractDetailsAndText(
  reg: Record<string, unknown>,
  primaryCategory: RegobsObservationCategory,
): { headline: string; summary: string; details: RegobsDetailItem[] } {
  const details: RegobsDetailItem[] = [];
  const summaryParts: string[] = [];

  if (hasPopulatedArray(reg.AvalancheActivityObs2)) {
    const first = reg.AvalancheActivityObs2.find(isRecord);
    if (first) {
      const parts = [
        cleanString(first.EstimatedNumName),
        cleanString(first.AvalancheExtName),
        cleanString(first.DestructiveSizeName),
      ].filter((item): item is string => item !== null);
      if (parts.length > 0) {
        details.push({ label: "Skredaktivitet", value: parts.join(" · ") });
      }
      const comment = cleanString(first.Comment);
      if (comment) summaryParts.push(comment);
    }
  }

  if (isRecord(reg.AvalancheObs)) {
    const parts = [
      cleanString(reg.AvalancheObs.AvalancheName),
      cleanString(reg.AvalancheObs.DestructiveSizeName),
      cleanString(reg.AvalancheObs.AvalancheTriggerName),
    ].filter((item): item is string => item !== null);
    if (parts.length > 0) {
      details.push({ label: "Observert skred", value: parts.join(" · ") });
    }
    const comment = cleanString(reg.AvalancheObs.Comment);
    if (comment) summaryParts.push(comment);
  }

  if (hasPopulatedArray(reg.DangerObs)) {
    const signNames: string[] = [];
    for (const item of reg.DangerObs) {
      if (!isRecord(item)) continue;
      const signName = cleanString(item.DangerSignName);
      if (signName) signNames.push(signName);
      const comment = cleanString(item.Comment);
      if (comment) summaryParts.push(comment);
    }
    if (signNames.length > 0) {
      details.push({ label: "Faretegn", value: signNames.join(", ") });
    }
  }

  if (isRecord(reg.SnowSurfaceObservation)) {
    const snow = reg.SnowSurfaceObservation;
    const snowParts: string[] = [];
    const snowDepth = toFiniteNumber(snow.SnowDepth);
    const newSnow = toFiniteNumber(snow.NewSnowDepth24);
    const drift = cleanString(snow.SnowDriftName);
    const surface = cleanString(snow.SnowSurfaceName);
    if (snowDepth !== null) snowParts.push(`Totaldybde ${metersToCm(snowDepth)} cm`);
    if (newSnow !== null) snowParts.push(`Nysnø 24t ${metersToCm(newSnow)} cm`);
    if (drift) snowParts.push(`Snøfokk: ${drift}`);
    if (surface) snowParts.push(surface);
    if (snowParts.length > 0) {
      details.push({ label: "Snødekke", value: snowParts.join(" · ") });
    }
    const comment = cleanString(snow.Comment);
    if (comment) summaryParts.push(comment);
  }

  if (isRecord(reg.AvalancheEvaluation3)) {
    const eval3 = reg.AvalancheEvaluation3;
    const dangerName = cleanString(eval3.AvalancheDangerName);
    if (dangerName) {
      details.push({ label: "Vurdert faregrad", value: dangerName });
    }
    const evaluationText = cleanString(eval3.AvalancheEvaluation);
    if (evaluationText) summaryParts.push(evaluationText);
  }

  if (isRecord(reg.WeatherObservation)) {
    const weather = reg.WeatherObservation;
    const weatherParts: string[] = [];
    const temp = toFiniteNumber(weather.AirTemperature);
    const windSpeed = toFiniteNumber(weather.WindSpeed);
    const windDir = cleanString(weather.WindDirectionName);
    const precip = cleanString(weather.PrecipitationName);
    if (temp !== null) weatherParts.push(`${temp} °C`);
    if (windSpeed !== null) {
      weatherParts.push(
        windDir ? `Vind ${windSpeed} m/s ${windDir}` : `Vind ${windSpeed} m/s`,
      );
    }
    if (precip) weatherParts.push(precip);
    if (weatherParts.length > 0) {
      details.push({ label: "Vær", value: weatherParts.join(" · ") });
    }
    const comment = cleanString(weather.Comment);
    if (comment) summaryParts.push(comment);
  }

  let generalHeader: string | null = null;
  if (isRecord(reg.GeneralObservation)) {
    generalHeader = cleanString(reg.GeneralObservation.ObsHeader);
    const obsComment =
      cleanString(reg.GeneralObservation.ObsComment) ??
      cleanString(reg.GeneralObservation.Comment);
    if (obsComment) summaryParts.push(obsComment);
  }

  const headline =
    generalHeader ??
    (details[0] ? details[0].value : null) ??
    REGOBS_CATEGORY_META[primaryCategory].label;
  const summary =
    summaryParts.find((part) => part.length > 0) ??
    (details.map((item) => `${item.label}: ${item.value}`).join(" · ") ||
      "Registrert snøobservasjon i Regobs.");

  return { headline, summary, details };
}

/**
 * Normaliserer én Regobs v5-registrering til en GeoJSON Point-feature.
 * Returnerer `null` dersom `RegId` eller gyldige koordinater innenfor bbox mangler.
 */
export function normalizeRegobsRegistration(
  raw: unknown,
  bbox?: BoundingBox,
): RegobsObservationFeature | null {
  if (!isRecord(raw)) return null;

  const regIdRaw = toFiniteNumber(raw.RegId);
  if (regIdRaw === null || regIdRaw <= 0) return null;
  const regId = Math.trunc(regIdRaw);

  const location = isRecord(raw.ObsLocation) ? raw.ObsLocation : null;
  if (!location) return null;

  const lon = toFiniteNumber(location.Longitude);
  const lat = toFiniteNumber(location.Latitude);
  if (lon === null || lat === null) return null;
  if (lon === 0 && lat === 0) return null;
  if (lon < -180 || lon > 180 || lat < -90 || lat > 90) return null;
  if (bbox && !isWithinBbox(lon, lat, bbox)) return null;

  const observedAt = cleanString(raw.DtObsTime) ?? cleanString(raw.DtRegTime);
  if (!observedAt) return null;

  const categories = detectCategories(raw);
  const primaryCategory = categories[0];
  const { headline, summary, details } = extractDetailsAndText(raw, primaryCategory);
  const observer = isRecord(raw.Observer) ? raw.Observer : null;
  const elevationRaw = toFiniteNumber(location.Height);

  const locationName =
    cleanString(location.LocationName) ??
    cleanString(location.Title) ??
    cleanString(location.MunicipalName) ??
    "Ukjent sted";

  return {
    type: "Feature",
    id: regId,
    geometry: {
      type: "Point",
      coordinates: [lon, lat],
    },
    properties: {
      regId,
      observedAt,
      registeredAt: cleanString(raw.DtRegTime),
      locationName,
      municipalName: cleanString(location.MunicipalName),
      elevationM: elevationRaw !== null ? Math.round(elevationRaw) : null,
      forecastRegionName: cleanString(location.ForecastRegionName),
      observerNickName: cleanString(observer?.NickName) ?? "Anonym observatør",
      observerCompetence: cleanString(observer?.CompetenceLevelName),
      observerGroupName: cleanString(raw.ObserverGroupName),
      primaryCategory,
      categories,
      headline,
      summary,
      details,
      attachments: extractAttachments(raw.Attachments),
      regobsUrl: buildRegobsRegistrationUrl(regId),
    },
  };
}

/**
 * Filtrerer normaliserte observasjoner på kategori (matcher både primær og sekundære).
 */
export function filterRegobsFeatures(
  features: readonly RegobsObservationFeature[],
  category: RegobsCategoryFilter,
): RegobsObservationFeature[] {
  if (category === "all") return [...features];
  return features.filter((feature) => feature.properties.categories.includes(category));
}

/**
 * Konverterer råliste fra Regobs API v5 til GeoJSON `FeatureCollection`.
 */
export function normalizeRegobsObservations(
  rawList: unknown,
  options: {
    days: number;
    category?: RegobsCategoryFilter;
    now?: Date;
    stale?: boolean;
    bbox?: BoundingBox;
  },
): RegobsObservationsResponse {
  const {
    days,
    category = "all",
    now = new Date(),
    stale = false,
    bbox = SOGNDAL_BBOX,
  } = options;
  const items = Array.isArray(rawList) ? rawList : [];

  const allFeatures = items
    .map((item) => normalizeRegobsRegistration(item, bbox))
    .filter((feature): feature is RegobsObservationFeature => feature !== null)
    .sort((a, b) => b.properties.observedAt.localeCompare(a.properties.observedAt));

  const filtered = filterRegobsFeatures(allFeatures, category);

  return {
    type: "FeatureCollection",
    features: filtered,
    meta: {
      days,
      category,
      totalCount: allFeatures.length,
      filteredCount: filtered.length,
      fetchedAt: now.toISOString(),
      stale,
      bbox,
      attribution: REGOBS_ATTRIBUTION,
      disclaimer: AVALANCHE_DISCLAIMER,
    },
  };
}

function applyCategoryFilterToResponse(
  base: RegobsObservationsResponse,
  category: RegobsCategoryFilter,
  stale: boolean,
): RegobsObservationsResponse {
  const filtered = filterRegobsFeatures(base.features, category);
  return {
    ...base,
    features: filtered,
    meta: {
      ...base.meta,
      category,
      totalCount: base.meta.totalCount,
      filteredCount: filtered.length,
      stale,
    },
  };
}

export function clearRegobsObservationsCache(): void {
  regobsObservationsCache.clear();
}

/**
 * Henter snøobservasjoner fra Regobs v5 med in-memory cache og stale-fallback.
 * Det ufiltrerte datasettet caches per `days`-vindu slik at kategoribytte bruker varm cache.
 */
export async function fetchRegobsObservations(
  days: number,
  category: RegobsCategoryFilter = "all",
  options?: { fetchImpl?: typeof fetch; now?: Date },
): Promise<{ data: RegobsObservationsResponse; cacheStatus: CacheStatus }> {
  const now = options?.now ?? new Date();
  const fetchImpl = options?.fetchImpl ?? fetch;
  const cacheKey = `sogndal:days:${days}`;

  const cached = regobsObservationsCache.get(cacheKey, now.getTime());
  if (cached && !cached.stale) {
    return {
      data: applyCategoryFilterToResponse(cached.value, category, false),
      cacheStatus: "HIT",
    };
  }

  const searchBody = buildRegobsSearchBody(days, now, SOGNDAL_BBOX);

  try {
    const response = await fetchImpl(`${REGOBS_API_BASE_URL}/Search`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent":
          process.env.MET_USER_AGENT ?? "playground-sogn/0.1 (regobs-proxy)",
      },
      body: JSON.stringify(searchBody),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`Regobs API svarte HTTP ${response.status}`);
    }

    const payload: unknown = await response.json();
    if (!Array.isArray(payload)) {
      throw new Error("Uventet JSON-format fra Regobs API");
    }

    const unfiltered = normalizeRegobsObservations(payload, {
      days,
      category: "all",
      now,
      stale: false,
      bbox: SOGNDAL_BBOX,
    });
    regobsObservationsCache.set(
      cacheKey,
      unfiltered,
      REGOBS_OBSERVATIONS_TTL_MS,
      now.getTime(),
    );

    return {
      data: applyCategoryFilterToResponse(unfiltered, category, false),
      cacheStatus: "MISS",
    };
  } catch (error) {
    if (cached) {
      return {
        data: applyCategoryFilterToResponse(cached.value, category, true),
        cacheStatus: "STALE",
      };
    }
    throw error;
  }
}
