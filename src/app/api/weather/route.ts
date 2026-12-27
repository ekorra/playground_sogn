import { NextResponse } from "next/server";
import { logUpstreamError } from "@/lib/log";
import { fetchPointWeatherForecast, parseWeatherQueryParams } from "@/lib/weather/met";

const WEATHER_CACHE_CONTROL = "public, max-age=300, stale-while-revalidate=1800";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsed = parseWeatherQueryParams(searchParams);

  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const startedAt = Date.now();
  try {
    const { data, cacheStatus } = await fetchPointWeatherForecast(parsed.value);
    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": WEATHER_CACHE_CONTROL,
        "X-Cache": cacheStatus,
      },
    });
  } catch (error) {
    logUpstreamError({
      route: "/api/weather",
      upstream: "met_locationforecast",
      error,
      durationMs: Date.now() - startedAt,
    });
    return NextResponse.json(
      { error: "Kunne ikke hente værvarsel fra MET Norway akkurat nå." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
