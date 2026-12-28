import {
  ROUTE_MAX_POINTS,
  normalizeRouteName,
  toRoutePoint,
  type RoutePoint,
} from "@/lib/preferences/routes";
import type { RouteContent } from "@/lib/routes/gpx";

/** Enkelte apper kutter lengre lenker. */
export const SHARE_LINK_MAX_LENGTH = 2000;
const FORMAT_VERSION = "1";
const SCALE = 1e5;

/**
 * Format 1: navnelengde, navn (UTF-8), antall punkter og så breddegrad og lengdegrad som
 * differanser i 1e-5 grader. Tallene er varint (7 bit per byte). Antallet gjør at en lenke
 * som er kuttet, avvises i stedet for å gi en kortere rute.
 */
function writeVarint(bytes: number[], value: number): void {
  let rest = value;
  while (rest >= 128) {
    bytes.push((rest % 128) | 128);
    rest = Math.floor(rest / 128);
  }
  bytes.push(rest);
}

const zigzag = (value: number) => (value >= 0 ? value * 2 : -value * 2 - 1);
const unzigzag = (value: number) => (value % 2 === 0 ? value / 2 : -(value + 1) / 2);

export function encodeRoute({ name, points }: RouteContent): string {
  const nameBytes = new TextEncoder().encode(name);
  const bytes: number[] = [];
  writeVarint(bytes, nameBytes.length);
  bytes.push(...nameBytes);
  writeVarint(bytes, points.length);
  let lat = 0;
  let lng = 0;
  for (const point of points) {
    const nextLat = Math.round(point.lat * SCALE);
    const nextLng = Math.round(point.lng * SCALE);
    writeVarint(bytes, zigzag(nextLat - lat));
    writeVarint(bytes, zigzag(nextLng - lng));
    lat = nextLat;
    lng = nextLng;
  }
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/** `null` når innholdet er ødelagt. Valideres like strengt som lagrede ruter. */
export function decodeRoute(data: string): RouteContent | null {
  try {
    const binary = atob(data.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    let offset = 0;
    const readVarint = () => {
      let value = 0;
      for (let i = 0; i < 5; i += 1) {
        const byte = bytes[offset];
        if (byte === undefined) break;
        offset += 1;
        value += (byte & 127) * 128 ** i;
        if (byte < 128) return value;
      }
      throw new Error("Ugyldig tall");
    };
    const nameLength = readVarint();
    const nameBytes = bytes.subarray(offset, offset + nameLength);
    offset += nameLength;
    const decoded = new TextDecoder("utf-8", { fatal: true }).decode(nameBytes);
    const name = normalizeRouteName(decoded);
    const count = readVarint();
    if (!name || count < 2 || count > ROUTE_MAX_POINTS) return null;
    const points: RoutePoint[] = [];
    let lat = 0;
    let lng = 0;
    for (let i = 0; i < count; i += 1) {
      lat += unzigzag(readVarint());
      lng += unzigzag(readVarint());
      const point = toRoutePoint(lat / SCALE, lng / SCALE);
      if (!point) return null;
      points.push(point);
    }
    return offset === bytes.length ? { name, points } : null;
  } catch {
    return null;
  }
}

/** Ruta ligger etter `#`, som ikke sendes til serveren. `null` når lenken blir for lang. */
export function buildShareLink(origin: string, route: RouteContent): string | null {
  const link = `${origin}/#rute=${FORMAT_VERSION}.${encodeRoute(route)}`;
  return link.length <= SHARE_LINK_MAX_LENGTH ? link : null;
}

export type SharedRouteResult =
  | { readonly status: "ok"; readonly route: RouteContent }
  | { readonly status: "invalid" | "newer-version" };

/** `null` når adressen ikke inneholder en delt rute. */
export function parseShareHash(hash: string): SharedRouteResult | null {
  if (!hash.startsWith("#rute=")) return null;
  const match = /^#rute=(\d+)\.([A-Za-z0-9_-]+)$/.exec(hash);
  if (!match) return { status: "invalid" };
  if (match[1] !== FORMAT_VERSION) return { status: "newer-version" };
  const route = decodeRoute(match[2]);
  return route ? { status: "ok", route } : { status: "invalid" };
}
