import { SOGNDAL_BBOX, isWithinBbox, type BoundingBox } from "@/config/sogndal";
import {
  VEGVESEN_ATTRIBUTION,
  VEGVESEN_CACHE_TTL_MS,
  VEGVESEN_CAMERAS_PAGE_LIMIT,
  VEGVESEN_CAMERA_STALE_AFTER_MS,
  VEGVESEN_CCTV_COLLECTION,
  VEGVESEN_TRAFIKK_URL,
  formatRoadNumber,
} from "@/config/vegvesen";
import type { CacheStatus } from "@/lib/avalanche/varsom";
import { MemoryCache } from "@/lib/cache";
import {
  cleanString,
  computeAgeMinutes,
  extractPointCoordinates,
  fetchOgcFeatureCollection,
  isRecord,
  parseVegvesenTimestamp,
  toExactInteger,
} from "@/lib/vegvesen/ogc";
import type {
  CameraFreshness,
  CameraSource,
  CameraStatus,
  VegvesenCameraFeature,
  VegvesenCamerasResponse,
} from "@/types/vegvesen";

const VEGVESEN_IMAGE_URL_REGEX =
  /^https:\/\/kamera\.atlas\.vegvesen\.no\/api\/images\/[\w-]{1,64}$/;

const STATUS_SORT_RANK: Record<CameraStatus, number> = {
  available: 0,
  unknown: 1,
  unavailable: 2,
};

export const vegvesenCamerasCache = new MemoryCache<VegvesenCamerasResponse>();

export function clearVegvesenCamerasCache(): void {
  vegvesenCamerasCache.clear();
}

/**
 * Validerer `availableOnly`-parameter (`true` | `false`, tom gir `false`).
 */
export function parseAvailableOnlyParam(raw: string | null): boolean | null {
  if (raw === null || raw.trim() === "") {
    return false;
  }
  const normalized = raw.trim().toLowerCase();
  if (normalized === "true") return true;
  if (normalized === "false") return false;
  return null;
}

/**
 * Godtar kun offisielle HTTPS-stillbilde-URL-er fra `kamera.atlas.vegvesen.no`.
 */
export function validateVegvesenImageUrl(value: unknown): string | null {
  const raw = cleanString(value);
  if (!raw) return null;
  return VEGVESEN_IMAGE_URL_REGEX.test(raw) ? raw : null;
}

/**
 * Vurderer ferskhet/tilgjengelighet for et kamera mot `nowMs`.
 */
export function evaluateCameraFreshness(
  status: CameraStatus,
  updatedAt: string | null,
  nowMs: number,
): CameraFreshness {
  if (status === "unavailable") return "unavailable";
  if (status === "unknown") return "unknown";
  if (!updatedAt) return "unknown";

  const parsedMs = Date.parse(updatedAt);
  if (!Number.isFinite(parsedMs)) return "unknown";
  if (nowMs - parsedMs > VEGVESEN_CAMERA_STALE_AFTER_MS) {
    return "stale";
  }
  return "fresh";
}

function resolveCameraStatus(
  rawAvailability: string | null,
  imageUrl: string | null,
  imageFormat: string | null,
  serviceLevel: number | null,
  statusServiceLevel: number | null,
): CameraStatus {
  if (!imageUrl) {
    return "unavailable";
  }

  if (serviceLevel !== null && serviceLevel !== 1) {
    return "unavailable";
  }
  if (statusServiceLevel !== null && statusServiceLevel !== 1) {
    return "unavailable";
  }
  if (imageFormat !== null && imageFormat.toLowerCase() !== "jpeg") {
    return "unavailable";
  }

  if (rawAvailability === null) {
    return "unknown";
  }
  if (rawAvailability === "videoOrImagesAvailable") {
    return "available";
  }
  if (
    rawAvailability.toLowerCase().includes("unavailable") ||
    rawAvailability.toLowerCase().includes("fault")
  ) {
    return "unavailable";
  }

  return "unknown";
}

