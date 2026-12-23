import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/tiles/nve-runout/[z]/[x]/[y]/route";
import {
  clearRunoutTileCache,
  nveRunoutTileCache,
} from "@/lib/tile-cache";

const SAMPLE_PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]);

function makeContext(z: string, x: string, y: string) {
  return { params: Promise.resolve({ z, x, y }) };
}

describe("GET /api/tiles/nve-runout/[z]/[x]/[y]", () => {
  beforeEach(() => {
    clearRunoutTileCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 400 for invalid coordinates or unsupported zoom levels", async () => {
    const res = await GET(
      new Request("http://localhost/api/tiles/nve-runout/4/0/0.png"),
      makeContext("4", "0", "0.png"),
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("Ugyldig fliskoordinat");
  });

  it("fetches from NVE KAST export on MISS and serves subsequent request from HIT cache", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(SAMPLE_PNG, {
        status: 200,
        headers: { "Content-Type": "image/png" },
      }),
    );

    const first = await GET(
      new Request("http://localhost/api/tiles/nve-runout/11/1064/580.png"),
      makeContext("11", "1064", "580.png"),
    );
    expect(first.status).toBe(200);
    expect(first.headers.get("Content-Type")).toBe("image/png");
    expect(first.headers.get("X-Tile-Cache")).toBe("MISS");
    expect(first.headers.get("Cache-Control")).toContain("max-age=86400");
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const calledUrl = String(fetchSpy.mock.calls[0][0]);
    expect(calledUrl).toContain("layers=show%3A2%2C3%2C4");
    expect(calledUrl).toContain("bboxSR=3857");

    const second = await GET(
      new Request("http://localhost/api/tiles/nve-runout/11/1064/580.png"),
      makeContext("11", "1064", "580.png"),
    );
    expect(second.status).toBe(200);
    expect(second.headers.get("X-Tile-Cache")).toBe("HIT");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("serves stale cached tile when upstream fails after TTL expires", async () => {
    // Seed an already-expired tile entry
    nveRunoutTileCache.set("11/1064/580", SAMPLE_PNG, -1, Date.now());
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("network down"));

    const res = await GET(
      new Request("http://localhost/api/tiles/nve-runout/11/1064/580.png"),
      makeContext("11", "1064", "580.png"),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Tile-Cache")).toBe("STALE");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(SAMPLE_PNG);
  });

  it("returns 502 when upstream fails and no cached tile exists", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("not an image", {
        status: 200,
        headers: { "Content-Type": "text/html" },
      }),
    );

    const res = await GET(
      new Request("http://localhost/api/tiles/nve-runout/11/1064/581.png"),
      makeContext("11", "1064", "581.png"),
    );
    expect(res.status).toBe(502);
  });
});
