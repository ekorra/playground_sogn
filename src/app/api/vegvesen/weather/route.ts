import { NextResponse } from "next/server";
import { logUpstreamError } from "@/lib/log";
import { fetchVegvesenWeather } from "@/lib/vegvesen/weather";

const VEGVESEN_WEATHER_CACHE_CONTROL =
  "public, max-age=180, s-maxage=300, stale-while-revalidate=900";

export async function GET() {
  const startedAt = Date.now();
  try {
    const { data, cacheStatus } = await fetchVegvesenWeather();
    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": VEGVESEN_WEATHER_CACHE_CONTROL,
        "X-Cache": cacheStatus,
      },
    });
  } catch (error) {
    logUpstreamError({
      route: "/api/vegvesen/weather",
      upstream: "vegvesen_ogc",
      error,
      durationMs: Date.now() - startedAt,
    });
    return NextResponse.json(
      { error: "Kunne ikke hente vegværstasjoner fra Statens vegvesen akkurat nå" },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
