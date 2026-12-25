import { beforeEach, describe, expect, it, vi } from "vitest";
import { SOGNDAL_BBOX } from "@/config/sogndal";
import {
  clearFrostCaches,
  fetchFrostStations,
  mergeFrostObservations,
  parseBboxParam,
  type FrostSourceMeta,
} from "@/lib/weather/frost";

const SAMPLE_SOURCES_PAYLOAD = {
  data: [
    {
      id: "SN55820",
      name: "SOGNDAL LUFTHAVN",
      masl: 498,
      geometry: { type: "Point", coordinates: [7.137, 61.156] },
    },
    {
      id: "SN55700",
      name: "FJÆRLAND - BREMUSEET",
      masl: 10,
      geometry: { type: "Point", coordinates: [6.74, 61.404] },
    },
  ],
};

const SAMPLE_OBS_PAYLOAD = {
  data: [
    {
      sourceId: "SN55820:0",
      referenceTime: "2026-12-23T11:00:00.000Z",
      observations: [
        { elementId: "air_temperature", value: -3.2, timeSeriesId: 0 },
        { elementId: "wind_speed", value: 6.4, timeSeriesId: 0 },
        { elementId: "wind_from_direction", value: 210, timeSeriesId: 0 },
        { elementId: "max(wind_speed_of_gust PT1H)", value: 11.2, timeSeriesId: 0 },
        { elementId: "surface_snow_thickness", value: 85, timeSeriesId: 0 },
        { elementId: "sum(precipitation_amount PT1H)", value: 0.4, timeSeriesId: 0 },
      ],
    },
    {
      sourceId: "SN55820:1",
      referenceTime: "2026-12-23T11:30:00.000Z",
      observations: [{ elementId: "air_temperature", value: -1.0, timeSeriesId: 1 }],
    },
  ],
};

