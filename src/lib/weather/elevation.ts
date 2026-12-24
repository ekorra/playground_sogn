import { MemoryCache } from "@/lib/cache";

const KARTVERKET_ELEVATION_URL = "https://ws.geonorge.no/hoydedata/v1/punkt";
const ELEVATION_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 timer
const ELEVATION_TIMEOUT_MS = 2500;

interface KartverketPunktResponse {
  punkter?: Array<{
    z?: number | null;
  }>;
}

const elevationCache = new MemoryCache<number | null>();

export function clearElevationCache(): void {
  elevationCache.clear();
}

/**
 * Slår opp terrenghøyde (NN2000, meter over havet) fra Kartverket Høydedata API.
 * Returnerer `null` ved nettverksfeil, timeout (2.5 s) eller manglende verdi
 * slik at værkall kan falle sømløst tilbake til METs modellhøyde.
 */
export async function fetchKartverketElevation(
  lat: number,
  lon: number,
  fetchFn: typeof fetch = fetch,
  now: number = Date.now(),
): Promise<number | null> {
  const roundedLat = lat.toFixed(3);
  const roundedLon = lon.toFixed(3);
  const cacheKey = `${roundedLat},${roundedLon}`;

  const cached = elevationCache.get(cacheKey, now);
  if (cached && !cached.stale) {
    return cached.value;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), ELEVATION_TIMEOUT_MS);

  try {
    const url = `${KARTVERKET_ELEVATION_URL}?nord=${roundedLat}&ost=${roundedLon}&koordsys=4258`;
    const response = await fetchFn(url, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });

    if (!response.ok) {
      return cached ? cached.value : null;
    }

    const payload = (await response.json()) as KartverketPunktResponse;
    const rawZ = payload.punkter?.[0]?.z;

    if (typeof rawZ !== "number" || !Number.isFinite(rawZ)) {
      elevationCache.set(cacheKey, null, ELEVATION_CACHE_TTL_MS, now);
      return null;
    }

    const clamped = Math.max(0, Math.round(rawZ));
    elevationCache.set(cacheKey, clamped, ELEVATION_CACHE_TTL_MS, now);
    return clamped;
  } catch {
    return cached ? cached.value : null;
  } finally {
    clearTimeout(timeoutId);
  }
}
