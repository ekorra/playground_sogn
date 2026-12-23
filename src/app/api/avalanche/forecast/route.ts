import { NextResponse } from "next/server";
import { fetchVarsomForecast, parseRegionId } from "@/lib/avalanche/varsom";

const FORECAST_CACHE_CONTROL =
  "public, max-age=900, s-maxage=1200, stale-while-revalidate=3600";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const regionId = parseRegionId(searchParams.get("regionId"));

  if (regionId === null) {
    return NextResponse.json(
      { error: "Ugyldig regionId (forventer heltall 3001–3099)" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const { data, cacheStatus } = await fetchVarsomForecast(regionId);
    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": FORECAST_CACHE_CONTROL,
        "X-Cache": cacheStatus,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Kunne ikke hente skredvarsel fra Varsom akkurat nå" },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
