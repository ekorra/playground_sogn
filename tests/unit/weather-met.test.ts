import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearElevationCache } from "@/lib/weather/elevation";
import {
  DEFAULT_MET_USER_AGENT,
  MET_MIN_CACHE_TTL_MS,
  clearWeatherCache,
  computeCacheTtlMs,
  fetchPointWeatherForecast,
  parseWeatherQueryParams,
  resolveMetUserAgent,
} from "@/lib/weather/met";

function makeMetPayload(modelElevationM = 512) {
  return {
    type: "Feature",
    geometry: {
      type: "Point",
      coordinates: [6.993, 61.285, modelElevationM],
    },
    properties: {
      meta: {
        updated_at: "2026-12-23T12:00:00Z",
      },
      timeseries: Array.from({ length: 30 }, (_, index) => ({
        time: new Date(Date.UTC(2026, 11, 23, 12 + index, 0, 0)).toISOString(),
        data: {
          instant: {
            details: {
              air_temperature: -4.5 + index * 0.2,
              wind_speed: 5.2,
              wind_from_direction: 225,
              wind_speed_of_gust: 9.1,
            },
          },
          next_1_hours: {
            summary: { symbol_code: "lightsnow" },
            details: { precipitation_amount: 0.6 },
          },
          next_6_hours: {
            summary: { symbol_code: "snow" },
            details: { precipitation_amount: 2.4 },
          },
        },
      })),
    },
  };
}

