import { SOGNDAL_CENTER } from "@/config/sogndal";
import { distanceKm } from "@/lib/geo";
import type { MapViewState } from "@/lib/map-url";

export const LAST_POSITION_STORAGE_KEY = "playground_sogn:last-position:v1";
export const GPS_GRANTED_STORAGE_KEY = "playground_sogn:gps-granted:v1";

export const STARTUP_GPS_MIN_DIFF_METERS = 500;
export const STARTUP_GPS_TIMEOUT_MS = 4_000;
export const STARTUP_GPS_MAX_AGE_MS = 60_000;
export const STARTUP_GPS_MIN_ZOOM = 12;

export interface LastMapPosition {
  readonly version: 1;
  readonly lat: number;
  readonly lng: number;
  readonly zoom: number;
  readonly updatedAt: string;
}

function inRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

function defaultStorage(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadLastMapPosition(
  storage?: Pick<Storage, "getItem">,
): LastMapPosition | null {
  try {
    const target = storage ?? defaultStorage();
    if (!target) return null;
    const raw = target.getItem(LAST_POSITION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LastMapPosition> | null;
    if (!parsed || typeof parsed !== "object" || parsed.version !== 1) return null;
    if (
      !inRange(parsed.lat, -85, 85) ||
      !inRange(parsed.lng, -180, 180) ||
      !inRange(parsed.zoom, 3, 18)
    ) {
      return null;
    }
    return {
      version: 1,
      lat: parsed.lat,
      lng: parsed.lng,
      zoom: parsed.zoom,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : "",
    };
  } catch {
    return null;
  }
}

const round = (value: number, decimals: number): number => {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
};

export function saveLastMapPosition(
  pos: { readonly lat: number; readonly lng: number; readonly zoom: number },
  storage?: Pick<Storage, "setItem">,
  now: Date = new Date(),
): boolean {
  try {
    if (
      !inRange(pos.lat, -85, 85) ||
      !inRange(pos.lng, -180, 180) ||
      !inRange(pos.zoom, 3, 18)
    ) {
      return false;
    }
    const target = storage ?? defaultStorage();
    if (!target) return false;
    const entry: LastMapPosition = {
      version: 1,
      lat: round(pos.lat, 5),
      lng: round(pos.lng, 5),
      zoom: round(pos.zoom, 2),
      updatedAt: now.toISOString(),
    };
    target.setItem(LAST_POSITION_STORAGE_KEY, JSON.stringify(entry));
    return true;
  } catch {
    return false;
  }
}

/** `true` når URL-en eksplisitt oppgir `lat`, `lng` eller `z` (delt lenke vinner alltid). */
export function hasExplicitUrlPosition(search: string | URLSearchParams): boolean {
  const params = typeof search === "string" ? new URLSearchParams(search) : search;
  return params.has("lat") || params.has("lng") || params.has("z");
}

/**
 * Velger startutsnitt: URL-posisjon vinner; ellers sist lagrede posisjon;
 * ellers uendret (`SOGNDAL_CENTER` via standard view state).
 */
export function applyLastPositionToViewState(
  viewState: MapViewState,
  search: string | URLSearchParams,
  last: LastMapPosition | null,
): MapViewState {
  if (hasExplicitUrlPosition(search) || !last) return viewState;
  return { ...viewState, lat: last.lat, lng: last.lng, zoom: last.zoom };
}

export function getDefaultStartPosition() {
  return { lat: SOGNDAL_CENTER.lat, lng: SOGNDAL_CENTER.lng, zoom: SOGNDAL_CENTER.zoom };
}

export function shouldFlyToStartupGps(params: {
  readonly lastPosition: Pick<LastMapPosition, "lat" | "lng"> | null;
  readonly gpsLat: number;
  readonly gpsLng: number;
  readonly minDiffMeters?: number;
}): boolean {
  if (!Number.isFinite(params.gpsLat) || !Number.isFinite(params.gpsLng)) return false;
  if (!params.lastPosition) return true;
  const meters =
    distanceKm(
      params.lastPosition.lat,
      params.lastPosition.lng,
      params.gpsLat,
      params.gpsLng,
    ) * 1000;
  return meters > (params.minDiffMeters ?? STARTUP_GPS_MIN_DIFF_METERS);
}

export function setGpsGrantedFlag(granted: boolean, storage?: Pick<Storage, "setItem" | "removeItem">): void {
  try {
    const target = storage ?? defaultStorage();
    if (!target) return;
    if (granted) target.setItem(GPS_GRANTED_STORAGE_KEY, "1");
    else target.removeItem(GPS_GRANTED_STORAGE_KEY);
  } catch {
    // ignorer utilgjengelig localStorage
  }
}

export function hasGpsGrantedFlag(storage?: Pick<Storage, "getItem">): boolean {
  try {
    const target = storage ?? defaultStorage();
    return target?.getItem(GPS_GRANTED_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Sjekker uten å trigge popup om GPS-tillatelse allerede er gitt. Bruker
 * Permissions API; faller tilbake til lokalt opt-in-flagg når API-et mangler.
 */
export async function isGpsPermissionAlreadyGranted(): Promise<boolean> {
  try {
    if (typeof navigator === "undefined") return false;
    if (navigator.permissions?.query) {
      const status = await navigator.permissions.query({ name: "geolocation" });
      return status.state === "granted";
    }
  } catch {
    // faller tilbake til flagget
  }
  return hasGpsGrantedFlag();
}

/**
 * Samler alle betingelser for å flytte kartet til oppstarts-GPS: avbrutt hvis
 * komponenten er avmontert eller brukeren allerede har flyttet kartet manuelt.
 */
export function shouldApplyStartupGpsFix(params: {
  readonly cancelled: boolean;
  readonly userInteracted: boolean;
  readonly lastPosition: Pick<LastMapPosition, "lat" | "lng"> | null;
  readonly gpsLat: number;
  readonly gpsLng: number;
}): boolean {
  if (params.cancelled || params.userInteracted) return false;
  return shouldFlyToStartupGps({
    lastPosition: params.lastPosition,
    gpsLat: params.gpsLat,
    gpsLng: params.gpsLng,
  });
}
