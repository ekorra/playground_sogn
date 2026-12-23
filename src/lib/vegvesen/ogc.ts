import type { BoundingBox } from "@/config/sogndal";
import {
  VEGVESEN_MAX_PAGES,
  VEGVESEN_OGC_BASE_URL,
  VEGVESEN_OGC_ORIGIN,
  VEGVESEN_USER_AGENT_FALLBACK,
} from "@/config/vegvesen";

const UPSTREAM_TIMEOUT_MS = 10_000;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function cleanString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\s+/g, " ").trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  return null;
}

export function toExactInteger(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value)) return value;
  return null;
}

/**
 * Parser ISO-tidsstempel fra DATEX/OGC (støtter også Java ZonedDateTime-suffiks som `[GMT+02:00]`).
 */
export function parseVegvesenTimestamp(value: unknown): string | null {
  const raw = cleanString(value);
  if (!raw) return null;
  const withoutZoneSuffix = raw.replace(/\[[^\]]+\]$/, "").trim();
  if (!withoutZoneSuffix) return null;
  const parsedMs = Date.parse(withoutZoneSuffix);
  if (!Number.isFinite(parsedMs)) return null;
  return new Date(parsedMs).toISOString();
}

/**
 * Beregner alder i hele minutter fra et ISO-tidsstempel mot `nowMs`.
 */
export function computeAgeMinutes(iso: string | null, nowMs: number): number | null {
  if (!iso) return null;
  const parsedMs = Date.parse(iso);
  if (!Number.isFinite(parsedMs)) return null;
  return Math.max(0, Math.floor((nowMs - parsedMs) / 60_000));
}

/**
 * Leser Point-koordinater `[lon, lat]` fra en GeoJSON-geometri.
 */
export function extractPointCoordinates(
  geometry: unknown,
): { readonly lon: number; readonly lat: number } | null {
  if (!isRecord(geometry) || geometry.type !== "Point") return null;
  const coords = geometry.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;
  const lon = toFiniteNumber(coords[0]);
  const lat = toFiniteNumber(coords[1]);
  if (lon === null || lat === null) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { lon, lat };
}

/**
 * Bygger URL for Statens vegvesen OGC API Features med bbox-filter i WGS84 (EPSG:4326).
 */
export function buildOgcItemsUrl(
  collection: string,
  bbox: BoundingBox,
  limit: number,
): string {
  const encodedCollection = encodeURIComponent(collection);
  const url = new URL(`${VEGVESEN_OGC_BASE_URL}/collections/${encodedCollection}/items`);
  url.searchParams.set("f", "application/json");
  url.searchParams.set("limit", String(limit));
  url.searchParams.set(
    "bbox",
    `${bbox.minLon},${bbox.minLat},${bbox.maxLon},${bbox.maxLat}`,
  );
  return url.toString();
}

export function getVegvesenUserAgent(): string {
  const configured = process.env.MET_USER_AGENT?.trim();
  return configured && configured.length > 0 ? configured : VEGVESEN_USER_AGENT_FALLBACK;
}

function findNextPageUrl(links: unknown): string | null {
  if (!Array.isArray(links)) return null;
  for (const link of links) {
    if (!isRecord(link)) continue;
    if (link.rel !== "next") continue;
    const href = cleanString(link.href);
    if (!href) continue;
    try {
      const parsed = new URL(href);
      // Sikkerhetssjekk: følg kun pagineringslenker tilbake til samme OGC-origin
      if (parsed.origin !== VEGVESEN_OGC_ORIGIN) {
        return null;
      }
      return parsed.toString();
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Henter alle GeoJSON-features fra en OGC API Features-kolleksjon med trygg paginering.
 */
export async function fetchOgcFeatureCollection(
  collection: string,
  bbox: BoundingBox,
  limit: number,
): Promise<unknown[]> {
  const allFeatures: unknown[] = [];
  const visitedUrls = new Set<string>();
  let nextUrl: string | null = buildOgcItemsUrl(collection, bbox, limit);

  for (let page = 0; page < VEGVESEN_MAX_PAGES && nextUrl; page += 1) {
    if (visitedUrls.has(nextUrl)) {
      break;
    }
    visitedUrls.add(nextUrl);

    const response = await fetch(nextUrl, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": getVegvesenUserAgent(),
      },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`Statens vegvesen OGC svarte med HTTP ${response.status}`);
    }

    const payload = (await response.json()) as unknown;
    if (!isRecord(payload) || !Array.isArray(payload.features)) {
      throw new Error("Ugyldig GeoJSON-respons fra Statens vegvesen");
    }

    if (payload.features.length === 0) {
      break;
    }

    allFeatures.push(...payload.features);
    nextUrl = findNextPageUrl(payload.links);
  }

  return allFeatures;
}
