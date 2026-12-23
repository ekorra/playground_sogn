import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/snow/point/route";
import { addDays, getTodayEuropeOslo } from "@/lib/snow/dates";
import { clearSnowPointCache, snowPointCache } from "@/lib/snow/gts";
import { utm33GridCellKey, wgs84ToUtm33 } from "@/lib/snow/utm33";
import type { SnowPointResponse } from "@/types/snow";

describe("GET /api/snow/point", () => {
  beforeEach(() => {
    clearSnowPointCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 400 with no-store for invalid coordinates or periods", async () => {
    const today = getTodayEuropeOslo();
    const urls = [
      "http://localhost/api/snow/point?lon=7.0&from=2025-03-01&to=2025-03-05",
      "http://localhost/api/snow/point?lat=55.0&lon=7.0&from=2025-03-01&to=2025-03-05",
      "http://localhost/api/snow/point?lat=61.2&lon=35.0&from=2025-03-01&to=2025-03-05",
      "http://localhost/api/snow/point?lat=61.2&lon=7.0&from=2025-03-06&to=2025-03-05",
      `http://localhost/api/snow/point?lat=61.2&lon=7.0&from=${today}&to=${addDays(today, 10)}`,
      "http://localhost/api/snow/point?lat=61.2&lon=7.0&from=2024-01-01&to=2025-01-01",
    ];

    for (const url of urls) {
      const res = await GET(new Request(url));
      expect(res.status, url).toBe(400);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
    }
  });

  it("fetches sd and sdfsw in parallel, aggregates summary, and reuses 1km cache cell", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.endsWith("/sd.json")) {
          return new Response(
            JSON.stringify({
              Theme: "sd",
              NoDataValue: 65535,
              Altitude: 852,
              Data: [105.6, 116.6, 65535],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({
            Theme: "sdfsw",
            NoDataValue: 65535,
            Altitude: 852,
            Data: [0, 11.9, 65535],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      });

    const first = await GET(
      new Request(
        "http://localhost/api/snow/point?lat=61.275&lon=6.96&from=2025-03-01&to=2025-03-03",
      ),
    );
    expect(first.status).toBe(200);
    expect(first.headers.get("X-Cache")).toBe("MISS");
    expect(first.headers.get("Cache-Control")).toContain("max-age=21600");
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    const body1 = (await first.json()) as SnowPointResponse;
    expect(body1.location.gridAltitudeM).toBe(852);
    expect(body1.summary.totalFreshSnowCm).toBe(11.9);
    expect(body1.summary.snowDepthChangeCm).toBe(11);
    expect(body1.daily[2].snowDepthCm).toBeNull();
    expect(body1.stale).toBe(false);

    // Slightly shifted coordinate inside the same 1x1 km UTM33 cell -> HIT with updated lat/lon
    const second = await GET(
      new Request(
        "http://localhost/api/snow/point?lat=61.2752&lon=6.9602&from=2025-03-01&to=2025-03-03",
      ),
    );
    expect(second.status).toBe(200);
    expect(second.headers.get("X-Cache")).toBe("HIT");
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    const body2 = (await second.json()) as SnowPointResponse;
    expect(body2.location.lat).toBe(61.2752);
    expect(body2.location.lon).toBe(6.9602);
  });

  it("uses shorter cache header (max-age=900) when period includes today/forecast", async () => {
    const today = getTodayEuropeOslo();
    const to = addDays(today, 2);
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      new Response(
        JSON.stringify({
          NoDataValue: 65535,
          Altitude: 700,
          Data: [50, 60, 70],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const res = await GET(
      new Request(`http://localhost/api/snow/point?lat=61.275&lon=6.96&from=${today}&to=${to}`),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toContain("max-age=900");
    const body = (await res.json()) as SnowPointResponse;
    expect(body.summary.forecastFreshSnowCm).toBe(130);
  });

  it("maps GTS HTTP 400 'No cell exists' to 404 with Norwegian message", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      new Response(
        JSON.stringify({ Error: "Tema: sd. No cell exists for coordinates 77800, 6812000." }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      ),
    );

    const res = await GET(
      new Request(
        "http://localhost/api/snow/point?lat=61.21&lon=7.12&from=2025-03-01&to=2025-03-03",
      ),
    );
    expect(res.status).toBe(404);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const body = (await res.json()) as { error: string };
    expect(body.error).toContain("vann");
  });

  it("serves stale cached data when upstream fails after TTL expires", async () => {
    const utm = wgs84ToUtm33(61.275, 6.96);
    const key = `${utm33GridCellKey(utm.x, utm.y)}:2025-03-01:2025-03-02`;
    const seeded: SnowPointResponse = {
      location: { lat: 61.275, lon: 6.96, utm33X: utm.x, utm33Y: utm.y, gridAltitudeM: 852 },
      period: { from: "2025-03-01", to: "2025-03-02", days: 2 },
      summary: {
        startSnowDepthCm: 100,
        endSnowDepthCm: 110,
        snowDepthChangeCm: 10,
        totalFreshSnowCm: 12,
        forecastFreshSnowCm: null,
        maxSnowDepthCm: 110,
      },
      daily: [
        { date: "2025-03-01", snowDepthCm: 100, freshSnowCm: 2, isForecast: false },
        { date: "2025-03-02", snowDepthCm: 110, freshSnowCm: 10, isForecast: false },
      ],
      fetchedAt: "2026-12-23T08:00:00.000Z",
      stale: false,
      attribution: "Snødata: © NVE / seNorge (NLOD)",
    };
    snowPointCache.set(key, seeded, -1, Date.now());
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("network down"));

    const res = await GET(
      new Request(
        "http://localhost/api/snow/point?lat=61.275&lon=6.96&from=2025-03-01&to=2025-03-02",
      ),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Cache")).toBe("STALE");
    const body = (await res.json()) as SnowPointResponse;
    expect(body.stale).toBe(true);
  });

  it("returns 502 with no-store when uncached upstream fails", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("err", { status: 503 }));

    const res = await GET(
      new Request(
        "http://localhost/api/snow/point?lat=61.275&lon=6.96&from=2025-03-01&to=2025-03-02",
      ),
    );
    expect(res.status).toBe(502);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });
});
