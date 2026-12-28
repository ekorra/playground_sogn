import { distanceKm } from "@/lib/geo";

export const ROUTES_STORAGE_KEY = "playground_sogn:routes:v1";
export const ROUTES_BACKUP_KEY = "playground_sogn:routes:v1:backup";
export const ROUTE_DRAFT_STORAGE_KEY = "playground_sogn:route-draft:v1";
export const ROUTES_MAX_COUNT = 50;
export const ROUTE_MAX_POINTS = 500;
export const ROUTE_NAME_MAX_LENGTH = 60;

export interface RoutePoint {
  readonly lat: number;
  readonly lng: number;
}

export interface SavedRoute {
  readonly id: string;
  readonly name: string;
  readonly points: readonly RoutePoint[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface RoutesStoragePayload {
  readonly version: 1;
  readonly items: readonly SavedRoute[];
  readonly updatedAt: string;
}

export interface RouteDraft {
  /** ID-en til ruta som redigeres, eller `null` for en ny rute. */
  readonly editingId: string | null;
  readonly name: string;
  readonly points: readonly RoutePoint[];
}

type ReadStorage = Pick<Storage, "getItem">;
type ReadWriteStorage = Pick<Storage, "getItem" | "setItem">;

function isFiniteIn(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

/** Fem desimaler er omtrent 1 m. `null` ved ugyldig posisjon. */
export function toRoutePoint(lat: unknown, lng: unknown): RoutePoint | null {
  if (!isFiniteIn(lat, -85, 85) || !isFiniteIn(lng, -180, 180)) return null;
  return { lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(lng * 1e5) / 1e5 };
}

export function normalizeRouteName(name: string): string | null {
  const trimmed = name.trim().replace(/\s+/g, " ");
  return trimmed.length >= 1 && trimmed.length <= ROUTE_NAME_MAX_LENGTH ? trimmed : null;
}

function sanitizePoints(raw: unknown, min: number): readonly RoutePoint[] | null {
  if (!Array.isArray(raw) || raw.length < min || raw.length > ROUTE_MAX_POINTS) return null;
  const points: RoutePoint[] = [];
  for (const candidate of raw) {
    const { lat, lng } = (candidate ?? {}) as { lat?: unknown; lng?: unknown };
    const point = toRoutePoint(lat, lng);
    // Et manglende punkt endrer ruta, så hele ruta regnes som ugyldig.
    if (!point) return null;
    points.push(point);
  }
  return points;
}

function sanitizeRoute(raw: unknown): SavedRoute | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== "string" || r.id.trim() === "" || typeof r.name !== "string") return null;
  const name = normalizeRouteName(r.name);
  const points = sanitizePoints(r.points, 2);
  if (!name || !points || !isIsoDate(r.createdAt) || !isIsoDate(r.updatedAt)) return null;
  return { id: r.id, name, points, createdAt: r.createdAt, updatedAt: r.updatedAt };
}

export interface RoutesReadResult {
  readonly items: readonly SavedRoute[];
  /** Råteksten når noe ikke kunne leses og må sikkerhetskopieres før neste skriving. */
  readonly damagedRaw: string | null;
}

export function parseRoutes(raw: string | null): RoutesReadResult {
  if (raw === null) return { items: [], damagedRaw: null };
  let payload: Partial<RoutesStoragePayload> | null;
  try {
    payload = JSON.parse(raw) as Partial<RoutesStoragePayload> | null;
  } catch {
    return { items: [], damagedRaw: raw };
  }
  if (payload?.version !== 1 || !Array.isArray(payload.items)) {
    return { items: [], damagedRaw: raw };
  }
  const seen = new Set<string>();
  const items: SavedRoute[] = [];
  for (const candidate of payload.items) {
    const route = sanitizeRoute(candidate);
    if (!route || seen.has(route.id) || items.length >= ROUTES_MAX_COUNT) continue;
    seen.add(route.id);
    items.push(route);
  }
  return { items, damagedRaw: items.length === payload.items.length ? null : raw };
}

export function loadRoutes(storage: ReadStorage): RoutesReadResult {
  try {
    return parseRoutes(storage.getItem(ROUTES_STORAGE_KEY));
  } catch {
    return { items: [], damagedRaw: null };
  }
}

export type RoutesWriteResult =
  | { readonly ok: true; readonly items: readonly SavedRoute[] }
  | { readonly ok: false; readonly reason: "storage" | "limit" };

/** Overskriver aldri en tidligere sikkerhetskopi med annet innhold. */
function backupDamagedRoutes(storage: ReadWriteStorage, raw: string, now: Date): void {
  const existing = storage.getItem(ROUTES_BACKUP_KEY);
  if (existing === raw) return;
  storage.setItem(
    existing === null ? ROUTES_BACKUP_KEY : `${ROUTES_BACKUP_KEY}:${now.getTime()}`,
    raw,
  );
}

/**
 * Leser lageret på nytt, endrer og skriver. Slik fjerner ikke en gammel fane ruter som er
 * lagret i en annen. Feiler sikkerhetskopien, skrives ingenting.
 */
export function updateRoutes(
  storage: ReadWriteStorage,
  update: (items: readonly SavedRoute[]) => readonly SavedRoute[],
  now: Date = new Date(),
): RoutesWriteResult {
  try {
    const { items, damagedRaw } = parseRoutes(storage.getItem(ROUTES_STORAGE_KEY));
    const next = update(items);
    if (next.length > ROUTES_MAX_COUNT) return { ok: false, reason: "limit" };
    if (damagedRaw !== null) backupDamagedRoutes(storage, damagedRaw, now);
    const payload: RoutesStoragePayload = {
      version: 1,
      items: next,
      updatedAt: now.toISOString(),
    };
    storage.setItem(ROUTES_STORAGE_KEY, JSON.stringify(payload));
    return { ok: true, items: next };
  } catch {
    return { ok: false, reason: "storage" };
  }
}

export function upsertRoute(
  items: readonly SavedRoute[],
  route: SavedRoute,
): readonly SavedRoute[] {
  return items.some((item) => item.id === route.id)
    ? items.map((item) => (item.id === route.id ? route : item))
    : [...items, route];
}

/** Sist endret øverst. */
export function sortRoutes(items: readonly SavedRoute[]): readonly SavedRoute[] {
  return [...items].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

export function createRouteId(): string {
  const uuid =
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return `route:${uuid}`;
}

export function routeLengthKm(points: readonly RoutePoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += distanceKm(points[i - 1].lat, points[i - 1].lng, points[i].lat, points[i].lng);
  }
  return total;
}

export function loadRouteDraft(storage: ReadStorage): RouteDraft | null {
  try {
    const raw: unknown = JSON.parse(storage.getItem(ROUTE_DRAFT_STORAGE_KEY) ?? "null");
    if (typeof raw !== "object" || raw === null) return null;
    const r = raw as Record<string, unknown>;
    const points = sanitizePoints(r.points, 1);
    if (r.version !== 1 || !points) return null;
    return {
      editingId: typeof r.editingId === "string" && r.editingId ? r.editingId : null,
      name: typeof r.name === "string" ? r.name.slice(0, ROUTE_NAME_MAX_LENGTH) : "",
      points,
    };
  } catch {
    return null;
  }
}

export function saveRouteDraft(
  storage: Pick<Storage, "setItem" | "removeItem">,
  draft: RouteDraft | null,
): boolean {
  try {
    if (!draft || draft.points.length === 0) {
      storage.removeItem(ROUTE_DRAFT_STORAGE_KEY);
    } else {
      storage.setItem(ROUTE_DRAFT_STORAGE_KEY, JSON.stringify({ version: 1, ...draft }));
    }
    return true;
  } catch {
    return false;
  }
}
