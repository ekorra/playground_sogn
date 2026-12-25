import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/avalanche/forecast/route";
import {
  clearVarsomForecastCache,
  varsomForecastCache,
} from "@/lib/avalanche/varsom";
import type { AvalancheForecastResponse } from "@/types/avalanche";

const TODAY_OSLO = "2026-12-23";
const MIDDAY_OSLO_UTC = new Date("2026-12-23T11:00:00Z");

function makeVarsomPayload(
  regionId: number,
  regionName: string,
  dateIso: string = TODAY_OSLO,
) {
  return [
    {
      RegId: 474918,
      RegionId: regionId,
      RegionName: regionName,
      DangerLevel: "2",
      DangerLevelName: "2 Moderat",
      MainText: "Moderat skredfare i regionen.",
      ValidFrom: `${dateIso}T00:00:00`,
      ValidTo: `${dateIso}T23:59:59`,
      IsTendency: false,
      AvalancheProblems: [],
      AvalancheAdvices: [],
    },
  ];
}

describe("GET /api/avalanche/forecast", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(MIDDAY_OSLO_UTC);
    clearVarsomForecastCache();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("returns 400 for invalid regionId values", async () => {
    const res = await GET(
      new Request("http://localhost/api/avalanche/forecast?regionId=9999"),
    );
    expect(res.status).toBe(400);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("fetches Indre Sogn (3029) on MISS and serves subsequent request from HIT cache", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(makeVarsomPayload(3029, "Indre Sogn")), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const first = await GET(new Request("http://localhost/api/avalanche/forecast"));
    expect(first.status).toBe(200);
    expect(first.headers.get("X-Cache")).toBe("MISS");
    expect(first.headers.get("Cache-Control")).toContain("max-age=900");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String(fetchSpy.mock.calls[0][0])).toContain(
      "/AvalancheWarningByRegion/Detail/3029/1/",
    );

    const firstBody = (await first.json()) as AvalancheForecastResponse;
    expect(firstBody.regionId).toBe(3029);
    expect(firstBody.regionName).toBe("Indre Sogn");
    expect(firstBody.stale).toBe(false);
    expect(firstBody.current?.dangerLevel).toBe(2);

    const second = await GET(
      new Request("http://localhost/api/avalanche/forecast?regionId=3029"),
    );
    expect(second.status).toBe(200);
    expect(second.headers.get("X-Cache")).toBe("HIT");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("caps Cache-Control before Oslo midnight and switches to no-store inside the final second", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify(makeVarsomPayload(3029, "Indre Sogn")), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify(makeVarsomPayload(3029, "Indre Sogn", "2026-12-24")),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        ),
      );

    // 23:55 CET -> 300 s until Oslo midnight
    vi.setSystemTime(new Date("2026-12-23T22:55:00Z"));
    const beforeMidnight = await GET(
      new Request("http://localhost/api/avalanche/forecast"),
    );
    expect(beforeMidnight.status).toBe(200);
    expect(beforeMidnight.headers.get("X-Cache")).toBe("MISS");
    expect(beforeMidnight.headers.get("Cache-Control")).toBe(
      "public, max-age=300, s-maxage=300, stale-while-revalidate=0",
    );

    // 23:59:59.500 CET -> 0 whole seconds left
    vi.setSystemTime(new Date("2026-12-23T22:59:59.500Z"));
    const finalSecond = await GET(
      new Request("http://localhost/api/avalanche/forecast"),
    );
    expect(finalSecond.status).toBe(200);
    expect(finalSecond.headers.get("Cache-Control")).toBe("no-store");

    // 00:00:05 CET next day -> new cache key & full Cache-Control
    vi.setSystemTime(new Date("2026-12-23T23:00:05Z"));
    const afterMidnight = await GET(
      new Request("http://localhost/api/avalanche/forecast"),
    );
    expect(afterMidnight.status).toBe(200);
    expect(afterMidnight.headers.get("X-Cache")).toBe("MISS");
    expect(afterMidnight.headers.get("Cache-Control")).toBe(
      "public, max-age=900, s-maxage=1200, stale-while-revalidate=3600",
    );
    const body = (await afterMidnight.json()) as AvalancheForecastResponse;
    expect(body.current?.validFrom).toBe("2026-12-24T00:00:00");
  });

  it("supports requesting a different valid regionId", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(makeVarsomPayload(3028, "Jotunheimen")), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const res = await GET(
      new Request("http://localhost/api/avalanche/forecast?regionId=3028"),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as AvalancheForecastResponse;
    expect(body.regionId).toBe(3028);
    expect(body.regionName).toBe("Jotunheimen");
  });

  it("serves stale cache when upstream fails after TTL expires", async () => {
    const seeded: AvalancheForecastResponse = {
      regionId: 3029,
      regionName: "Indre Sogn",
      fetchedAt: "2026-12-23T08:00:00.000Z",
      stale: false,
      current: null,
      days: [],
      varsomUrl: "https://www.varsom.no/snoskred/varsling/varsel/Indre%20Sogn/",
      attribution: "Varsom",
      disclaimer: "Sjekk varsom.no",
    };
    varsomForecastCache.set(`region:3029:${TODAY_OSLO}`, seeded, -1, Date.now());
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("timeout"));

    const res = await GET(new Request("http://localhost/api/avalanche/forecast"));
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Cache")).toBe("STALE");
    const body = (await res.json()) as AvalancheForecastResponse;
    expect(body.stale).toBe(true);
  });

  it("returns 502 when upstream fails and cache is empty", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("upstream error", { status: 500 }),
    );

    const res = await GET(new Request("http://localhost/api/avalanche/forecast"));
    expect(res.status).toBe(502);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });
});
