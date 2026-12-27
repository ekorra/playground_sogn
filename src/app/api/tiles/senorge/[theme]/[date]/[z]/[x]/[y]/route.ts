import { NextResponse } from "next/server";
import {
  SNOW_MIN_DATE,
  SNOW_TILE_MAX_ZOOM,
  SNOW_TILE_MIN_ZOOM,
  isSnowLayerTheme,
} from "@/config/snow-layers";
import { logUpstreamError } from "@/lib/log";
import { isValidTileCoord, parseTileSegment } from "@/lib/map-tiles";
import {
  getMaxForecastDate,
  getTodayEuropeOslo,
  isDateInSeNorgeRange,
  isValidIsoDate,
} from "@/lib/snow/dates";
import {
  SENORGE_CURRENT_TILE_TTL_MS,
  SENORGE_HISTORICAL_TILE_TTL_MS,
  buildSeNorgeWmsUrl,
  getCachedSeNorgeTile,
  setCachedSeNorgeTile,
} from "@/lib/snow/wms";

const HISTORICAL_CACHE_CONTROL =
  "public, max-age=43200, s-maxage=43200, stale-while-revalidate=86400";
const CURRENT_CACHE_CONTROL =
  "public, max-age=900, s-maxage=900, stale-while-revalidate=1800";
const UPSTREAM_TIMEOUT_MS = 10_000;

interface RouteContext {
  params: Promise<{ theme: string; date: string; z: string; x: string; y: string }>;
}

function pngResponse(
  body: Uint8Array,
  cacheStatus: "HIT" | "MISS" | "STALE",
  cacheControl: string,
) {
  return new NextResponse(Buffer.from(body), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": cacheControl,
      "X-Tile-Cache": cacheStatus,
    },
  });
}

export async function GET(_request: Request, context: RouteContext) {
  const { theme, date, z: rawZ, x: rawX, y: rawY } = await context.params;

  if (!isSnowLayerTheme(theme)) {
    return NextResponse.json(
      { error: "Ugyldig snøtema (støtter sd eller sdfsw)." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const todayOslo = getTodayEuropeOslo();
  if (!isValidIsoDate(date) || !isDateInSeNorgeRange(date, todayOslo)) {
    return NextResponse.json(
      {
        error: `Ugyldig dato (støtter YYYY-MM-DD fra ${SNOW_MIN_DATE} til ${getMaxForecastDate(todayOslo)}).`,
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const z = parseTileSegment(rawZ);
  const x = parseTileSegment(rawX);
  const y = parseTileSegment(rawY);
  if (!isValidTileCoord(z, x, y, SNOW_TILE_MIN_ZOOM, SNOW_TILE_MAX_ZOOM)) {
    return NextResponse.json(
      {
        error: `Ugyldig fliskoordinat (støtter zoom ${SNOW_TILE_MIN_ZOOM}–${SNOW_TILE_MAX_ZOOM}).`,
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const isHistorical = date < todayOslo;
  const ttlMs = isHistorical
    ? SENORGE_HISTORICAL_TILE_TTL_MS
    : SENORGE_CURRENT_TILE_TTL_MS;
  const cacheControl = isHistorical ? HISTORICAL_CACHE_CONTROL : CURRENT_CACHE_CONTROL;

  const cacheKey = `${theme}/${date}/${z}/${x}/${y}`;
  const cached = getCachedSeNorgeTile(cacheKey);
  if (cached && !cached.stale) {
    return pngResponse(cached.value, "HIT", cacheControl);
  }

  const upstreamUrl = buildSeNorgeWmsUrl(theme, date, z, x, y);
  const startedAt = Date.now();

  try {
    const response = await fetch(upstreamUrl, {
      headers: {
        "User-Agent":
          process.env.MET_USER_AGENT ?? "playground-sogn/0.1 (senorge-wms-proxy)",
        Accept: "image/png,image/*;q=0.8",
      },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`Oppstrøms NVE seNorge WMS svarte HTTP ${response.status}`);
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.startsWith("image/")) {
      throw new Error(`Uventet Content-Type fra NVE seNorge WMS: ${contentType}`);
    }

    const bytes = new Uint8Array(await response.arrayBuffer());
    setCachedSeNorgeTile(cacheKey, bytes, ttlMs);
    return pngResponse(bytes, "MISS", cacheControl);
  } catch (error) {
    if (cached) {
      return pngResponse(cached.value, "STALE", cacheControl);
    }
    logUpstreamError({
      route: "/api/tiles/senorge",
      upstream: "nve_senorge_wms",
      error,
      durationMs: Date.now() - startedAt,
      context: { theme, date, z, x, y },
    });
    return NextResponse.json(
      { error: "Kunne ikke hente snøflis fra NVE seNorge akkurat nå." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
