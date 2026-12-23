import { NextResponse } from "next/server";
import { fetchVegvesenWeather } from "@/lib/vegvesen/weather";

const VEGVESEN_WEATHER_CACHE_CONTROL =
  "public, max-age=180, s-maxage=300, stale-while-revalidate=900";

export async function GET() {
  try {
    const { data, cacheStatus } = await fetchVegvesenWeather();
    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": VEGVESEN_WEATHER_CACHE_CONTROL,
        "X-Cache": cacheStatus,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Kunne ikke hente vegværstasjoner fra Statens vegvesen akkurat nå" },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
