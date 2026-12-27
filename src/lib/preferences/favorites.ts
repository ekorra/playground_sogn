import { SOGNDAL_SKI_SPOTS, type SkiSpot } from "@/config/ski-spots";
import { distanceKm } from "@/lib/geo";
import type { PlaceResult } from "@/lib/places/search";

export const FAVORITES_STORAGE_KEY = "playground_sogn:favorites:v1";
export const FAVORITES_MAX_COUNT = 20;
export const FAVORITE_NAME_MAX_LENGTH = 60;
export const FAVORITE_MATCH_RADIUS_M = 150;

const DEFAULT_CREATED_AT = "1970-01-01T00:00:00.000Z";

export type FavoriteSource = "default" | "search" | "map";

export interface FavoritePlace {
  readonly id: string;
  readonly name: string;
  readonly lat: number;
  readonly lng: number;
  readonly elevationM: number | null;
  readonly source: FavoriteSource;
  readonly createdAt: string;
}

export interface FavoritesStoragePayload {
  readonly version: 1;
  readonly items: readonly FavoritePlace[];
  readonly updatedAt: string;
}

export interface FavoriteInput {
  readonly id?: string | null;
  readonly name: string;
  readonly lat: number;
  readonly lng: number;
  readonly elevationM: number | null;
  readonly source: FavoriteSource;
}

export type AddFavoriteResult =
  | { readonly ok: true; readonly item: FavoritePlace; readonly items: readonly FavoritePlace[] }
  | { readonly ok: false; readonly reason: "duplicate" | "limit" | "invalid_name" };

export type ToggleFavoriteOutcome = "added" | "removed" | "limit" | "invalid_name";

export function getDefaultFavorites(): readonly FavoritePlace[] {
  return SOGNDAL_SKI_SPOTS.map((spot) => ({
    id: spot.id,
    name: spot.name,
    lat: spot.lat,
    lng: spot.lon,
    elevationM: spot.elevationM,
    source: "default" as const,
    createdAt: DEFAULT_CREATED_AT,
  }));
}

export function isDefaultSpotId(id: string): boolean {
  return SOGNDAL_SKI_SPOTS.some((spot) => spot.id === id);
}

function isFiniteIn(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

export function normalizeFavoriteName(name: string): string | null {
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (trimmed.length < 1 || trimmed.length > FAVORITE_NAME_MAX_LENGTH) return null;
  return trimmed;
}

function sanitizeItem(raw: unknown): FavoritePlace | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== "string" || r.id.trim() === "") return null;
  if (typeof r.name !== "string") return null;
  const name = normalizeFavoriteName(r.name);
  if (!name) return null;
  if (!isFiniteIn(r.lat, -85, 85) || !isFiniteIn(r.lng, -180, 180)) return null;
  const elevationM =
    typeof r.elevationM === "number" && Number.isFinite(r.elevationM) ? r.elevationM : null;
  const source: FavoriteSource =
    r.source === "default" || r.source === "search" || r.source === "map"
      ? r.source
      : "search";
  const createdAt =
    typeof r.createdAt === "string" && !Number.isNaN(Date.parse(r.createdAt))
      ? r.createdAt
      : DEFAULT_CREATED_AT;
  return { id: r.id, name, lat: r.lat, lng: r.lng, elevationM, source, createdAt };
}

/** Validerer lagret payload. `null` ved feil versjon/format. Ugyldige og dupliserte elementer droppes. */
export function sanitizeFavoritesPayload(raw: unknown): readonly FavoritePlace[] | null {
  if (typeof raw !== "object" || raw === null) return null;
  const payload = raw as Partial<FavoritesStoragePayload>;
  if (payload.version !== 1 || !Array.isArray(payload.items)) return null;
  const seen = new Set<string>();
  const items: FavoritePlace[] = [];
  for (const candidate of payload.items) {
    const item = sanitizeItem(candidate);
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    items.push(item);
    if (items.length >= FAVORITES_MAX_COUNT) break;
  }
  return items;
}

