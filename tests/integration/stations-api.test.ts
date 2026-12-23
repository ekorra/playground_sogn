import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/stations/route";
import { clearFrostCaches } from "@/lib/weather/frost";

describe("GET /api/stations", () => {
  const originalFrostClientId = process.env.FROST_CLIENT_ID;

  beforeEach(() => {
    clearFrostCaches();
    delete process.env.FROST_CLIENT_ID;
  });

  afterEach(() => {
    if (originalFrostClientId === undefined) {
      delete process.env.FROST_CLIENT_ID;
    } else {
      process.env.FROST_CLIENT_ID = originalFrostClientId;
    }
    vi.restoreAllMocks();
  });

  it("returns 400 with Cache-Control: no-store on invalid bbox", async () => {
    const res = await GET(new Request("http://localhost:3000/api/stations?bbox=0,0,10,10"));
    expect(res.status).toBe(400);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("returns 200 with configured: false and X-Cache: UNCONFIGURED when FROST_CLIENT_ID is unset", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const res = await GET(new Request("http://localhost:3000/api/stations"));

    expect(res.status).toBe(200);
    expect(res.headers.get("X-Cache")).toBe("UNCONFIGURED");
    expect(fetchSpy).not.toHaveBeenCalled();

    const body = await res.json();
    expect(body.configured).toBe(false);
    expect(body.stations).toEqual([]);
  });

  it("returns 200 with stations and serves HIT on subsequent request when configured", async () => {
    process.env.FROST_CLIENT_ID = "integration-test-client";

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.includes("/sources/v0.jsonld")) {
          return new Response(
            JSON.stringify({
              data: [
                {
                  id: "SN55820",
                  name: "SOGNDAL LUFTHAVN",
                  masl: 498,
                  geometry: { type: "Point", coordinates: [7.137, 61.156] },
                },
              ],
            }),
            { status: 200 },
          );
        }
        return new Response(
          JSON.stringify({
            data: [
              {
                sourceId: "SN55820:0",
                referenceTime: "2026-12-23T11:00:00.000Z",
                observations: [
                  { elementId: "air_temperature", value: -2.4, timeSeriesId: 0 },
                  { elementId: "surface_snow_thickness", value: 92, timeSeriesId: 0 },
                ],
              },
            ],
          }),
          { status: 200 },
        );
      });

    const first = await GET(new Request("http://localhost:3000/api/stations"));
    expect(first.status).toBe(200);
    expect(first.headers.get("X-Cache")).toBe("MISS");
    expect(first.headers.get("Cache-Control")).toContain("max-age=120");

    const body = await first.json();
    expect(body.configured).toBe(true);
    expect(body.stations).toHaveLength(1);
    expect(body.stations[0].name).toBe("SOGNDAL LUFTHAVN");
    expect(body.stations[0].temperatureC).toBe(-2.4);
    expect(body.stations[0].snowDepthCm).toBe(92);

    const second = await GET(new Request("http://localhost:3000/api/stations"));
    expect(second.status).toBe(200);
    expect(second.headers.get("X-Cache")).toBe("HIT");
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("returns 502 with Cache-Control: no-store when configured, Frost fails, and cache is empty", async () => {
    process.env.FROST_CLIENT_ID = "integration-test-client";
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("frost error", { status: 503 }),
    );

    const res = await GET(new Request("http://localhost:3000/api/stations"));
    expect(res.status).toBe(502);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });
});