/**
 * Normaliserer én GeoJSON-feature fra `datex_3_1:CctvSimple_v2` til delt `CameraSource`-format.
 * Returnerer `null` dersom koordinatene mangler eller ligger utenfor bbox.
 */
export function normalizeVegvesenCameraFeature(
  raw: unknown,
  nowMs: number,
  bbox: BoundingBox = SOGNDAL_BBOX,
): VegvesenCameraFeature | null {
  if (!isRecord(raw) || raw.type !== "Feature") return null;
  const props = raw.properties;
  if (!isRecord(props)) return null;

  const coords = extractPointCoordinates(raw.geometry);
  if (!coords || !isWithinBbox(coords.lon, coords.lat, bbox)) {
    return null;
  }

  const cameraId = cleanString(props.CAMERA_ID) ?? cleanString(props.RECORD_ID);
  if (!cameraId) return null;

  const rawAvailability = cleanString(props.STATUS_STILL_IMAGE_AVAILABILITY);
  const imageUrl = validateVegvesenImageUrl(props.STILL_IMAGE_URL);
  const imageFormat = cleanString(props.STILL_IMAGE_FORMAT);
  const serviceLevel = toExactInteger(props.STILL_IMAGE_SERVICE_LEVEL);
  const statusServiceLevel = toExactInteger(props.STATUS_STILL_IMAGE_SERVICE_LEVEL);

  const status = resolveCameraStatus(
    rawAvailability,
    imageUrl,
    imageFormat,
    serviceLevel,
    statusServiceLevel,
  );

  const publicationTime = parseVegvesenTimestamp(props.PUBLICATION_TIME);
  const lastUpdateTime = parseVegvesenTimestamp(props.LAST_UPDATE_TIME);
  const updatedAt = lastUpdateTime ?? publicationTime;
  const freshness = evaluateCameraFreshness(status, updatedAt, nowMs);
  const ageMinutes = computeAgeMinutes(updatedAt, nowMs);

  const roadNumber = cleanString(props.ROAD_NUMBER);
  const name = cleanString(props.DESCRIPTION) ?? `Vegkamera ${cameraId}`;
  const orientation = cleanString(props.ORIENTATION_DESCRIPTION);

  const source: CameraSource = {
    id: cameraId,
    name,
    provider: "vegvesen",
    lat: Math.round(coords.lat * 1e6) / 1e6,
    lon: Math.round(coords.lon * 1e6) / 1e6,
    elevationM: null,
    orientation,
    roadNumber,
    roadLabel: formatRoadNumber(roadNumber),
    imageUrl,
    pageUrl: VEGVESEN_TRAFIKK_URL,
    updatedAt,
    publicationTime,
    status,
    rawAvailability,
    freshness,
    ageMinutes,
    attribution: VEGVESEN_ATTRIBUTION,
    embedAllowed: imageUrl !== null,
  };

  return {
    type: "Feature",
    id: cameraId,
    geometry: {
      type: "Point",
      coordinates: [source.lon, source.lat],
    },
    properties: source,
  };
}

function summarizeCameraFeatures(
  features: readonly VegvesenCameraFeature[],
  availableOnly: boolean,
  fetchedAt: string,
  stale: boolean,
  bbox: BoundingBox,
): VegvesenCamerasResponse {
  let availableCount = 0;
  let unavailableCount = 0;
  let staleCount = 0;

  for (const feature of features) {
    if (feature.properties.status === "available") {
      availableCount += 1;
    } else if (feature.properties.status === "unavailable") {
      unavailableCount += 1;
    }
    if (feature.properties.freshness === "stale") {
      staleCount += 1;
    }
  }

  return {
    type: "FeatureCollection",
    features,
    meta: {
      totalCount: features.length,
      availableCount,
      unavailableCount,
      staleCount,
      availableOnly,
      fetchedAt,
      stale,
      bbox,
      attribution: VEGVESEN_ATTRIBUTION,
    },
  };
}