describe("MET Frost API client", () => {
  beforeEach(() => {
    clearFrostCaches();
  });

  it("validates bbox query parameter and enforces 4.0 degree max span", () => {
    expect(parseBboxParam(null)).toEqual({ ok: true, value: SOGNDAL_BBOX });
    expect(parseBboxParam("6.5,61.1,7.5,61.5")).toEqual({
      ok: true,
      value: { minLon: 6.5, minLat: 61.1, maxLon: 7.5, maxLat: 61.5 },
    });

    expect(parseBboxParam("6.5,61.1,7.5").ok).toBe(false);
    expect(parseBboxParam("7.5,61.1,6.5,61.5").ok).toBe(false);
    expect(parseBboxParam("0,60,5,61").ok).toBe(false);
    expect(parseBboxParam("abc,61,7,62").ok).toBe(false);
  });

  it("returns configured: false without calling fetch when FROST_CLIENT_ID is missing", async () => {
    const fetchMock = vi.fn();
    const result = await fetchFrostStations(SOGNDAL_BBOX, {
      clientId: "",
      fetchFn: fetchMock as unknown as typeof fetch,
      now: 1_000_000,
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.cacheStatus).toBe("UNCONFIGURED");
    expect(result.data.configured).toBe(false);
    expect(result.data.stations).toEqual([]);
  });

  it("deduplicates parallel sensors preferring timeSeriesId === 0 and newest referenceTime", () => {
    const sources: FrostSourceMeta[] = [
      { id: "SN55820", name: "Sogndal", lat: 61.156, lon: 7.137, elevationM: 498 },
    ];
    const merged = mergeFrostObservations(sources, {
      data: [
        {
          sourceId: "SN55820:0",
          referenceTime: "2026-12-23T10:00:00.000Z",
          observations: [{ elementId: "air_temperature", value: -5.0, timeSeriesId: 0 }],
        },
        {
          sourceId: "SN55820:0",
          referenceTime: "2026-12-23T11:00:00.000Z",
          observations: [{ elementId: "air_temperature", value: -3.2, timeSeriesId: 0 }],
        },
        {
          sourceId: "SN55820:1",
          referenceTime: "2026-12-23T12:00:00.000Z",
          observations: [{ elementId: "air_temperature", value: -1.1, timeSeriesId: 1 }],
        },
      ],
    });

    expect(merged).toHaveLength(1);
    expect(merged[0].temperatureC).toBe(-3.2);
    expect(merged[0].observedAt).toBe("2026-12-23T11:00:00.000Z");
  });

  it("uses Basic Auth, two-stage caching, and never leaks clientId in response", async () => {
    const secretClientId = "secret-frost-client-id-123";
    const expectedAuth = `Basic ${Buffer.from(`${secretClientId}:`).toString("base64")}`;

    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      expect((init?.headers as Record<string, string>).Authorization).toBe(expectedAuth);

      if (url.includes("/sources/v0.jsonld")) {
        return new Response(JSON.stringify(SAMPLE_SOURCES_PAYLOAD), { status: 200 });
      }
      if (url.includes("/observations/v0.jsonld")) {
        return new Response(JSON.stringify(SAMPLE_OBS_PAYLOAD), { status: 200 });
      }
      throw new Error(`Unexpected URL: ${url}`);
    });

    const t0 = 10_000_000;
    const first = await fetchFrostStations(SOGNDAL_BBOX, {
      clientId: secretClientId,
      fetchFn: fetchMock as unknown as typeof fetch,
      now: t0,
    });

    expect(first.cacheStatus).toBe("MISS");
    expect(first.data.configured).toBe(true);
    expect(first.data.stations).toHaveLength(1);
    expect(first.data.stations[0].id).toBe("SN55820");
    expect(first.data.stations[0].temperatureC).toBe(-3.2);
    expect(first.data.stations[0].snowDepthCm).toBe(85);
    expect(JSON.stringify(first.data)).not.toContain(secretClientId);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Within 10 min -> observations cache HIT (no new fetch)
    const second = await fetchFrostStations(SOGNDAL_BBOX, {
      clientId: secretClientId,
      fetchFn: fetchMock as unknown as typeof fetch,
      now: t0 + 5 * 60 * 1000,
    });
    expect(second.cacheStatus).toBe("HIT");
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // After 15 min (observations expired, sources still cached for 12h) -> only 1 fetch for observations
    const third = await fetchFrostStations(SOGNDAL_BBOX, {
      clientId: secretClientId,
      fetchFn: fetchMock as unknown as typeof fetch,
      now: t0 + 15 * 60 * 1000,
    });
    expect(third.cacheStatus).toBe("MISS");
    expect(fetchMock).toHaveBeenCalledTimes(3);

    // After 30 min + upstream 503 -> STALE fallback
    const failFetch = vi.fn(async () => new Response("down", { status: 503 }));
    const stale = await fetchFrostStations(SOGNDAL_BBOX, {
      clientId: secretClientId,
      fetchFn: failFetch as unknown as typeof fetch,
      now: t0 + 30 * 60 * 1000,
    });
    expect(stale.cacheStatus).toBe("STALE");
    expect(stale.data.stale).toBe(true);
    expect(stale.data.stations).toHaveLength(1);
  });

  it("treats Frost HTTP 412 on observations as an empty station list", async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("/sources/v0.jsonld")) {
        return new Response(JSON.stringify(SAMPLE_SOURCES_PAYLOAD), { status: 200 });
      }
      return new Response(JSON.stringify({ error: { code: 412 } }), { status: 412 });
    });

    const result = await fetchFrostStations(SOGNDAL_BBOX, {
      clientId: "test-client",
      fetchFn: fetchMock as unknown as typeof fetch,
      now: 1_000_000,
    });

    expect(result.cacheStatus).toBe("MISS");
    expect(result.data.configured).toBe(true);
    expect(result.data.stations).toEqual([]);
  });
});
