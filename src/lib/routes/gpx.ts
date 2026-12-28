import {
  ROUTE_MAX_POINTS,
  ROUTE_NAME_MAX_LENGTH,
  normalizeRouteName,
  toRoutePoint,
  type RoutePoint,
} from "@/lib/preferences/routes";
import { simplifyToCount } from "@/lib/routes/simplify";

export const GPX_MAX_BYTES = 2 * 1024 * 1024;
export const GPX_MIME_TYPE = "application/gpx+xml";

export interface RouteContent {
  readonly name: string;
  readonly points: readonly RoutePoint[];
}

export interface GpxRoute extends RouteContent {
  /** Sporet hadde for mange punkter og er forenklet. */
  readonly simplified: boolean;
}

/** Den delen av DOM-en importen bruker, så den kan testes uten nettleser. */
export type ParseXml = (text: string) => Pick<Document, "getElementsByTagNameNS">;

function escapeXml(text: string): string {
  return (
    text
      // Kontrolltegn og løse surrogater er ikke tillatt i XML 1.0.
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|\p{Surrogate}/gu, "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
  );
}

/** GPX 1.1 med ett `<trk>`. */
export function buildGpx({ name, points }: RouteContent): string {
  const lines = points.map(
    ({ lat, lng }) => `      <trkpt lat="${lat.toFixed(5)}" lon="${lng.toFixed(5)}"/>`,
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="Playground Sogn" xmlns="http://www.topografix.com/GPX/1/1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">',
    "  <trk>",
    `    <name>${escapeXml(name)}</name>`,
    "    <trkseg>",
    ...lines,
    "    </trkseg>",
    "  </trk>",
    "</gpx>",
    "",
  ].join("\n");
}

export function gpxFileName(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o")
    .normalize("NFKD")
    .replace(/\p{Mark}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${slug || "rute"}.gpx`;
}

function parseCoordinate(value: string | null): number {
  const text = value?.trim() ?? "";
  return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(text) ? Number(text) : Number.NaN;
}

/** Punktene i rekkefølge uten gjentakelser, eller `null` når et punkt er ugyldig. */
function readPoints(track: Element, tag: "trkpt" | "rtept"): RoutePoint[] | null {
  const points: RoutePoint[] = [];
  for (const element of Array.from(track.getElementsByTagNameNS("*", tag))) {
    const point = toRoutePoint(
      parseCoordinate(element.getAttribute("lat")),
      parseCoordinate(element.getAttribute("lon")),
    );
    if (!point) return null;
    const previous = points.at(-1);
    if (previous?.lat !== point.lat || previous.lng !== point.lng) points.push(point);
  }
  return points;
}

function readName(track: Element): string {
  // Bare sporets eget navn, ikke navn på punktene inni.
  const element = Array.from(track.getElementsByTagNameNS("*", "name")).find(
    (candidate) => candidate.parentNode === track,
  );
  return element?.textContent ?? "";
}

function toName(raw: string): string | null {
  // Kutter på hele tegn, så en emoji ikke deles i to.
  let text = "";
  for (const char of raw.trim().replace(/\s+/g, " ")) {
    if (text.length + char.length > ROUTE_NAME_MAX_LENGTH) break;
    text += char;
  }
  return normalizeRouteName(text);
}

/**
 * Leser `<trk>` og `<rte>` som ruter. `null` betyr at fila er ugyldig eller mangler ruter.
 * Et ugyldig punkt gjør hele fila ugyldig, siden ruta ellers ville endret form i stillhet.
 */
export function parseGpx(
  text: string,
  fileName: string,
  parseXml: ParseXml,
): readonly GpxRoute[] | null {
  // GPX trenger ikke DTD. Avvisning stopper filer som utvider entiteter i det uendelige.
  if (/<!(DOCTYPE|ENTITY)/i.test(text)) return null;
  let tracks: { readonly raw: string; readonly points: RoutePoint[] }[];
  try {
    const doc = parseXml(text.replace(/^\uFEFF/, ""));
    if (doc.getElementsByTagNameNS("*", "parsererror").length > 0) return null;
    if (doc.getElementsByTagNameNS("*", "gpx").length !== 1) return null;
    tracks = [];
    for (const [tag, pointTag] of [
      ["trk", "trkpt"],
      ["rte", "rtept"],
    ] as const) {
      for (const track of Array.from(doc.getElementsByTagNameNS("*", tag))) {
        const points = readPoints(track, pointTag);
        if (!points) return null;
        if (points.length >= 2) tracks.push({ raw: readName(track), points });
      }
    }
  } catch {
    return null;
  }
  if (tracks.length === 0) return null;
  const fallback = toName(fileName.replace(/\.[^.]*$/, "")) ?? "Importert rute";
  return tracks.map(({ raw, points }) => ({
    name: toName(raw) ?? fallback,
    points: simplifyToCount(points, ROUTE_MAX_POINTS),
    simplified: points.length > ROUTE_MAX_POINTS,
  }));
}
