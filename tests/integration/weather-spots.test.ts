import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/weather/spots/route";
import { SOGNDAL_SKI_SPOTS } from "@/config/ski-spots";
import { clearElevationCache } from "@/lib/weather/elevation";
import { clearWeatherCache, fetchPointWeatherForecast } from "@/lib/weather/met";
import type { SpotWeatherResponse } from "@/types/weather";

function makeSpotMetPayload(tempC: number) {
  return {
    type: "Feature",
    geometry: {
      type: "Point",
      coordinates: [6.993, 61.285, 500],
    },
    properties: {
      meta: { updated_at: "2026-12-25T09:00:00Z" },
      timeseries: [
        {
          time: "2026-12-25T11:00:00Z",
          data: {
            instant: {
              details: {
                air_temperature: tempC,
                wind_speed: 4.5,
                wind_from_direction: 220,
                wind_speed_of_gust: 8.1,
              },
            },
            next_6_hours: {
              summary: { symbol_code: "lightsnow" },
              details: { precipitation_amount: 1.2 },
            },
          },
        },
        {
          time: "2026-12-25T17:00:00Z",
          data: {
            instant: {
              details: {
                air_temperature: tempC - 1,
                wind_speed: 5.0,
                wind_from_direction: 230,
              },
            },
            next_6_hours: {
              summary: { symbol_code: "cloudy" },
              details: { precipitation_amount: 0 },
            },
          },
        },
      ],
    },
  };
}

describe("GET /api/weather/spots", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-25T10:00:00Z"));
    clearWeatherCache();
    clearElevationCache();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("returns all spots in config order and serves HIT on second call with no extra MET fetches", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      expect(url).toContain("api.met.no/weatherapi/locationforecast/2.0/complete");
      expect(url).not.toContain("ws.geonorge.no/hoydedata");
      const parsedUrl = new URL(url);
      const altitude = Number(parsedUrl.searchParams.get("altitude") ?? "0");
      return new Response(JSON.stringify(makeSpotMetPayload(-altitude / 100)), {
        status: 200,
      });
    });

    const first = await GET();
    expect(first.status).toBe(200);
    expect(first.headers.get("X-Cache")).toBe("MISS");
    expect(first.headers.get("Cache-Control")).toBe(
      "public, max-age=300, stale-while-revalidate=1800",
    );
    expect(fetchSpy).toHaveBeenCalledTimes(SOGNDAL_SKI_SPOTS.length);

    const body = (await first.json()) as SpotWeatherResponse;
    expect(body.attribution).toBe("Data fra MET Norway / Yr");
    expect(body.spots.map((spot) => spot.spotId)).toEqual(
      SOGNDAL_SKI_SPOTS.map((spot) => spot.id),
    );
    expect(body.spots.every((spot) => spot.status === "ok" && !spot.stale)).toBe(true);
    expect(body.spots[0].days).toHaveLength(1);
    expect(body.spots[0].days[0].date).toBe("2026-12-25");
    expect(body.spots[0].days[0].precipitationMm).toBe(1.2);
    expect(body.spots[0].days[0].gustMaxMs).toBe(8.1);

    // Andre kall innenfor 30 min -> HIT uten nye MET-kall
    const second = await GET();
    expect(second.status).toBe(200);
    expect(second.headers.get("X-Cache")).toBe("HIT");
    expect(fetchSpy).toHaveBeenCalledTimes(SOGNDAL_SKI_SPOTS.length);
  });

  it("tolerates single-spot failures and returns 200 with per-spot error info", async () => {
    const togga = SOGNDAL_SKI_SPOTS.find((spot) => spot.id === "togga");
    expect(togga).toBeDefined();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.searchParams.get("altitude") === String(togga?.elevationM)) {
        return new Response("upstream error", { status: 503 });
      }
      return new Response(JSON.stringify(makeSpotMetPayload(-4.0)), { status: 200 });
    });

    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Cache")).toBe("MISS");

    const body = (await res.json()) as SpotWeatherResponse;
    expect(body.spots).toHaveLength(SOGNDAL_SKI_SPOTS.length);

    const toggaResult = body.spots.find((spot) => spot.spotId === "togga");
    expect(toggaResult).toEqual({
      spotId: "togga",
      status: "error",
      stale: false,
      days: [],
      error: "Kunne ikke hente værvarsel for dette stedet.",
    });

    const okSpots = body.spots.filter((spot) => spot.spotId !== "togga");
    expect(okSpots).toHaveLength(SOGNDAL_SKI_SPOTS.length - 1);
    expect(okSpots.every((spot) => spot.status === "ok" && spot.days.length === 1)).toBe(true);
  });

  it("returns 502 with Cache-Control: no-store when all spots fail", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("upstream error", { status: 503 }),
    );

    const res = await GET();
    expect(res.status).toBe(502);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("reuses warm entries cached by /api/weather", async () => {
    const hodlekve = SOGNDAL_SKI_SPOTS[0];
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      return new Response(JSON.stringify(makeSpotMetPayload(-3.5)), { status: 200 });
    });

    await fetchPointWeatherForecast({
      lat: hodlekve.lat,
      lon: hodlekve.lon,
      altitude: hodlekve.elevationM,
      label: hodlekve.name,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Cache")).toBe("MISS");
    // Bare de 6 gjenværende stedene hentes fra MET
    expect(fetchSpy).toHaveBeenCalledTimes(SOGNDAL_SKI_SPOTS.length);
  });
});
