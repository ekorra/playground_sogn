import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/tiles/senorge/[theme]/[date]/[z]/[x]/[y]/route";
import { addDays, getTodayEuropeOslo } from "@/lib/snow/dates";
import { clearSeNorgeTileCache, seNorgeTileCache } from "@/lib/snow/wms";

const SAMPLE_PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]);

function makeContext(theme: string, date: string, z: string, x: string, y: string) {
  return { params: Promise.resolve({ theme, date, z, x, y }) };
}

describe("GET /api/tiles/senorge/[theme]/[date]/[z]/[x]/[y]", () => {
  beforeEach(() => {
    clearSeNorgeTileCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 400 for invalid theme, date, range, or tile coordinates", async () => {
    const today = getTodayEuropeOslo();

    const badTheme = await GET(
      new Request("http://localhost/api/tiles/senorge/swe/2025-03-04/9/265/144.png"),
      makeContext("swe", "2025-03-04", "9", "265", "144.png"),
    );
    expect(badTheme.status).toBe(400);
    expect(badTheme.headers.get("Cache-Control")).toBe("no-store");

    const badDate = await GET(
      new Request("http://localhost/api/tiles/senorge/sd/2026-02-30/9/265/144.png"),
      makeContext("sd", "2026-02-30", "9", "265", "144.png"),
    );
    expect(badDate.status).toBe(400);

    const tooEarly = await GET(
      new Request("http://localhost/api/tiles/senorge/sd/1959-12-31/9/265/144.png"),
      makeContext("sd", "1959-12-31", "9", "265", "144.png"),
    );
    expect(tooEarly.status).toBe(400);

    const tooFuture = await GET(
      new Request(
        `http://localhost/api/tiles/senorge/sd/${addDays(today, 10)}/9/265/144.png`,
      ),
      makeContext("sd", addDays(today, 10), "9", "265", "144.png"),
    );
    expect(tooFuture.status).toBe(400);

    const badZoom = await GET(
      new Request("http://localhost/api/tiles/senorge/sd/2025-03-04/4/0/0.png"),
      makeContext("sd", "2025-03-04", "4", "0", "0.png"),
    );
    expect(badZoom.status).toBe(400);
  });

  it("caches historical tiles for 24h (max-age=43200) on MISS -> HIT", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(SAMPLE_PNG, {
        status: 200,
        headers: { "Content-Type": "image/png" },
      }),
    );

    const first = await GET(
      new Request("http://localhost/api/tiles/senorge/sd/2025-03-04/9/265/144.png"),
      makeContext("sd", "2025-03-04", "9", "265", "144.png"),
    );
    expect(first.status).toBe(200);
    expect(first.headers.get("Content-Type")).toBe("image/png");
    expect(first.headers.get("X-Tile-Cache")).toBe("MISS");
    expect(first.headers.get("Cache-Control")).toContain("max-age=43200");
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const calledUrl = String(fetchSpy.mock.calls[0][0]);
    expect(calledUrl).toContain("LAYERS=sd");
    expect(calledUrl).toContain("TIME=2025-03-04");
    expect(calledUrl).toContain("CRS=EPSG%3A3857");

    const second = await GET(
      new Request("http://localhost/api/tiles/senorge/sd/2025-03-04/9/265/144.png"),
      makeContext("sd", "2025-03-04", "9", "265", "144.png"),
    );
    expect(second.status).toBe(200);
    expect(second.headers.get("X-Tile-Cache")).toBe("HIT");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("uses shorter cache headers (max-age=900) for current and forecast tiles", async () => {
    const forecastDate = addDays(getTodayEuropeOslo(), 3);
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(SAMPLE_PNG, {
        status: 200,
        headers: { "Content-Type": "image/png" },
      }),
    );

    const res = await GET(
      new Request(
        `http://localhost/api/tiles/senorge/sdfsw/${forecastDate}/9/265/144.png`,
      ),
      makeContext("sdfsw", forecastDate, "9", "265", "144.png"),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Tile-Cache")).toBe("MISS");
    expect(res.headers.get("Cache-Control")).toContain("max-age=900");
  });

  it("serves stale cached tile when upstream fails or returns non-image", async () => {
    seNorgeTileCache.set("sd/2025-03-04/9/265/144", SAMPLE_PNG, -1, Date.now());
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("<html>error</html>", {
        status: 200,
        headers: { "Content-Type": "text/html" },
      }),
    );

    const res = await GET(
      new Request("http://localhost/api/tiles/senorge/sd/2025-03-04/9/265/144.png"),
      makeContext("sd", "2025-03-04", "9", "265", "144.png"),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Tile-Cache")).toBe("STALE");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(SAMPLE_PNG);
  });

  it("returns 502 with no-store when uncached upstream fails", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("timeout"));

    const res = await GET(
      new Request("http://localhost/api/tiles/senorge/sd/2025-03-04/9/265/145.png"),
      makeContext("sd", "2025-03-04", "9", "265", "145.png"),
    );
    expect(res.status).toBe(502);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });
});
