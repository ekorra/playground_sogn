import { NextResponse } from "next/server";
import { buildForecastCacheControl } from "@/lib/avalanche/validity";
import { fetchVarsomForecast, parseRegionId } from "@/lib/avalanche/varsom";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const regionId = parseRegionId(searchParams.get("regionId"));

  if (regionId === null) {
    return NextResponse.json(
      { error: "Ugyldig regionId (forventer heltall 3001–3099)" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const now = new Date();
  try {
    const { data, cacheStatus } = await fetchVarsomForecast(regionId, { now });
    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": buildForecastCacheControl(now),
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
