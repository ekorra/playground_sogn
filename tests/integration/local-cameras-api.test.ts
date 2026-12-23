import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/cameras/local/route";
import { SOGNDAL_BBOX } from "@/config/sogndal";
import type { LocalCamerasResponse } from "@/types/cameras";

describe("GET /api/cameras/local", () => {
  it("returns all 5 local Sogndal cameras by default with expected cache headers", async () => {
    const res = await GET(new Request("http://localhost/api/cameras/local"));

    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe(
      "public, max-age=300, stale-while-revalidate=1800",
    );

    const body = (await res.json()) as LocalCamerasResponse;
    expect(body.bbox).toEqual(SOGNDAL_BBOX);
    expect(Number.isFinite(Date.parse(body.fetchedAt))).toBe(true);
    expect(body.count).toBe(5);
    expect(body.cameras).toHaveLength(5);
    expect(body.cameras.map((cam) => cam.id)).toEqual([
      "hodlekve-skisenter",
      "rindabotn-skisenter",
      "sogn-skisenter-botn",
      "sogn-skisenter-topp",
      "turtagro-hotel",
    ]);
  });

  it("filters cameras by valid sub-bbox and echoes the requested bbox", async () => {
    const res = await GET(
      new Request("http://localhost/api/cameras/local?bbox=6.95,61.27,7.02,61.32"),
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as LocalCamerasResponse;
    expect(body.bbox).toEqual({
      minLon: 6.95,
      minLat: 61.27,
      maxLon: 7.02,
      maxLat: 61.32,
    });
    expect(body.count).toBe(2);
    expect(body.cameras.map((cam) => cam.id)).toEqual([
      "hodlekve-skisenter",
      "rindabotn-skisenter",
    ]);
  });

  it("returns 200 with empty list for a valid disjoint bbox", async () => {
    const res = await GET(
      new Request("http://localhost/api/cameras/local?bbox=10.5,59.8,11.0,60.0"),
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as LocalCamerasResponse;
    expect(body.count).toBe(0);
    expect(body.cameras).toEqual([]);
  });

  it("returns 400 with Cache-Control: no-store for invalid bbox formats", async () => {
    const badQueries = [
      "invalid",
      "6.45,61.05,7.85",
      "7.85,61.05,6.45,61.55",
      "6.45,61.05,200,61.55",
    ];

    for (const bad of badQueries) {
      const res = await GET(
        new Request(`http://localhost/api/cameras/local?bbox=${encodeURIComponent(bad)}`),
      );
      expect(res.status).toBe(400);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
    }
  });
});
