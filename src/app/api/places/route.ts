import { NextResponse } from "next/server";
import { PLACES_ATTRIBUTION } from "@/config/places";
import { logUpstreamError } from "@/lib/log";
import {
  PlacesUpstreamError,
  normalizePlaceQuery,
  searchPlaces,
} from "@/lib/places/search";

const PLACES_CACHE_CONTROL =
  "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const validation = normalizePlaceQuery(searchParams.get("q"));

  if (!validation.ok) {
    return NextResponse.json(
      { error: validation.error },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const startedAt = Date.now();
  try {
    const { data, cacheStatus } = await searchPlaces(
      validation.query,
      validation.normalizedKey,
    );
    const isDegradedOrStale =
      cacheStatus === "STALE" || cacheStatus === "FALLBACK" || cacheStatus === "PARTIAL";

    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": isDegradedOrStale ? "no-store" : PLACES_CACHE_CONTROL,
        "X-Cache": cacheStatus,
      },
    });
  } catch (error) {
    logUpstreamError({
      route: "/api/places",
      upstream: "kartverket_stedsnavn",
      error,
      durationMs: Date.now() - startedAt,
      context: { queryLength: validation.query.length },
    });
    if (error instanceof PlacesUpstreamError) {
      return NextResponse.json(
        {
          error: "Kunne ikke søke i Kartverkets stedsnavn akkurat nå.",
          query: validation.query,
          results: [],
          stale: false,
          degraded: true,
          attribution: PLACES_ATTRIBUTION,
        },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      );
    }

    return NextResponse.json(
      {
        error: "En uventet feil oppstod under stedssøket.",
        query: validation.query,
        results: [],
        stale: false,
        degraded: true,
        attribution: PLACES_ATTRIBUTION,
      },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
