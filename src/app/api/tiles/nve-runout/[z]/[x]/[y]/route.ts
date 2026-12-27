import { NextResponse } from "next/server";
import { logUpstreamError } from "@/lib/log";
import {
  buildNveRunoutExportUrl,
  isValidTileCoord,
  parseTileSegment,
} from "@/lib/map-tiles";
import { getCachedRunoutTile, setCachedRunoutTile } from "@/lib/tile-cache";

const TILE_CACHE_CONTROL =
  "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800";
const UPSTREAM_TIMEOUT_MS = 10_000;

interface RouteContext {
  params: Promise<{ z: string; x: string; y: string }>;
}

function pngResponse(body: Uint8Array, cacheStatus: "HIT" | "MISS" | "STALE") {
  return new NextResponse(Buffer.from(body), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": TILE_CACHE_CONTROL,
      "X-Tile-Cache": cacheStatus,
    },
  });
}

export async function GET(_request: Request, context: RouteContext) {
  const { z: rawZ, x: rawX, y: rawY } = await context.params;
  const z = parseTileSegment(rawZ);
  const x = parseTileSegment(rawX);
  const y = parseTileSegment(rawY);

  if (!isValidTileCoord(z, x, y)) {
    return NextResponse.json(
      { error: "Ugyldig fliskoordinat (støtter zoom 5–16)" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const cacheKey = `${z}/${x}/${y}`;
  const cached = getCachedRunoutTile(cacheKey);
  if (cached && !cached.stale) {
    return pngResponse(cached.value, "HIT");
  }

  const upstreamUrl = buildNveRunoutExportUrl(z, x, y);
  const startedAt = Date.now();

  try {
    const response = await fetch(upstreamUrl, {
      headers: {
        "User-Agent": process.env.MET_USER_AGENT ?? "playground-sogn/0.1 (map-tile-proxy)",
        Accept: "image/png,image/*;q=0.8",
      },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`Oppstrøms NVE svarte HTTP ${response.status}`);
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.startsWith("image/")) {
      throw new Error(`Uventet Content-Type fra NVE: ${contentType}`);
    }

    const bytes = new Uint8Array(await response.arrayBuffer());
    setCachedRunoutTile(cacheKey, bytes);
    return pngResponse(bytes, "MISS");
  } catch (error) {
    if (cached) {
      return pngResponse(cached.value, "STALE");
    }
    logUpstreamError({
      route: "/api/tiles/nve-runout",
      upstream: "nve_kast",
      error,
      durationMs: Date.now() - startedAt,
      context: { z, x, y },
    });
    return NextResponse.json(
      { error: "Kunne ikke hente utløpsflis fra NVE akkurat nå" },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
