import { NextResponse } from "next/server";
import {
  fetchRegobsObservations,
  parseObservationCategory,
  parseObservationsDays,
} from "@/lib/avalanche/regobs";
import { logUpstreamError } from "@/lib/log";

const OBSERVATIONS_CACHE_CONTROL =
  "public, max-age=300, s-maxage=420, stale-while-revalidate=1800";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const days = parseObservationsDays(searchParams.get("days"));
  if (days === null) {
    return NextResponse.json(
      { error: "Ugyldig days-parameter (støtter heltall 1–14)" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const category = parseObservationCategory(searchParams.get("category"));
  if (category === null) {
    return NextResponse.json(
      {
        error:
          "Ugyldig category-parameter (støtter all, avalanche_activity, danger_sign, snow_cover, weather, general)",
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const startedAt = Date.now();
  try {
    const { data, cacheStatus } = await fetchRegobsObservations(days, category);
    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": OBSERVATIONS_CACHE_CONTROL,
        "X-Cache": cacheStatus,
      },
    });
  } catch (error) {
    logUpstreamError({
      route: "/api/avalanche/observations",
      upstream: "regobs",
      error,
      durationMs: Date.now() - startedAt,
      context: { days, category },
    });
    return NextResponse.json(
      { error: "Kunne ikke hente observasjoner fra Regobs akkurat nå" },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
