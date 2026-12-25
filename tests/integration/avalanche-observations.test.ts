import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/avalanche/observations/route";
import { SOGNDAL_BBOX } from "@/config/sogndal";
import {
  clearRegobsObservationsCache,
  regobsObservationsCache,
} from "@/lib/avalanche/regobs";
import type { RegobsObservationsResponse } from "@/types/avalanche";

const SAMPLE_REGOBS_API_RESPONSE = [
  {
    RegId: 600001,
    DtObsTime: "2026-12-23T11:00:00+01:00",
    Observer: { NickName: "Observatør 1" },
    ObsLocation: {
      LocationName: "Blåfjell",
      Latitude: 61.28,
      Longitude: 7.05,
    },
    DangerObs: [{ DangerSignName: "Drønn i snøen" }],
  },
  {
    RegId: 600002,
    DtObsTime: "2026-12-23T09:00:00+01:00",
    Observer: { NickName: "Observatør 2" },
    ObsLocation: {
      LocationName: "Sogndalsdalen",
      Latitude: 61.3,
      Longitude: 7.01,
    },
    WeatherObservation: { AirTemperature: -2 },
  },
];

describe("GET /api/avalanche/observations", () => {
  beforeEach(() => {
    clearRegobsObservationsCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 400 for invalid days or category query parameters", async () => {
    const badDays = await GET(
      new Request("http://localhost/api/avalanche/observations?days=20"),
    );
    expect(badDays.status).toBe(400);
    expect(badDays.headers.get("Cache-Control")).toBe("no-store");

    const badCategory = await GET(
      new Request("http://localhost/api/avalanche/observations?category=ice"),
    );
    expect(badCategory.status).toBe(400);
    expect(badCategory.headers.get("Cache-Control")).toBe("no-store");
  });

  it("fetches from Regobs v5 POST /Search on MISS and reuses cached dataset across category filters", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(SAMPLE_REGOBS_API_RESPONSE), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const first = await GET(new Request("http://localhost/api/avalanche/observations"));
    expect(first.status).toBe(200);
    expect(first.headers.get("X-Cache")).toBe("MISS");
    expect(first.headers.get("Cache-Control")).toContain("max-age=300");
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const requestInit = fetchSpy.mock.calls[0][1];
    expect(requestInit?.method).toBe("POST");
    const sentBody = JSON.parse(String(requestInit?.body)) as {
      SelectedGeoHazards: number[];
      Extent: {
        TopLeft: { Latitude: number; Longitude: number };
        BottomRight: { Latitude: number; Longitude: number };
      };
    };
    expect(sentBody.SelectedGeoHazards).toEqual([10]);
    expect(sentBody.Extent.TopLeft.Latitude).toBe(SOGNDAL_BBOX.maxLat);

    const firstBody = (await first.json()) as RegobsObservationsResponse;
    expect(firstBody.type).toBe("FeatureCollection");
    expect(firstBody.meta.totalCount).toBe(2);
    expect(firstBody.meta.filteredCount).toBe(2);

    const filtered = await GET(
      new Request(
        "http://localhost/api/avalanche/observations?days=3&category=danger_sign",
      ),
    );
    expect(filtered.status).toBe(200);
    expect(filtered.headers.get("X-Cache")).toBe("HIT");
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const filteredBody = (await filtered.json()) as RegobsObservationsResponse;
    expect(filteredBody.meta.totalCount).toBe(2);
    expect(filteredBody.meta.filteredCount).toBe(1);
    expect(filteredBody.features[0].id).toBe(600001);
  });

  it("serves stale cached dataset when Regobs fails after TTL expires", async () => {
    const seeded: RegobsObservationsResponse = {
      type: "FeatureCollection",
      features: [],
      meta: {
        days: 3,
        category: "all",
        totalCount: 0,
        filteredCount: 0,
        fetchedAt: "2026-12-23T08:00:00.000Z",
        stale: false,
        bbox: SOGNDAL_BBOX,
        attribution: "Regobs",
        disclaimer: "Sjekk varsom.no",
      },
    };
    regobsObservationsCache.set("sogndal:days:3", seeded, -1, Date.now());
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("network down"));

    const res = await GET(new Request("http://localhost/api/avalanche/observations"));
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Cache")).toBe("STALE");
    const body = (await res.json()) as RegobsObservationsResponse;
    expect(body.meta.stale).toBe(true);
  });

  it("returns 502 when Regobs fails and no cache exists", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("server error", { status: 503 }),
    );

    const res = await GET(
      new Request("http://localhost/api/avalanche/observations?days=7"),
    );
    expect(res.status).toBe(502);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });
});
