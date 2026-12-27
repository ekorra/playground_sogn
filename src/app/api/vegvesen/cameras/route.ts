import { NextResponse } from "next/server";
import { logUpstreamError } from "@/lib/log";
import {
  fetchVegvesenCameras,
  parseAvailableOnlyParam,
} from "@/lib/vegvesen/cameras";

const VEGVESEN_CAMERAS_CACHE_CONTROL =
  "public, max-age=180, s-maxage=300, stale-while-revalidate=900";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const availableOnly = parseAvailableOnlyParam(searchParams.get("availableOnly"));
  if (availableOnly === null) {
    return NextResponse.json(
      { error: "Ugyldig availableOnly-parameter (støtter true eller false)" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const startedAt = Date.now();
  try {
    const { data, cacheStatus } = await fetchVegvesenCameras(availableOnly);
    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": VEGVESEN_CAMERAS_CACHE_CONTROL,
        "X-Cache": cacheStatus,
      },
    });
  } catch (error) {
    logUpstreamError({
      route: "/api/vegvesen/cameras",
      upstream: "vegvesen_ogc",
      error,
      durationMs: Date.now() - startedAt,
      context: { availableOnly },
    });
    return NextResponse.json(
      { error: "Kunne ikke hente vegkameraer fra Statens vegvesen akkurat nå" },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
