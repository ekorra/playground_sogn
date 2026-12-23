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
      expect(url).toContain("api.met.no/weatherapi/locationforecast/2.0/compact");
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
    expect(result.data.current.symbolCode).toBe("lightsnow");
    expect(result.data.stale).toBe(false);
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
});
