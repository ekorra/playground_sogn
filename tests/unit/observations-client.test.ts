import { describe, expect, it, vi } from "vitest";
import { loadRegobsObservations } from "@/lib/avalanche/observations-client";
import { normalizeRegobsObservations } from "@/lib/avalanche/regobs";

function registration(regId: number) {
  return {
    RegId: regId,
    DtObsTime: "2026-12-23T10:00:00+00:00",
    ObsLocation: { Longitude: 7.1, Latitude: 61.23 },
    Observer: { NickName: "Testobservatør" },
  };
}

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

function load(server: () => Promise<Response>, direct: () => Promise<Response>) {
  const fetchImpl = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    void init;
    return String(input).startsWith("/api/") ? server() : direct();
  });
  const result = loadRegobsObservations(3, {
    signal: new AbortController().signal,
    fetchImpl: fetchImpl as typeof fetch,
  });
  return { fetchImpl, result };
}

const fromServer = normalizeRegobsObservations([registration(1)], { days: 3 });
const directOk = () => json([registration(2)]);

describe("loadRegobsObservations", () => {
  it("bruker serveren alene når den svarer", async () => {
    const { fetchImpl, result } = load(() => json(fromServer), directOk);
    expect((await result).features.map((f) => f.id)).toEqual([1]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("søker i Regobs med samme tidsrom når serveren feiler", async () => {
    const { fetchImpl, result } = load(() => json({}, 502), directOk);
    const data = await result;
    expect(data.features.map((f) => f.id)).toEqual([2]);
    expect(data.features[0].properties.observerNickName).toBe("Testobservatør");
    expect(data.meta).toMatchObject({ days: 3, stale: false, totalCount: 1 });

    const [url, init] = fetchImpl.mock.calls[1];
    expect(url).toBe("https://api.regobs.no/v5/Search");
    const body = JSON.parse(String(init?.body));
    expect(body.SelectedGeoHazards).toEqual([10]);
    expect(Date.parse(body.ToDtObsTime) - Date.parse(body.FromDtObsTime)).toBe(
      3 * 24 * 60 * 60 * 1000,
    );
  });

  it("godtar at Regobs ikke har observasjoner", async () => {
    const { result } = load(
      () => json({}, 502),
      () => json([]),
    );
    expect((await result).features).toEqual([]);
  });

  it("beholder stale-merkingen når bare et utdatert serversvar finnes", async () => {
    const stale = { ...fromServer, meta: { ...fromServer.meta, stale: true } };
    const failed = load(
      () => json(stale),
      () => json({}, 500),
    );
    expect((await failed.result).meta.stale).toBe(true);
    const fresh = load(() => json(stale), directOk);
    expect((await fresh.result).meta.stale).toBe(false);
  });

  it("feiler når begge kilder feiler eller Regobs svarer med ukjent format", async () => {
    const { result } = load(
      () => json({}, 502),
      () => json({ message: "feil" }),
    );
    await expect(result).rejects.toThrow("HTTP 502");
  });
});
