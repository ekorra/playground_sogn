import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DIRECT_FALLBACK_DELAY_MS } from "@/lib/direct-fallback";
import {
  SERVER_RETRY_AFTER_MS,
  loadRunoutTile,
  resetRunoutTileFallback,
} from "@/lib/map/runout-protocol";

const TILE = "nve-runout://12/2127/1161";
const png = (byte: number) => () =>
  Promise.resolve(
    new Response(new Uint8Array([byte]), { headers: { "Content-Type": "image/png" } }),
  );
const fails = () => Promise.resolve(new Response("{}", { status: 502 }));
const arcgisError = () =>
  Promise.resolve(
    new Response("{}", { headers: { "Content-Type": "application/json" } }),
  );
const never = () => new Promise<Response>(() => {});

function setup(server: () => Promise<Response>, source: () => Promise<Response>) {
  const calls: string[] = [];
  const fetchImpl = ((input: string) => {
    const isServer = input.startsWith("/api/");
    calls.push(isServer ? "server" : "nve");
    if (isServer) expect(input).toBe("/api/tiles/nve-runout/12/2127/1161.png");
    return isServer ? server() : source();
  }) as unknown as typeof fetch;
  const load = async () =>
    new Uint8Array(await loadRunoutTile(TILE, new AbortController().signal, fetchImpl))[0];
  return { calls, load };
}

describe("loadRunoutTile", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetRunoutTileFallback();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("bruker bare serveren når den svarer", async () => {
    const { calls, load } = setup(png(1), png(2));
    expect(await load()).toBe(1);
    expect(calls).toEqual(["server"]);
  });

  it("går til NVE når serveren feiler, og prøver serveren igjen etter en stund", async () => {
    const { calls, load } = setup(fails, png(2));
    expect(await load()).toBe(2);
    expect(await load()).toBe(2);
    expect(calls).toEqual(["server", "nve", "nve"]);
    vi.advanceTimersByTime(SERVER_RETRY_AFTER_MS);
    await load();
    expect(calls.slice(3)).toEqual(["server", "nve"]);
  });

  it("går til NVE når serveren er treg", async () => {
    const { load } = setup(never, png(2));
    const tile = load();
    await vi.advanceTimersByTimeAsync(DIRECT_FALLBACK_DELAY_MS);
    expect(await tile).toBe(2);
  });

  it("feiler når NVE svarer med noe annet enn et bilde", async () => {
    const { load } = setup(fails, arcgisError);
    await expect(load()).rejects.toThrow("HTTP 502");
  });

  it("avviser ugyldige fliser", async () => {
    await expect(
      loadRunoutTile("nve-runout://4/0/0", new AbortController().signal),
    ).rejects.toThrow(RangeError);
  });
});
