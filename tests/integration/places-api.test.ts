import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import anestFixture from "../fixtures/kartverket-stedsnavn-anest.json";
import skjerdinganeFixture from "../fixtures/kartverket-stedsnavn-skjerdingane.json";
import toggaFixture from "../fixtures/kartverket-stedsnavn-togga.json";
import { GET } from "@/app/api/places/route";
import {
  PLACES_ATTRIBUTION,
  PLACES_CACHE_MAX_ENTRIES,
  SOGNDAL_SEARCH_MUNICIPALITIES,
} from "@/config/places";
import {
  clearPlacesCache,
  placesCache,
  type PlaceSearchResponse,
} from "@/lib/places/search";

describe("GET /api/places", () => {
  beforeEach(() => {
    clearPlacesCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 400 with no-store for missing, too short, too long, or special-char-only queries", async () => {
    const urls = [
      "http://localhost/api/places",
      "http://localhost/api/places?q=",
      "http://localhost/api/places?q=t",
      "http://localhost/api/places?q=t*?",
      "http://localhost/api/places?q=***",
      "http://localhost/api/places?q=??%26%26",
      "http://localhost/api/places?q=---",
      `http://localhost/api/places?q=${"a".repeat(61)}`,
    ];

    for (const url of urls) {
      const response = await GET(new Request(url));
      expect(response.status, url).toBe(400);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
    }
  });

  it("queries overlapping municipalities with fuzzy=false, trailing wildcard, and descriptive User-Agent, returning Togga spot first and caching HIT", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input, init) => {
        const url = new URL(String(input));
        expect(url.origin).toBe("https://api.kartverket.no");
        expect(url.pathname).toBe("/stedsnavn/v1/navn");
        expect(url.searchParams.get("sok")).toBe("togga*");
        expect(url.searchParams.get("fuzzy")).toBe("false");
        expect(url.searchParams.get("utkoordsys")).toBe("4258");

        const headers = new Headers(init?.headers);
        expect(headers.get("User-Agent")).toBeTruthy();

        const knr = url.searchParams.get("kommunenummer");
        const body = knr === "4640" ? toggaFixture : { metadata: {}, navn: [] };
        return new Response(JSON.stringify(body), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      });

    const first = await GET(new Request("http://localhost/api/places?q=Togga"));
    expect(first.status).toBe(200);
    expect(first.headers.get("X-Cache")).toBe("MISS");
    expect(first.headers.get("Cache-Control")).toContain("s-maxage=86400");
    const firstBody = (await first.json()) as PlaceSearchResponse;

    expect(firstBody.stale).toBe(false);
    expect(firstBody.attribution).toBe(PLACES_ATTRIBUTION);
    expect(firstBody.results).toHaveLength(1);
    expect(firstBody.results[0]).toMatchObject({
      id: "spot:togga",
      name: "Togga",
      elevationM: 1203,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(SOGNDAL_SEARCH_MUNICIPALITIES.length);

    // Second request uses warm 24h cache without hitting fetch again.
    const second = await GET(new Request("http://localhost/api/places?q=togga"));
    expect(second.status).toBe(200);
    expect(second.headers.get("X-Cache")).toBe("HIT");
    expect(fetchSpy).toHaveBeenCalledTimes(SOGNDAL_SEARCH_MUNICIPALITIES.length);
  });

  it("returns places from neighboring municipalities inside SOGNDAL_BBOX (Luster) and filters farms/roads", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = new URL(String(input));
      const knr = url.searchParams.get("kommunenummer");
      if (url.searchParams.get("sok") === "skjerdingane*" && knr === "4644") {
        return new Response(JSON.stringify(skjerdinganeFixture), { status: 200 });
      }
      if (url.searchParams.get("sok") === "anest*" && knr === "4640") {
        return new Response(JSON.stringify(anestFixture), { status: 200 });
      }
      return new Response(JSON.stringify({ navn: [] }), { status: 200 });
    });

    const skjerdinganeRes = await GET(
      new Request("http://localhost/api/places?q=skjerdingane"),
    );
    expect(skjerdinganeRes.status).toBe(200);
    const skjerdinganeBody = (await skjerdinganeRes.json()) as PlaceSearchResponse;
    expect(skjerdinganeBody.results).toHaveLength(1);
    expect(skjerdinganeBody.results[0]).toMatchObject({
      id: "ssr:320001",
      name: "Skjerdingane",
      municipality: "Luster",
      elevationM: null,
    });

    const anestRes = await GET(new Request("http://localhost/api/places?q=anest"));
    expect(anestRes.status).toBe(200);
    const anestBody = (await anestRes.json()) as PlaceSearchResponse;
    expect(anestBody.results.map((r) => r.name)).toEqual([
      "Anestølen",
      "Anestølsvatnet",
    ]);
    expect(anestBody.results[0].id).toBe("spot:anestolen");
  });

  it("returns empty results cleanly when Kartverket finds no matches", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(
      async () => new Response(JSON.stringify({ navn: [] }), { status: 200 }),
    );

    const res = await GET(new Request("http://localhost/api/places?q=ingensteds"));
    expect(res.status).toBe(200);
    const body = (await res.json()) as PlaceSearchResponse;
    expect(body.results).toEqual([]);
    expect(body.stale).toBe(false);
    expect(body.attribution).toBe(PLACES_ATTRIBUTION);
  });

  it("returns stale cache when Kartverket fails and stale entry exists", async () => {
    // Seed an already-expired cache entry directly.
    placesCache.set(
      "fjelltopp",
      [
        {
          place: {
            id: "ssr:777",
            name: "Fjelltoppen",
            type: "Fjell",
            municipality: "Sogndal",
            lat: 61.25,
            lon: 7.05,
            elevationM: null,
          },
          nameRank: 1,
        },
      ],
      1,
      Date.now() - 10_000,
    );

    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("network down"));

    const res = await GET(new Request("http://localhost/api/places?q=fjelltopp"));
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Cache")).toBe("STALE");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const body = (await res.json()) as PlaceSearchResponse;
    expect(body.stale).toBe(true);
    expect(body.results[0].name).toBe("Fjelltoppen");
  });

  it("returns local ski spots with degraded flag when Kartverket is down and no cache exists", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(
      async () => new Response("upstream error", { status: 503 }),
    );

    const res = await GET(new Request("http://localhost/api/places?q=togga"));
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Cache")).toBe("FALLBACK");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const body = (await res.json()) as PlaceSearchResponse;
    expect(body.stale).toBe(true);
    expect(body.degraded).toBe(true);
    expect(body.results).toHaveLength(1);
    expect(body.results[0].id).toBe("spot:togga");
  });

  it("returns 502 with no-store when Kartverket fails without cache and no local ski spot matches", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("timeout"));

    const res = await GET(new Request("http://localhost/api/places?q=ukjenttopp"));
    expect(res.status).toBe(502);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const body = (await res.json()) as { error?: string; results?: unknown[] };
    expect(body.error).toBeTruthy();
    expect(body.results).toEqual([]);
  });

  it("returns degraded partial results without caching when only some municipalities succeed", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.searchParams.get("kommunenummer") === "4644") {
        return new Response(JSON.stringify(skjerdinganeFixture), { status: 200 });
      }
      return new Response("error", { status: 500 });
    });

    const res = await GET(new Request("http://localhost/api/places?q=skjerdingane"));
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Cache")).toBe("PARTIAL");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const body = (await res.json()) as PlaceSearchResponse;
    expect(body.stale).toBe(true);
    expect(body.degraded).toBe(true);
    expect(body.results[0].name).toBe("Skjerdingane");
    expect(placesCache.get("skjerdingane")).toBeNull();
    expect(fetchSpy).toHaveBeenCalledTimes(SOGNDAL_SEARCH_MUNICIPALITIES.length);
  });

  it("caps placesCache at 500 entries", () => {
    for (let i = 0; i < PLACES_CACHE_MAX_ENTRIES + 25; i += 1) {
      placesCache.set(`key-${i}`, [], 60_000, i);
    }
    expect(placesCache.size).toBe(PLACES_CACHE_MAX_ENTRIES);
    expect(placesCache.get("key-0")).toBeNull();
    expect(placesCache.get(`key-${PLACES_CACHE_MAX_ENTRIES + 24}`)).not.toBeNull();
  });
});
