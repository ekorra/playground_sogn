import { NextResponse } from "next/server";
import { SNOW_NORWAY_BOUNDS } from "@/config/snow-layers";
import { logUpstreamError } from "@/lib/log";
import { getTodayEuropeOslo, validateSnowPeriod } from "@/lib/snow/dates";
import {
  SnowNoGridCellError,
  fetchSnowPoint,
  parseLatLonParam,
} from "@/lib/snow/gts";

const HISTORICAL_CACHE_CONTROL =
  "public, max-age=21600, s-maxage=21600, stale-while-revalidate=43200";
const CURRENT_CACHE_CONTROL =
  "public, max-age=900, s-maxage=900, stale-while-revalidate=1800";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const lat = parseLatLonParam(
    searchParams.get("lat"),
    SNOW_NORWAY_BOUNDS.minLat,
    SNOW_NORWAY_BOUNDS.maxLat,
  );
  if (lat === null) {
    return NextResponse.json(
      {
        error: `Ugyldig lat-parameter (støtter ${SNOW_NORWAY_BOUNDS.minLat}–${SNOW_NORWAY_BOUNDS.maxLat}).`,
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const lon = parseLatLonParam(
    searchParams.get("lon"),
    SNOW_NORWAY_BOUNDS.minLon,
    SNOW_NORWAY_BOUNDS.maxLon,
  );
  if (lon === null) {
    return NextResponse.json(
      {
        error: `Ugyldig lon-parameter (støtter ${SNOW_NORWAY_BOUNDS.minLon}–${SNOW_NORWAY_BOUNDS.maxLon}).`,
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const todayOslo = getTodayEuropeOslo();
  const period = validateSnowPeriod(
    searchParams.get("from"),
    searchParams.get("to"),
    todayOslo,
  );
  if (!period.ok) {
    return NextResponse.json(
      { error: period.error },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const startedAt = Date.now();
  try {
    const { data, cacheStatus, isHistorical } = await fetchSnowPoint(
      lat,
      lon,
      period.from,
      period.to,
      { todayOslo },
    );
    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": isHistorical ? HISTORICAL_CACHE_CONTROL : CURRENT_CACHE_CONTROL,
        "X-Cache": cacheStatus,
      },
    });
  } catch (error) {
    if (error instanceof SnowNoGridCellError) {
      return NextResponse.json(
        {
          error:
            "Ingen snødata for dette punktet (vann eller utenfor NVE-rutenettet). Klikk på land.",
        },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }
    logUpstreamError({
      route: "/api/snow/point",
      upstream: "nve_senorge_gts",
      error,
      durationMs: Date.now() - startedAt,
      context: { from: period.from, to: period.to },
    });
    return NextResponse.json(
      { error: "Kunne ikke hente snødata fra NVE seNorge akkurat nå." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