function defaultStorage(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

/** Manglende nøkkel eller korrupt data gir standardsteder; lagret tom liste forblir tom. */
export function loadFavorites(storage?: Pick<Storage, "getItem">): readonly FavoritePlace[] {
  try {
    const target = storage ?? defaultStorage();
    if (!target) return getDefaultFavorites();
    const raw = target.getItem(FAVORITES_STORAGE_KEY);
    if (raw === null) return getDefaultFavorites();
    const items = sanitizeFavoritesPayload(JSON.parse(raw));
    return items ?? getDefaultFavorites();
  } catch {
    return getDefaultFavorites();
  }
}

export function saveFavorites(
  items: readonly FavoritePlace[],
  storage?: Pick<Storage, "setItem">,
  now: Date = new Date(),
): boolean {
  try {
    const target = storage ?? defaultStorage();
    if (!target) return false;
    const payload: FavoritesStoragePayload = {
      version: 1,
      items: items.slice(0, FAVORITES_MAX_COUNT),
      updatedAt: now.toISOString(),
    };
    target.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

/** Treff på lik ID eller koordinater nærmere enn 150 m. */
export function findMatchingFavorite(
  items: readonly FavoritePlace[],
  candidate: { readonly id?: string | null; readonly lat: number; readonly lng: number },
): FavoritePlace | null {
  if (candidate.id) {
    const byId = items.find((item) => item.id === candidate.id);
    if (byId) return byId;
  }
  for (const item of items) {
    const meters = distanceKm(item.lat, item.lng, candidate.lat, candidate.lng) * 1000;
    if (meters < FAVORITE_MATCH_RADIUS_M) return item;
  }
  return null;
}

function generateId(input: FavoriteInput, now: Date): string {
  const slug = input.name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24);
  return `fav:${slug || "sted"}-${now.getTime().toString(36)}-${Math.abs(
    Math.round(input.lat * 1e4) ^ Math.round(input.lng * 1e4),
  ).toString(36)}`;
}

export function addToFavorites(
  items: readonly FavoritePlace[],
  input: FavoriteInput,
  now: Date = new Date(),
): AddFavoriteResult {
  const name = normalizeFavoriteName(input.name);
  if (!name) return { ok: false, reason: "invalid_name" };
  if (!isFiniteIn(input.lat, -85, 85) || !isFiniteIn(input.lng, -180, 180)) {
    return { ok: false, reason: "invalid_name" };
  }
  if (findMatchingFavorite(items, input)) return { ok: false, reason: "duplicate" };
  if (items.length >= FAVORITES_MAX_COUNT) return { ok: false, reason: "limit" };
  const item: FavoritePlace = {
    id: input.id?.trim() ? input.id : generateId(input, now),
    name,
    lat: input.lat,
    lng: input.lng,
    elevationM: input.elevationM,
    source: input.source,
    createdAt: now.toISOString(),
  };
  return { ok: true, item, items: [...items, item] };
}

export function removeFromFavorites(
  items: readonly FavoritePlace[],
  id: string,
): readonly FavoritePlace[] {
  return items.filter((item) => item.id !== id);
}

/** Legger til manglende standardsteder (opptil maks antall) uten å fjerne egne favoritter. */
export function restoreDefaultFavorites(
  items: readonly FavoritePlace[],
): readonly FavoritePlace[] {
  const result = [...items];
  for (const def of getDefaultFavorites()) {
    if (result.length >= FAVORITES_MAX_COUNT) break;
    if (!findMatchingFavorite(result, def)) result.push(def);
  }
  return result;
}

export function hasMissingDefaultFavorites(items: readonly FavoritePlace[]): boolean {
  return getDefaultFavorites().some((def) => !findMatchingFavorite(items, def));
}

export function isCustomizedFavorites(items: readonly FavoritePlace[]): boolean {
  const defaults = getDefaultFavorites();
  return (
    items.length !== defaults.length ||
    defaults.some((def) => !items.some((item) => item.id === def.id))
  );
}

/** Høyest først (`null` nederst), deretter alfabetisk på norsk. */
export function sortFavorites(items: readonly FavoritePlace[]): readonly FavoritePlace[] {
  return [...items].sort((a, b) => {
    const ae = a.elevationM;
    const be = b.elevationM;
    if (ae !== be) {
      if (ae === null) return 1;
      if (be === null) return -1;
      return be - ae;
    }
    return a.name.localeCompare(b.name, "nb");
  });
}

export function favoriteToPlaceResult(favorite: FavoritePlace): PlaceResult {
  return {
    id: isDefaultSpotId(favorite.id) ? `spot:${favorite.id}` : favorite.id,
    name: favorite.name,
    type: "Favoritt",
    municipality: null,
    lat: favorite.lat,
    lon: favorite.lng,
    elevationM: favorite.elevationM,
  };
}

/** Rad-modell for Favoritter-listen (kan mangle kjent høyde). */
export interface FavoriteSpot extends Omit<SkiSpot, "elevationM" | "sourceNote"> {
  readonly elevationM: number | null;
}

export function favoriteToSpot(favorite: FavoritePlace): FavoriteSpot {
  const known = SOGNDAL_SKI_SPOTS.find((spot) => spot.id === favorite.id);
  return {
    id: favorite.id,
    name: favorite.name,
    area: known?.area ?? "Favoritt",
    lat: favorite.lat,
    lon: favorite.lng,
    elevationM: favorite.elevationM,
  };
}
