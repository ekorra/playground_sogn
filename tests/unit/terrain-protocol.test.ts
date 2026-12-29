import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  TERRAIN_RETRY_AFTER_MS,
  TERRAIN_TILE_TIMEOUT_MS,
  getFallbackParts,
  hasUsedTerrainFallback,
  loadTerrainTile,
  resetTerrainTileFallback,
  type ComposeTile,
} from "@/lib/map/terrain-protocol";

const TILE = "terrain-dem://12/2137/1149";
const AWS = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium";
const FALLBACK = {} as ImageBitmap;
const ok = () => Promise.resolve(new Response(new Uint8Array([1])));
const status = (code: number) => () => Promise.resolve(new Response(null, { status: code }));

function setup(highRes: (signal: AbortSignal) => Promise<Response>, aws = ok) {
  const urls: string[] = [];
  const fetchImpl = ((url: string, init: RequestInit) => {
    urls.push(url);
    return url.startsWith("https://tiles.mapterhorn.com/")
      ? highRes(init.signal as AbortSignal)
      : aws();
  }) as unknown as typeof fetch;
  const compose = vi.fn<ComposeTile>(async () => FALLBACK);
  const load = (signal = new AbortController().signal, tile = TILE) =>
    loadTerrainTile(tile, signal, fetchImpl, compose);
  return { urls, compose, load };
}

const hangs = (signal: AbortSignal) =>
  new Promise<Response>((_, reject) => {
    signal.addEventListener("abort", () => reject(new Error("aborted")));
  });

describe("loadTerrainTile", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetTerrainTileFallback();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("bruker bare Mapterhorn når den svarer", async () => {
    const { urls, load } = setup(ok);
    await load(undefined, "terrain-dem://3/4/2");
    urls.length = 0;
    expect(await load()).toBeInstanceOf(ArrayBuffer);
    expect(urls).toEqual(["https://tiles.mapterhorn.com/12/2137/1149.webp"]);
    expect(hasUsedTerrainFallback()).toBe(false);
  });

  it("bruker reserven for én manglende flis uten å gi opp Mapterhorn", async () => {
    const { urls, load } = setup(status(404));
    expect(await load()).toBe(FALLBACK);
    expect(hasUsedTerrainFallback()).toBe(true);
    await load();
    expect(urls.filter((url) => url.includes("mapterhorn"))).toHaveLength(2);
  });

  it("går rett til reserven etter en feil, og prøver Mapterhorn igjen etter en stund", async () => {
    const { urls, load } = setup(status(503));
    const attempts = () => urls.filter((url) => url.includes("mapterhorn")).length;
    expect(await load()).toBe(FALLBACK);
    await load();
    expect(attempts()).toBe(1);
    vi.advanceTimersByTime(TERRAIN_RETRY_AFTER_MS);
    await load();
    expect(attempts()).toBe(2);
  });

  it("bruker reserven når Mapterhorn henger", async () => {
    const { load } = setup(hangs);
    const result = load();
    await vi.advanceTimersByTimeAsync(TERRAIN_TILE_TIMEOUT_MS);
    expect(await result).toBe(FALLBACK);
  });

  it("henter ikke reserven når kartet avbryter flisen", async () => {
    const { urls, load } = setup(hangs);
    const controller = new AbortController();
    const result = load(controller.signal);
    controller.abort();
    await expect(result).rejects.toThrow();
    expect(urls).toHaveLength(1);
  });

  it("feiler når reserven også feiler, og avviser ugyldige fliser", async () => {
    await expect(setup(status(500), status(500)).load()).rejects.toThrow("HTTP 500");
    await expect(
      setup(ok).load(undefined, "terrain-dem://12/abc/1"),
    ).rejects.toBeInstanceOf(RangeError);
  });
});

describe("getFallbackParts", () => {
  it("dekker samme område med fire fliser fra neste zoomnivå", () => {
    expect(getFallbackParts({ z: 12, x: 10, y: 20 })).toEqual([
      { url: `${AWS}/13/20/40.png`, dx: 0, dy: 0, size: 256 },
      { url: `${AWS}/13/21/40.png`, dx: 256, dy: 0, size: 256 },
      { url: `${AWS}/13/20/41.png`, dx: 0, dy: 256, size: 256 },
      { url: `${AWS}/13/21/41.png`, dx: 256, dy: 256, size: 256 },
    ]);
  });

  it("forstørrer én flis på høyeste zoomnivå", () => {
    expect(getFallbackParts({ z: 15, x: 1, y: 2 })).toEqual([
      { url: `${AWS}/15/1/2.png`, dx: 0, dy: 0, size: 512 },
    ]);
  });
});