describe("MET weather client", () => {
  beforeEach(() => {
    clearWeatherCache();
    clearElevationCache();
  });

  it("enforces descriptive User-Agent and rejects generic browser/curl strings", () => {
    expect(resolveMetUserAgent("my-ski-app/1.0 (dev@example.no)")).toBe(
      "my-ski-app/1.0 (dev@example.no)",
    );
    expect(resolveMetUserAgent("")).toBe(DEFAULT_MET_USER_AGENT);
    expect(resolveMetUserAgent(undefined)).toBe(DEFAULT_MET_USER_AGENT);
    expect(resolveMetUserAgent("Mozilla/5.0 Chrome/120")).toBe(DEFAULT_MET_USER_AGENT);
    expect(resolveMetUserAgent("curl/8.5.0")).toBe(DEFAULT_MET_USER_AGENT);
  });

  it("validates and rounds query parameters", () => {
    const valid = parseWeatherQueryParams(
      new URLSearchParams("lat=61.285432&lon=6.99321&altitude=475&label=Hodlekve"),
    );
    expect(valid).toEqual({
      ok: true,
      value: { lat: 61.285, lon: 6.993, altitude: 475, label: "Hodlekve" },
    });

    expect(parseWeatherQueryParams(new URLSearchParams("lat=61.2")).ok).toBe(false);
    expect(parseWeatherQueryParams(new URLSearchParams("lat=99&lon=7")).ok).toBe(false);
    expect(parseWeatherQueryParams(new URLSearchParams("lat=61&lon=200")).ok).toBe(false);
    expect(
      parseWeatherQueryParams(new URLSearchParams("lat=61&lon=7&altitude=3500")).ok,
    ).toBe(false);
    expect(
      parseWeatherQueryParams(new URLSearchParams("lat=61&lon=7&altitude=475.5")).ok,
    ).toBe(false);
    expect(
      parseWeatherQueryParams(
        new URLSearchParams(`lat=61&lon=7&label=${"a".repeat(81)}`),
      ).ok,
    ).toBe(false);
  });

  it("respects minimum 30 min cache TTL and longer upstream Expires headers", () => {
    const now = Date.UTC(2026, 11, 23, 12, 0, 0);
    expect(computeCacheTtlMs(null, now)).toBe(MET_MIN_CACHE_TTL_MS);

    const shortExpires = new Date(now + 5 * 60 * 1000).toUTCString();
    expect(computeCacheTtlMs(shortExpires, now)).toBe(MET_MIN_CACHE_TTL_MS);

    const longExpires = new Date(now + 60 * 60 * 1000).toUTCString();
    expect(computeCacheTtlMs(longExpires, now)).toBe(60 * 60 * 1000);
  });

  it("uses provided altitude directly without calling Kartverket and returns 24 hourly entries", async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      expect(url).toContain("api.met.no/weatherapi/locationforecast/2.0/complete");
      expect(url).not.toContain("/compact");
      expect(url).toContain("lat=61.285");
      expect(url).toContain("lon=6.993");
      expect(url).toContain("altitude=475");
      expect((init?.headers as Record<string, string>)["User-Agent"]).toBe(
        DEFAULT_MET_USER_AGENT,
      );
      return new Response(JSON.stringify(makeMetPayload()), { status: 200 });
    });

    const result = await fetchPointWeatherForecast(
      { lat: 61.285, lon: 6.993, altitude: 475, label: "Hodlekve" },
      { fetchFn: fetchMock as unknown as typeof fetch, now: 1_000_000 },
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.cacheStatus).toBe("MISS");
    expect(result.data.location).toEqual({
      lat: 61.285,
      lon: 6.993,
      elevationM: 475,
      elevationSource: "provided",
      label: "Hodlekve",
    });
    expect(result.data.hourly).toHaveLength(24);
    expect(result.data.current.temperatureC).toBe(-4.5);
    expect(result.data.current.windGustMs).toBe(9.1);
    expect(result.data.hourly[0].windGustMs).toBe(9.1);
    expect(result.data.current.symbolCode).toBe("lightsnow");
    expect(result.data.stale).toBe(false);
  });

  it("parses windGustMs when present, returns null when missing, and caches normalized fields only", async () => {
    const t0 = 5_000_000;
    const mixedPayload = {
      type: "Feature",
      geometry: { type: "Point", coordinates: [6.993, 61.285, 512] },
      properties: {
        meta: {
          updated_at: "2026-12-23T12:00:00Z",
          units: { air_temperature: "celsius", wind_speed_of_gust: "m/s" },
        },
        timeseries: [
          {
            time: "2026-12-23T12:00:00Z",
            data: {
              instant: {
                details: {
                  air_temperature: -4.0,
                  air_pressure_at_sea_level: 1012.4,
                  cloud_area_fraction: 82.0,
                  dew_point_temperature: -6.2,
                  relative_humidity: 86.0,
                  wind_speed: 8.0,
                  wind_from_direction: 270,
                  wind_speed_of_gust: 14.2,
                },
              },
              next_1_hours: {
                summary: { symbol_code: "snow" },
                details: { precipitation_amount: 1.0 },
              },
            },
          },
          {
            time: "2026-12-23T13:00:00Z",
            data: {
              instant: {
                details: {
                  air_temperature: -4.3,
                  relative_humidity: 84.0,
                  wind_speed: 6.5,
                  wind_from_direction: 260,
                },
              },
              next_1_hours: {
                summary: { symbol_code: "cloudy" },
                details: { precipitation_amount: 0 },
              },
            },
          },
          {
            time: "2026-12-23T14:00:00Z",
            data: {
              instant: {
                details: {
                  air_temperature: -4.8,
                  wind_speed: 5.0,
                  wind_from_direction: 250,
                  wind_speed_of_gust: null,
                },
              },
              next_1_hours: {
                summary: { symbol_code: "cloudy" },
                details: { precipitation_amount: 0 },
              },
            },
          },
        ],
      },
    };

    const fetchMixed = vi.fn(
      async () => new Response(JSON.stringify(mixedPayload), { status: 200 }),
    );
    const mixed = await fetchPointWeatherForecast(
      { lat: 61.285, lon: 6.993, altitude: 475, label: "Hodlekve" },
      { fetchFn: fetchMixed as unknown as typeof fetch, now: t0 },
    );

    expect(mixed.data.current.windGustMs).toBe(14.2);
    expect(mixed.data.hourly[0].windGustMs).toBe(14.2);
    expect(mixed.data.hourly[1].windGustMs).toBeNull();
    expect(mixed.data.hourly[2].windGustMs).toBeNull();
    expect(Object.keys(mixed.data).sort()).toEqual([
      "attribution",
      "current",
      "days",
      "fetchedAt",
      "hourly",
      "location",
      "stale",
      "updatedAt",
    ]);
    expect(Object.keys(mixed.data.hourly[0]).sort()).toEqual([
      "precipitation1hMm",
      "precipitation6hMm",
      "symbolCode",
      "temperatureC",
      "time",
      "windDirectionDeg",
      "windGustMs",
      "windSpeedMs",
    ]);

    // Cache HIT still returns only normalized fields (no raw /complete payload cached)
    const cached = await fetchPointWeatherForecast(
      { lat: 61.285, lon: 6.993, altitude: 475, label: "Hodlekve" },
      { fetchFn: fetchMixed as unknown as typeof fetch, now: t0 + 60_000 },
    );
    expect(cached.cacheStatus).toBe("HIT");
    expect(fetchMixed).toHaveBeenCalledTimes(1);
    expect(cached.data.hourly[0].windGustMs).toBe(14.2);
    expect(cached.data.hourly[1].windGustMs).toBeNull();
    expect(cached.data.hourly[2].windGustMs).toBeNull();
    expect(Object.keys(cached.data.hourly[0]).sort()).toEqual([
      "precipitation1hMm",
      "precipitation6hMm",
      "symbolCode",
      "temperatureC",
      "time",
      "windDirectionDeg",
      "windGustMs",
      "windSpeedMs",
    ]);

    // Payload with no gusts at all (e.g. beyond ~60h) -> null, never 0
    const noGustPayload = {
      type: "Feature",
      geometry: { type: "Point", coordinates: [7.121, 61.173, 1146] },
      properties: {
        meta: { updated_at: "2026-12-23T12:00:00Z" },
        timeseries: [
          {
            time: "2026-12-26T12:00:00Z",
            data: {
              instant: {
                details: {
                  air_temperature: -9.5,
                  wind_speed: 4.0,
                  wind_from_direction: 90,
                },
              },
              next_6_hours: {
                summary: { symbol_code: "partlycloudy_day" },
                details: { precipitation_amount: 0 },
              },
            },
          },
        ],
      },
    };

    const fetchNoGust = vi.fn(
      async () => new Response(JSON.stringify(noGustPayload), { status: 200 }),
    );
    const noGust = await fetchPointWeatherForecast(
      { lat: 61.173, lon: 7.121, altitude: 1146, label: "Storehaugfjellet" },
      { fetchFn: fetchNoGust as unknown as typeof fetch, now: t0 },
    );

    expect(noGust.data.current.windGustMs).toBeNull();
    expect(noGust.data.hourly[0].windGustMs).toBeNull();
  });

  it("looks up elevation from Kartverket when altitude is omitted and falls back to MET model on error", async () => {
    const fetchKartverketSuccess = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("ws.geonorge.no/hoydedata")) {
        return new Response(JSON.stringify({ punkter: [{ z: 1021.7 }] }), { status: 200 });
      }
      expect(url).toContain("altitude=1022");
      return new Response(JSON.stringify(makeMetPayload(980)), { status: 200 });
    });

    const withKartverket = await fetchPointWeatherForecast(
      { lat: 61.305, lon: 6.969, label: null },
      { fetchFn: fetchKartverketSuccess as unknown as typeof fetch, now: 1_000_000 },
    );

    expect(withKartverket.data.location.elevationM).toBe(1022);
    expect(withKartverket.data.location.elevationSource).toBe("kartverket");
    expect(withKartverket.data.attribution).toContain("Kartverket");

    // Different coordinate where Kartverket fails -> fallback to MET model elevation
    const fetchKartverketFail = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("ws.geonorge.no/hoydedata")) {
        return new Response("error", { status: 503 });
      }
      expect(url).not.toContain("altitude=");
      return new Response(JSON.stringify(makeMetPayload(845)), { status: 200 });
    });

    const withFallback = await fetchPointWeatherForecast(
      { lat: 61.2, lon: 7.1, label: null },
      { fetchFn: fetchKartverketFail as unknown as typeof fetch, now: 1_000_000 },
    );

    expect(withFallback.data.location.elevationM).toBe(845);
    expect(withFallback.data.location.elevationSource).toBe("met-model");
  });

  it("serves cache HIT within TTL and falls back to STALE when upstream fails after expiry", async () => {
    const t0 = 10_000_000;
    const fetchOk = vi.fn(async () => new Response(JSON.stringify(makeMetPayload()), { status: 200 }));

    const first = await fetchPointWeatherForecast(
      { lat: 61.285, lon: 6.993, altitude: 475, label: "Hodlekve" },
      { fetchFn: fetchOk as unknown as typeof fetch, now: t0 },
    );
    expect(first.cacheStatus).toBe("MISS");

    // Within 30 min TTL -> HIT without new fetch
    const second = await fetchPointWeatherForecast(
      { lat: 61.285, lon: 6.993, altitude: 475, label: "Annet navn" },
      { fetchFn: fetchOk as unknown as typeof fetch, now: t0 + 10 * 60 * 1000 },
    );
    expect(second.cacheStatus).toBe("HIT");
    expect(second.data.location.label).toBe("Annet navn");
    expect(fetchOk).toHaveBeenCalledTimes(1);

    // After 30 min TTL + upstream error -> STALE
    const fetchFail = vi.fn(async () => new Response("upstream down", { status: 503 }));
    const stale = await fetchPointWeatherForecast(
      { lat: 61.285, lon: 6.993, altitude: 475, label: "Hodlekve" },
      { fetchFn: fetchFail as unknown as typeof fetch, now: t0 + 35 * 60 * 1000 },
    );
    expect(stale.cacheStatus).toBe("STALE");
    expect(stale.data.stale).toBe(true);
  });

  it("returns up to 10 days keeping hourly at 24 entries and serialized size under 60 kB", async () => {
    const startMs = Date.UTC(2026, 11, 25, 0, 0, 0); // 2026-12-25 01:00 CET
    const hourlySeries = Array.from({ length: 60 }, (_, index) => ({
      time: new Date(startMs + index * 3_600_000).toISOString(),
      data: {
        instant: {
          details: {
            air_temperature: -5.2 + (index % 7) * 0.4,
            air_pressure_at_sea_level: 1011.2,
            relative_humidity: 88.0,
            wind_speed: 6.4,
            wind_from_direction: 235,
            wind_speed_of_gust: 12.1,
          },
        },
        next_1_hours: {
          summary: { symbol_code: "lightsnowshowers_day" },
          details: { precipitation_amount: 0.3 },
        },
        next_6_hours: {
          summary: { symbol_code: "snowshowers_day" },
          details: { precipitation_amount: 1.8 },
        },
      },
    }));

    const sixHourStartMs = startMs + 60 * 3_600_000;
    const sixHourSeries = Array.from({ length: 32 }, (_, index) => ({
      time: new Date(sixHourStartMs + index * 6 * 3_600_000).toISOString(),
      data: {
        instant: {
          details: {
            air_temperature: -8.1 + (index % 5) * 0.5,
            air_pressure_at_sea_level: 1008.7,
            wind_speed: 7.2,
            wind_from_direction: 210,
          },
        },
        next_6_hours: {
          summary: { symbol_code: "heavysnowshowersandthunder_polartwilight" },
          details: { precipitation_amount: 2.5 },
        },
      },
    }));

    const tenDayPayload = {
      type: "Feature",
      geometry: { type: "Point", coordinates: [6.993, 61.285, 512] },
      properties: {
        meta: { updated_at: "2026-12-25T00:00:00Z" },
        timeseries: [
          ...hourlySeries,
          ...sixHourSeries,
          {
            time: new Date(sixHourStartMs + 32 * 6 * 3_600_000).toISOString(),
            data: {
              instant: {
                details: {
                  air_temperature: -9.0,
                  wind_speed: 3.1,
                  wind_from_direction: 180,
                },
              },
            },
          },
        ],
      },
    };

    const fetchTenDays = vi.fn(
      async () => new Response(JSON.stringify(tenDayPayload), { status: 200 }),
    );
    const result = await fetchPointWeatherForecast(
      { lat: 61.285, lon: 6.993, altitude: 475, label: "Hodlekve" },
      { fetchFn: fetchTenDays as unknown as typeof fetch, now: startMs },
    );

    expect(result.data.hourly).toHaveLength(24);
    expect(result.data.days.length).toBeLessThanOrEqual(10);
    expect(result.data.days[0].date).toBe("2026-12-25");
    expect(result.data.days.every((day) => day.entries.length > 0)).toBe(true);
    expect(
      Object.keys(result.data.days[0].entries[0]).sort(),
    ).toEqual([
      "precipitation1hMm",
      "precipitation6hMm",
      "symbolCode",
      "temperatureC",
      "time",
      "windDirectionDeg",
      "windGustMs",
      "windSpeedMs",
    ]);

    const serializedBytes = Buffer.byteLength(JSON.stringify(result.data), "utf8");
    expect(serializedBytes).toBeLessThan(60 * 1024);
  });

  it("starts days with today in Europe/Oslo across midnight including on cache HIT", async () => {
    const payload = {
      type: "Feature",
      geometry: { type: "Point", coordinates: [6.993, 61.285, 475] },
      properties: {
        meta: { updated_at: "2026-12-24T22:00:00Z" },
        timeseries: [
          {
            time: "2026-12-24T22:00:00Z", // 2026-12-24 23:00 CET
            data: {
              instant: { details: { air_temperature: -3.0, wind_speed: 3.0, wind_from_direction: 180 } },
              next_1_hours: { summary: { symbol_code: "cloudy" }, details: { precipitation_amount: 0.4 } },
            },
          },
          {
            time: "2026-12-24T23:00:00Z", // 2026-12-25 00:00 CET
            data: {
              instant: { details: { air_temperature: -3.5, wind_speed: 3.2, wind_from_direction: 190 } },
              next_1_hours: { summary: { symbol_code: "snow" }, details: { precipitation_amount: 0.6 } },
            },
          },
          {
            time: "2026-12-25T00:00:00Z", // 2026-12-25 01:00 CET
            data: {
              instant: { details: { air_temperature: -4.0, wind_speed: 3.5, wind_from_direction: 200 } },
              next_1_hours: { summary: { symbol_code: "snow" }, details: { precipitation_amount: 0.5 } },
            },
          },
        ],
      },
    };

    const fetchMock = vi.fn(
      async () => new Response(JSON.stringify(payload), { status: 200 }),
    );
    const beforeMidnight = Date.parse("2026-12-24T22:50:00Z"); // 23:50 CET
    const afterMidnight = Date.parse("2026-12-24T23:10:00Z"); // 00:10 CET (25. des)

    const first = await fetchPointWeatherForecast(
      { lat: 61.285, lon: 6.993, altitude: 475, label: "Hodlekve" },
      { fetchFn: fetchMock as unknown as typeof fetch, now: beforeMidnight },
    );
    expect(first.data.days.map((day) => day.date)).toEqual(["2026-12-24", "2026-12-25"]);

    const second = await fetchPointWeatherForecast(
      { lat: 61.285, lon: 6.993, altitude: 475, label: "Hodlekve" },
      { fetchFn: fetchMock as unknown as typeof fetch, now: afterMidnight },
    );
    expect(second.cacheStatus).toBe("HIT");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(second.data.days.map((day) => day.date)).toEqual(["2026-12-25"]);
  });
});
