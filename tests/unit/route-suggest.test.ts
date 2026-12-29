import { describe, expect, it } from "vitest";
import { routeLengthKm } from "@/lib/preferences/routes";
import {
  CELL_BLOCKED,
  CELL_RUNOUT,
  CELL_STEEP,
  findPath,
  planSuggestion,
  simplifyPath,
  suggestRoute,
  type SuggestGrid,
  type SuggestLayer,
} from "@/lib/routes/suggest";

const SIZE = 40;
const cell = (x: number, y: number) => y * SIZE + x;

function grid(flag: (x: number, y: number) => number): SuggestGrid {
  const flags = new Uint8Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) flags[cell(x, y)] = flag(x, y);
  }
  return {
    width: SIZE,
    height: SIZE,
    cellM: 9,
    elevation: new Float32Array(SIZE * SIZE).fill(500),
    flags,
  };
}

const START = { lat: 61.29, lng: 6.96 };
const GOAL = { lat: 61.3, lng: 6.96 };
const OPTIONS = { room: 100, avoidTerrain: true };

/** Ensfargede fliser. Høyden er 32768 m under rødverdien × 256. */
const tiles =
  (colors: Partial<Record<SuggestLayer, readonly number[] | null>>) =>
  async (layer: SuggestLayer) => {
    const fallback = layer === "elevation" ? [130, 0, 0, 255] : [0, 0, 0, 0];
    const color = layer in colors ? colors[layer] : fallback;
    if (!color) return null;
    const pixels = new Uint8ClampedArray(256 * 256 * 4);
    for (let i = 0; i < pixels.length; i += 1) pixels[i] = color[i % 4];
    return pixels;
  };

describe("ruteforslag (Spec 24)", () => {
  it.each([
    ["bratt", CELL_STEEP],
    ["utløp", CELL_RUNOUT],
  ])("går rundt %s terreng, også etter forenkling", (_, flag) => {
    // En vegg midt på, med åpning øverst.
    const terrain = grid((x, y) => (x > 17 && x < 23 && y > 8 ? flag : 0));
    const path = findPath(terrain, cell(5, 20), cell(35, 20));
    expect(path?.some((c) => terrain.flags[c] & flag)).toBe(false);
    const simple = simplifyPath(terrain, path ?? [], 500) ?? [];
    expect(simple.length).toBeLessThan((path ?? []).length / 3);
    for (let i = 1; i < simple.length; i += 1) {
      const [ax, ay] = [simple[i - 1] % SIZE, Math.floor(simple[i - 1] / SIZE)];
      const [bx, by] = [simple[i] % SIZE, Math.floor(simple[i] / SIZE)];
      for (let t = 0; t <= 1; t += 0.01) {
        const c = cell(Math.round(ax + (bx - ax) * t), Math.round(ay + (by - ay) * t));
        expect(terrain.flags[c] & flag).toBe(0);
      }
    }
  });

  it("går gjennom bratt terreng på det smaleste når det ikke finnes noen vei rundt", () => {
    const terrain = grid((x, y) =>
      (y === 5 ? x === 20 : x > 10 && x < 30) ? CELL_STEEP : 0,
    );
    const path = findPath(terrain, cell(5, 20), cell(35, 20)) ?? [];
    expect(path.filter((c) => terrain.flags[c] & CELL_STEEP)).toEqual([cell(20, 5)]);
  });

  it("går rett fram når skredterreng ikke skal unngås", () => {
    const terrain = grid((x, y) => (x > 17 && x < 23 && y > 8 ? CELL_STEEP : 0));
    const path = findPath(terrain, cell(5, 20), cell(35, 20), false);
    expect(path).toHaveLength(31);
  });

  it("går rundt en topp i stedet for over når det er mindre stigning", () => {
    const terrain = grid(() => 0);
    for (let y = 10; y < 30; y += 1) terrain.elevation[cell(20, y)] = 700;
    const path = findPath(terrain, cell(5, 20), cell(35, 20)) ?? [];
    expect(path.length).toBeGreaterThan(0);
    expect(Math.max(...path.map((c) => terrain.elevation[c]))).toBe(500);
  });

  it("krysser aldri sperrede celler", () => {
    const wall = grid((x) => (x === 20 ? CELL_BLOCKED : 0));
    expect(findPath(wall, cell(5, 20), cell(35, 20))).toBeNull();
    expect(findPath(wall, cell(20, 20), cell(35, 20))).toBeNull();
  });

  it("gir en nesten rett rute på flatt terreng, og ender på målet", async () => {
    const result = await suggestRoute(START, GOAL, OPTIONS, tiles({}));
    if (!result.ok) throw new Error(result.error);
    expect(result.points.at(-1)).toEqual(GOAL);
    expect(routeLengthKm([START, ...result.points])).toBeCloseTo(
      routeLengthKm([START, GOAL]),
      1,
    );
  });

  it("lager ikke forslag når data mangler eller er ukjente", async () => {
    for (const layer of ["elevation", "steep", "runout"] as const) {
      expect(await suggestRoute(START, GOAL, OPTIONS, tiles({ [layer]: null }))).toEqual({
        ok: false,
        error: "missing-data",
      });
    }
    expect(
      await suggestRoute(START, GOAL, OPTIONS, tiles({ steep: [1, 2, 3, 255] })),
    ).toEqual({
      ok: false,
      error: "missing-data",
    });
  });

  it("legger ikke ruta over sjøen", async () => {
    expect(
      await suggestRoute(START, GOAL, OPTIONS, tiles({ elevation: [128, 0, 0, 255] })),
    ).toEqual({
      ok: false,
      error: "no-route",
    });
  });

  it("lager ikke forslag der terrenget er bratt, men bratthetskartet er tomt", async () => {
    const load = async (layer: SuggestLayer) => {
      const pixels = new Uint8ClampedArray(256 * 256 * 4);
      if (layer !== "elevation") return pixels;
      // Stiger 10 m per celle mot øst.
      for (let i = 0; i < 256 * 256; i += 1) {
        const meters = 32768 + 100 + (i % 256) * 10;
        pixels.set([meters >> 8, meters & 255, 0, 255], i * 4);
      }
      return pixels;
    };
    expect(await suggestRoute(START, GOAL, OPTIONS, load)).toEqual({
      ok: false,
      error: "missing-data",
    });
  });

  it("stopper for lange avstander og for mange punkter", async () => {
    expect(planSuggestion(START, { lat: 61.5, lng: 6.96 })).toBeNull();
    expect(await suggestRoute(START, { lat: 61.5, lng: 6.96 }, OPTIONS, tiles({}))).toEqual(
      {
        ok: false,
        error: "too-far",
      },
    );
    const zigzag = grid((x, y) => (x % 10 === 5 && y !== (x % 20 === 5 ? 1 : 38) ? 8 : 0));
    const path = findPath(zigzag, cell(0, 20), cell(39, 20)) ?? [];
    expect(simplifyPath(zigzag, path, 3)).toBeNull();
  });
});
