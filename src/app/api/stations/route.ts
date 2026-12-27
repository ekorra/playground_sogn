import { NextResponse } from "next/server";
import { logUpstreamError } from "@/lib/log";
import { fetchFrostStations, parseBboxParam } from "@/lib/weather/frost";

const STATIONS_CACHE_CONTROL = "public, max-age=120, stale-while-revalidate=600";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsedBbox = parseBboxParam(searchParams.get("bbox"));

  if (!parsedBbox.ok) {
    return NextResponse.json(
      { error: parsedBbox.error },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const startedAt = Date.now();
  try {
    const { data, cacheStatus } = await fetchFrostStations(parsedBbox.value);
    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": STATIONS_CACHE_CONTROL,
        "X-Cache": cacheStatus,
      },
    });
  } catch (error) {
    logUpstreamError({
      route: "/api/stations",
      upstream: "met_frost",
      error,
      durationMs: Date.now() - startedAt,
    });
    return NextResponse.json(
      { error: "Kunne ikke hente målestasjoner fra Frost API akkurat nå." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
