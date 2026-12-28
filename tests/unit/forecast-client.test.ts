import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadAvalancheForecast } from "@/lib/avalanche/forecast-client";
import { normalizeVarsomForecastList } from "@/lib/avalanche/varsom";
import { DIRECT_FALLBACK_DELAY_MS } from "@/lib/direct-fallback";

const NOW = new Date("2026-12-23T11:00:00Z");

function rawWarning(date: string, dangerLevel: string) {
  return {
    RegId: 1,
    RegionId: 3029,
    RegionName: "Indre Sogn",
    DangerLevel: dangerLevel,
    ValidFrom: `${date}T00:00:00`,
    ValidTo: `${date}T23:59:59`,
  };
}

const serverForecast = normalizeVarsomForecastList(
  [rawWarning("2026-12-23", "2")],
  3029,
  NOW,
);
const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));
const never = (init?: RequestInit) =>
  new Promise<Response>((_, reject) => {
    init?.signal?.addEventListener("abort", () =>
      reject(new DOMException("Avbrutt", "AbortError")),
    );
  });

type Answer = (init?: RequestInit) => Promise<Response>;

function makeFetch(server: Answer, direct: Answer) {
  return vi.fn((input: RequestInfo | URL, init?: RequestInit) =>
    String(input).startsWith("/api/") ? server(init) : direct(init),
  );
}

const directOk: Answer = () => json([rawWarning("2026-12-23", "3")]);
const serverFails: Answer = () => json({}, 502);

function load(fetchImpl: ReturnType<typeof makeFetch>, signal?: AbortSignal) {
  return loadAvalancheForecast(3029, {
    signal: signal ?? new AbortController().signal,
    fetchImpl: fetchImpl as typeof fetch,
  });
}

describe("loadAvalancheForecast", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("bruker serveren alene når den svarer", async () => {
    const fetchImpl = makeFetch(() => json(serverForecast), directOk);
    expect((await load(fetchImpl)).current?.dangerLevel).toBe(2);
    await vi.advanceTimersByTimeAsync(DIRECT_FALLBACK_DELAY_MS * 2);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("henter dagens tre døgn direkte fra Varsom når serveren feiler", async () => {
    const fetchImpl = makeFetch(serverFails, directOk);
    const result = await load(fetchImpl);
    expect(result.current?.dangerLevel).toBe(3);
    expect(result.stale).toBe(false);
    expect(String(fetchImpl.mock.calls[1][0])).toMatch(
      /Detail\/3029\/1\/2026-12-23\/2026-12-25$/,
    );
  });

  it("spør Varsom direkte når serveren er treg", async () => {
    const fetchImpl = makeFetch(never, directOk);
    const promise = load(fetchImpl);
    await vi.advanceTimersByTimeAsync(DIRECT_FALLBACK_DELAY_MS - 1);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect((await promise).current?.dangerLevel).toBe(3);
  });

  it("foretrekker ferskt varsel fra Varsom fremfor utdatert serversvar", async () => {
    const fetchImpl = makeFetch(
      () => json({ ...serverForecast, stale: true }),
      directOk,
    );
    expect(await load(fetchImpl)).toMatchObject({
      stale: false,
      current: { dangerLevel: 3 },
    });
  });

  it("beholder stale-merkingen når bare et utdatert serversvar finnes", async () => {
    const fetchImpl = makeFetch(
      () => json({ ...serverForecast, stale: true }),
      () => Promise.reject(new TypeError("Failed to fetch")),
    );
    expect((await load(fetchImpl)).stale).toBe(true);
  });

  it("feiler når begge kilder feiler, eller Varsom mangler varsel for i dag", async () => {
    await expect(load(makeFetch(serverFails, serverFails))).rejects.toThrow("HTTP 502");
    await expect(load(makeFetch(serverFails, () => json([])))).rejects.toThrow("HTTP 502");
    await expect(
      load(makeFetch(serverFails, () => json([rawWarning("2026-12-22", "1")]))),
    ).rejects.toThrow("HTTP 502");
  });

  it("gir opp når heller ikke Varsom svarer innen tidsgrensen", async () => {
    const promise = load(makeFetch(serverFails, never));
    const assertion = expect(promise).rejects.toThrow("HTTP 502");
    await vi.advanceTimersByTimeAsync(10_000);
    await assertion;
  });

  it("avbryter begge kall", async () => {
    const controller = new AbortController();
    const fetchImpl = makeFetch(never, never);
    const promise = load(fetchImpl, controller.signal);
    const assertion = expect(promise).rejects.toMatchObject({ name: "AbortError" });
    await vi.advanceTimersByTimeAsync(DIRECT_FALLBACK_DELAY_MS);
    controller.abort();
    await assertion;
    expect(fetchImpl.mock.calls.every(([, init]) => init?.signal?.aborted)).toBe(true);
  });
});
