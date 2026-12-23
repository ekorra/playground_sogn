import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/vegvesen/weather/route";
import { SOGNDAL_BBOX } from "@/config/sogndal";
import { VEGVESEN_ATTRIBUTION } from "@/config/vegvesen";
import {
  clearVegvesenWeatherCache,
  vegvesenWeatherCache,
} from "@/lib/vegvesen/weather";
import type { VegvesenWeatherResponse } from "@/types/vegvesen";

const SAMPLE_WEATHER_PAYLOAD = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      geometry: { type: "Point", coordinates: [7.803, 61.503] },
      properties: {
        REFERENCE_ID: "1429901",
        LOCATION_DESCRIPTION: "Rv 55 Turtagrø",
        ROAD_NUMBER: "R55",
        COUNTY: "Vestland",
        MEASUREMENT_TIME: new Date().toISOString(),
        AIR_TEMPERATURE: -3.5,
        ROAD_SURFACE_TEMPERATURE: -5.1,
        WIND_SPEED: 7.4,
        MAXIMUM_WIND_SPEED: 11.2,
        WIND_DIRECTION_BEARING: 270,
        PRECIPITATION_INTENSITY: 1.2,
        PRECIPITATION_TYPE: "snow",
        RELATIVE_HUMIDITY: 92,
        DEW_POINT_TEMPERATURE: -4.6,
        DEPTH_OF_SNOW: 120,
        MINIMUM_VISIBILITY_DISTANCE: 450,
      },
    },
  ],
};

describe("GET /api/vegvesen/weather", () => {
  beforeEach(() => {
    clearVegvesenWeatherCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("fetches WeatherSimple_v2 filtered by SOGNDAL_BBOX on MISS and reuses cache on HIT", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(SAMPLE_WEATHER_PAYLOAD), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const first = await GET();
    expect(first.status).toBe(200);
    expect(first.headers.get("X-Cache")).toBe("MISS");
    expect(first.headers.get("Cache-Control")).toContain("max-age=180");
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const firstUrl = String(fetchSpy.mock.calls[0][0]);
    expect(firstUrl).toContain("datex_3_1%3AWeatherSimple_v2");
    expect(firstUrl).toContain(
      `bbox=${encodeURIComponent(`${SOGNDAL_BBOX.minLon},${SOGNDAL_BBOX.minLat},${SOGNDAL_BBOX.maxLon},${SOGNDAL_BBOX.maxLat}`)}`,
    );

    const firstBody = (await first.json()) as VegvesenWeatherResponse;
    expect(firstBody.type).toBe("FeatureCollection");
    expect(firstBody.meta.totalCount).toBe(1);
    expect(firstBody.features[0].properties.snowDepthMm).toBe(120);
    expect(firstBody.features[0].properties.windDirectionLabel).toBe("V");

    const second = await GET();
    expect(second.status).toBe(200);
    expect(second.headers.get("X-Cache")).toBe("HIT");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("serves stale cache when upstream fails after TTL expires", async () => {
    const seeded: VegvesenWeatherResponse = {
      type: "FeatureCollection",
      features: [],
      meta: {
        totalCount: 0,
        freshCount: 0,
        staleCount: 0,
        fetchedAt: "2026-12-23T08:00:00.000Z",
        stale: false,
        bbox: SOGNDAL_BBOX,
        attribution: VEGVESEN_ATTRIBUTION,
      },
    };
    vegvesenWeatherCache.set("sogndal:weather", seeded, -1, Date.now());
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("network down"));

    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Cache")).toBe("STALE");
    const body = (await res.json()) as VegvesenWeatherResponse;
    expect(body.meta.stale).toBe(true);
  });

  it("returns 502 with no-store when upstream fails and cache is empty", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("server error", { status: 503 }),
    );
    const res = await GET();
    expect(res.status).toBe(502);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });
});
