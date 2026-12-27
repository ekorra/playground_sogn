import { NextResponse } from "next/server";
import { SOGNDAL_SKI_SPOTS } from "@/config/ski-spots";
import { logUpstreamError } from "@/lib/log";
import { fetchPointWeatherForecast } from "@/lib/weather/met";
import type { SpotWeather, SpotWeatherResponse } from "@/types/weather";

const SPOTS_WEATHER_CACHE_CONTROL = "public, max-age=300, stale-while-revalidate=1800";
const SPOTS_ATTRIBUTION = "Data fra MET Norway / Yr";

export async function GET() {
  const startedAt = Date.now();
  const results = await Promise.allSettled(
    SOGNDAL_SKI_SPOTS.map((spot) =>
      fetchPointWeatherForecast({
        lat: spot.lat,
        lon: spot.lon,
        altitude: spot.elevationM,
        label: spot.name,
      }),
    ),
  );

  const spots: SpotWeather[] = results.map((result, index) => {
    const spot = SOGNDAL_SKI_SPOTS[index];
    if (result.status === "fulfilled") {
      return {
        spotId: spot.id,
        status: "ok",
        stale: result.value.data.stale,
        days: result.value.data.days.map((day) => day.summary),
      };
    }

    logUpstreamError({
      route: "/api/weather/spots",
      upstream: "met_locationforecast",
      error: result.reason,
      durationMs: Date.now() - startedAt,
      context: { spotId: spot.id },
    });

    return {
      spotId: spot.id,
      status: "error",
      stale: false,
      days: [],
      error: "Kunne ikke hente værvarsel for dette stedet.",
    };
  });

  if (spots.every((spot) => spot.status === "error")) {
    return NextResponse.json(
      { error: "Kunne ikke hente værvarsel fra MET Norway akkurat nå." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }

  const allHit = results.every(
    (result) => result.status === "fulfilled" && result.value.cacheStatus === "HIT",
  );

  const response: SpotWeatherResponse = {
    spots,
    fetchedAt: new Date().toISOString(),
    attribution: SPOTS_ATTRIBUTION,
  };

  return NextResponse.json(response, {
    status: 200,
    headers: {
      "Cache-Control": SPOTS_WEATHER_CACHE_CONTROL,
      "X-Cache": allHit ? "HIT" : "MISS",
    },
  });
}
