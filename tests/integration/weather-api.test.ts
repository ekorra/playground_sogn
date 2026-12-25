import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/weather/route";
import { clearElevationCache } from "@/lib/weather/elevation";
import { clearWeatherCache } from "@/lib/weather/met";

const SAMPLE_MET_RESPONSE = {
  type: "Feature",
  geometry: {
    type: "Point",
    coordinates: [6.993, 61.285, 510],
  },
  properties: {
    meta: { updated_at: "2026-12-23T12:00:00Z" },
    timeseries: [
      {
        time: "2026-12-23T12:00:00Z",
        data: {
          instant: {
            details: {
              air_temperature: -5.4,
              wind_speed: 4.8,
              wind_from_direction: 180,
              wind_speed_of_gust: 8.2,
            },
          },
          next_1_hours: {
            summary: { symbol_code: "snow" },
            details: { precipitation_amount: 1.2 },
          },
        },
      },
      {
        time: "2026-12-23T13:00:00Z",
        data: {
          instant: {
            details: {
              air_temperature: -5.8,
              wind_speed: 5.0,
              wind_from_direction: 190,
            },
          },
          next_1_hours: {
            summary: { symbol_code: "lightsnow" },
            details: { precipitation_amount: 0.5 },
          },
        },
      },
    ],
  },
};

describe("GET /api/weather", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-23T12:00:00Z"));
    clearWeatherCache();
    clearElevationCache();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("returns 400 with Cache-Control: no-store on invalid parameters", async () => {
    const res = await GET(new Request("http://localhost:3000/api/weather?lat=999&lon=7.0"));
    expect(res.status).toBe(400);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("returns 200 with normalized forecast, elevation from Kartverket, and HIT on second call", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.includes("ws.geonorge.no/hoydedata")) {
          return new Response(JSON.stringify({ punkter: [{ z: 620.4 }] }), { status: 200 });
        }
        return new Response(JSON.stringify(SAMPLE_MET_RESPONSE), { status: 200 });
      });

    const first = await GET(
      new Request("http://localhost:3000/api/weather?lat=61.2851&lon=6.9932&label=Hodlekve"),
    );
    expect(first.status).toBe(200);
    expect(first.headers.get("X-Cache")).toBe("MISS");
    expect(first.headers.get("Cache-Control")).toContain("max-age=300");

    const body = await first.json();
    expect(body.location.elevationM).toBe(620);
    expect(body.location.elevationSource).toBe("kartverket");
    expect(body.location.label).toBe("Hodlekve");
    expect(body.current.temperatureC).toBe(-5.4);
    expect(body.current.windGustMs).toBe(8.2);
    expect(body.hourly).toHaveLength(2);
    expect(body.hourly[0].windGustMs).toBe(8.2);
    expect(body.hourly[1].windGustMs).toBeNull();
    expect(body.days).toHaveLength(1);
    expect(body.days[0].date).toBe("2026-12-23");
    expect(body.days[0].summary.precipitationMm).toBe(1.7);
    expect(body.stale).toBe(false);

    const metCallUrl = String(fetchSpy.mock.calls[1]?.[0]);
    expect(metCallUrl).toContain("api.met.no/weatherapi/locationforecast/2.0/complete");
    expect(metCallUrl).not.toContain("/compact");

    const second = await GET(
      new Request("http://localhost:3000/api/weather?lat=61.2852&lon=6.9931&label=Hodlekve"),
    );
    expect(second.status).toBe(200);
    expect(second.headers.get("X-Cache")).toBe("HIT");
    const secondBody = await second.json();
    expect(secondBody.current.windGustMs).toBe(8.2);
    expect(secondBody.hourly[1].windGustMs).toBeNull();
    expect(secondBody.days).toEqual(body.days);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("returns 502 with Cache-Control: no-store when MET fails and cache is empty", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("upstream error", { status: 503 }),
    );

    const res = await GET(
      new Request("http://localhost:3000/api/weather?lat=61.285&lon=6.993&altitude=475"),
    );
    expect(res.status).toBe(502);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });
});
