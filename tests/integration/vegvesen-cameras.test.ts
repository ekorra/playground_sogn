import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/vegvesen/cameras/route";
import { SOGNDAL_BBOX } from "@/config/sogndal";
import { VEGVESEN_ATTRIBUTION } from "@/config/vegvesen";
import {
  clearVegvesenCamerasCache,
  vegvesenCamerasCache,
} from "@/lib/vegvesen/cameras";
import type { VegvesenCamerasResponse } from "@/types/vegvesen";

const PAGE_1 = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      geometry: { type: "Point", coordinates: [7.097, 61.229] },
      properties: {
        CAMERA_ID: "1429050_1",
        DESCRIPTION: "Sogndalsfjøra",
        ORIENTATION_DESCRIPTION: "Kaupanger",
        ROAD_NUMBER: "R5",
        STILL_IMAGE_SERVICE_LEVEL: 1,
        STATUS_STILL_IMAGE_SERVICE_LEVEL: 1,
        STATUS_STILL_IMAGE_AVAILABILITY: "videoOrImagesAvailable",
        STILL_IMAGE_FORMAT: "jpeg",
        STILL_IMAGE_URL: "https://kamera.atlas.vegvesen.no/api/images/1429050_1",
        PUBLICATION_TIME: new Date().toISOString(),
        LAST_UPDATE_TIME: new Date().toISOString(),
      },
    },
  ],
  links: [
    {
      rel: "next",
      href: "https://ogckart-sn1.atlas.vegvesen.no/ogc/features/v1/collections/datex_3_1%3ACctvSimple_v2/items?f=application%2Fjson&limit=1000&startIndex=1",
    },
  ],
};

const PAGE_2 = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      geometry: { type: "Point", coordinates: [6.74, 61.4] },
      properties: {
        CAMERA_ID: "1429051_1",
        DESCRIPTION: "Fjærland",
        ORIENTATION_DESCRIPTION: "Skei",
        ROAD_NUMBER: "R5",
        STILL_IMAGE_SERVICE_LEVEL: 1,
        STATUS_STILL_IMAGE_SERVICE_LEVEL: 1,
        STATUS_STILL_IMAGE_AVAILABILITY: "videoOrImagesUnavailableDueToCameraFault",
        STILL_IMAGE_FORMAT: "jpeg",
        STILL_IMAGE_URL: "https://kamera.atlas.vegvesen.no/api/images/1429051_1",
        PUBLICATION_TIME: new Date().toISOString(),
        LAST_UPDATE_TIME: new Date().toISOString(),
      },
    },
  ],
  links: [
    {
      // Skal ignoreres fordi origin ikke matcher Statens vegvesen
      rel: "next",
      href: "https://evil.example.com/next-page",
    },
  ],
};

describe("GET /api/vegvesen/cameras", () => {
  beforeEach(() => {
    clearVegvesenCamerasCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 400 with no-store for invalid availableOnly parameter", async () => {
    const res = await GET(
      new Request("http://localhost/api/vegvesen/cameras?availableOnly=maybe"),
    );
    expect(res.status).toBe(400);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("fetches OGC features with pagination on MISS, ignores cross-origin next links, and filters from warm cache on HIT", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify(PAGE_1), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(PAGE_2), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const first = await GET(new Request("http://localhost/api/vegvesen/cameras"));
    expect(first.status).toBe(200);
    expect(first.headers.get("X-Cache")).toBe("MISS");
    expect(first.headers.get("Cache-Control")).toContain("max-age=180");
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    const firstUrl = String(fetchSpy.mock.calls[0][0]);
    expect(firstUrl).toContain("datex_3_1%3ACctvSimple_v2");
    expect(firstUrl).toContain(
      `bbox=${encodeURIComponent(`${SOGNDAL_BBOX.minLon},${SOGNDAL_BBOX.minLat},${SOGNDAL_BBOX.maxLon},${SOGNDAL_BBOX.maxLat}`)}`,
    );
    const headers = fetchSpy.mock.calls[0][1]?.headers as Record<string, string>;
    expect(headers["User-Agent"]).toBeTruthy();

    const firstBody = (await first.json()) as VegvesenCamerasResponse;
    expect(firstBody.type).toBe("FeatureCollection");
    expect(firstBody.meta.totalCount).toBe(2);
    expect(firstBody.meta.availableCount).toBe(1);
    expect(firstBody.meta.unavailableCount).toBe(1);

    const filtered = await GET(
      new Request("http://localhost/api/vegvesen/cameras?availableOnly=true"),
    );
    expect(filtered.status).toBe(200);
    expect(filtered.headers.get("X-Cache")).toBe("HIT");
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    const filteredBody = (await filtered.json()) as VegvesenCamerasResponse;
    expect(filteredBody.meta.availableOnly).toBe(true);
    expect(filteredBody.features.map((f) => f.id)).toEqual(["1429050_1"]);
  });

  it("serves stale cache when upstream fails after TTL expires", async () => {
    const seeded: VegvesenCamerasResponse = {
      type: "FeatureCollection",
      features: [],
      meta: {
        totalCount: 0,
        availableCount: 0,
        unavailableCount: 0,
        staleCount: 0,
        availableOnly: false,
        fetchedAt: "2026-12-23T08:00:00.000Z",
        stale: false,
        bbox: SOGNDAL_BBOX,
        attribution: VEGVESEN_ATTRIBUTION,
      },
    };
    vegvesenCamerasCache.set("sogndal:cameras", seeded, -1, Date.now());
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("upstream down"));

    const res = await GET(new Request("http://localhost/api/vegvesen/cameras"));
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Cache")).toBe("STALE");
    const body = (await res.json()) as VegvesenCamerasResponse;
    expect(body.meta.stale).toBe(true);
  });

  it("returns 502 with no-store when upstream fails and cache is empty", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("rate limited", { status: 429 }),
    );
    const res429 = await GET(new Request("http://localhost/api/vegvesen/cameras"));
    expect(res429.status).toBe(502);
    expect(res429.headers.get("Cache-Control")).toBe("no-store");

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("server error", { status: 503 }),
    );
    const res503 = await GET(new Request("http://localhost/api/vegvesen/cameras"));
    expect(res503.status).toBe(502);
    expect(res503.headers.get("Cache-Control")).toBe("no-store");
  });
});