/**
 * Normaliserer, dedupliserer og sorterer alle kameraer fra OGC-responsen.
 * Beholder alle kameraretninger på samme punkt (`_1`, `_2`, ...).
 */
export function normalizeVegvesenCamerasResponse(
  rawFeatures: readonly unknown[],
  now: Date = new Date(),
  bbox: BoundingBox = SOGNDAL_BBOX,
): VegvesenCamerasResponse {
  const nowMs = now.getTime();
  const byId = new Map<string, VegvesenCameraFeature>();

  for (const rawFeature of rawFeatures) {
    const normalized = normalizeVegvesenCameraFeature(rawFeature, nowMs, bbox);
    if (!normalized) continue;
    if (!byId.has(normalized.id)) {
      byId.set(normalized.id, normalized);
    }
  }

  const sorted = [...byId.values()].sort((a, b) => {
    const statusDiff =
      STATUS_SORT_RANK[a.properties.status] - STATUS_SORT_RANK[b.properties.status];
    if (statusDiff !== 0) return statusDiff;

    const nameDiff = a.properties.name.localeCompare(b.properties.name, "nb-NO");
    if (nameDiff !== 0) return nameDiff;

    const orientDiff = (a.properties.orientation ?? "").localeCompare(
      b.properties.orientation ?? "",
      "nb-NO",
    );
    if (orientDiff !== 0) return orientDiff;

    return a.id.localeCompare(b.id, "nb-NO");
  });

  return summarizeCameraFeatures(sorted, false, now.toISOString(), false, bbox);
}

function refreshAndFilterCameras(
  cached: VegvesenCamerasResponse,
  availableOnly: boolean,
  nowMs: number,
  stale: boolean,
): VegvesenCamerasResponse {
  const refreshed = cached.features.map((feature) => {
    const updatedAt = feature.properties.updatedAt;
    const freshness = evaluateCameraFreshness(
      feature.properties.status,
      updatedAt,
      nowMs,
    );
    const ageMinutes = computeAgeMinutes(updatedAt, nowMs);
    return {
      ...feature,
      properties: {
        ...feature.properties,
        freshness,
        ageMinutes,
      },
    };
  });

  const filtered = availableOnly
    ? refreshed.filter((feature) => feature.properties.status === "available")
    : refreshed;

  return summarizeCameraFeatures(
    filtered,
    availableOnly,
    cached.meta.fetchedAt,
    stale,
    cached.meta.bbox,
  );
}

/**
 * Henter og cacher vegkameraer fra Statens vegvesen (5 min TTL) med stale-fallback.
 */
export async function fetchVegvesenCameras(
  availableOnly: boolean = false,
  now: Date = new Date(),
  bbox: BoundingBox = SOGNDAL_BBOX,
): Promise<{ readonly data: VegvesenCamerasResponse; readonly cacheStatus: CacheStatus }> {
  const nowMs = now.getTime();
  const cacheKey = "sogndal:cameras";
  const cached = vegvesenCamerasCache.get(cacheKey, nowMs);

  if (cached && !cached.stale) {
    return {
      data: refreshAndFilterCameras(cached.value, availableOnly, nowMs, false),
      cacheStatus: "HIT",
    };
  }

  try {
    const rawFeatures = await fetchOgcFeatureCollection(
      VEGVESEN_CCTV_COLLECTION,
      bbox,
      VEGVESEN_CAMERAS_PAGE_LIMIT,
    );
    const normalized = normalizeVegvesenCamerasResponse(rawFeatures, now, bbox);
    vegvesenCamerasCache.set(cacheKey, normalized, VEGVESEN_CACHE_TTL_MS, nowMs);

    return {
      data: refreshAndFilterCameras(normalized, availableOnly, nowMs, false),
      cacheStatus: "MISS",
    };
  } catch (error) {
    if (cached) {
      return {
        data: refreshAndFilterCameras(cached.value, availableOnly, nowMs, true),
        cacheStatus: "STALE",
      };
    }
    throw error;
  }
}
