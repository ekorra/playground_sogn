import { describe, expect, it } from "vitest";
import { RUNOUT_LEGEND, STEEPNESS_LEGEND } from "@/config/map-layers";
import { routeLengthKm, type RoutePoint } from "@/lib/preferences/routes";
import { toTilePosition, type TilePixels } from "@/lib/routes/elevation";
import {
  TERRAIN_HITS_NOTE,
  TERRAIN_MARK_COLOR,
  TERRAIN_NO_HITS_TEXT,
  checkTerrain,
  classifyPixel,
  describeTerrain,
} from "@/lib/routes/terrain-check";

const SIZE = 256;
const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

/** Flis med én farge i kolonnene `[from, to)`, ellers gjennomsiktig. */
function tile(hex: string | null, from = 0, to = SIZE): TilePixels {
  const pixels = new Uint8ClampedArray(SIZE * SIZE * 4);
  if (!hex) return pixels;
  for (let i = 0; i < SIZE * SIZE; i += 1) {
    if (i % SIZE >= from && i % SIZE < to) pixels.set([...rgb(hex), 255], i * 4);
  }
  return pixels;
}

const YELLOW = "#ffff00";
const start: RoutePoint = { lat: 61.25, lng: 7.2 };
const { x, y } = toTilePosition(start, 14);
/** Punkt midt i høyden på flisen, `px` piksler inn. */
const inTile = (px: number): RoutePoint => {
  const n = Math.PI - (2 * Math.PI * (y + 0.5)) / 2 ** 14;
  return {
    lat: (Math.atan(Math.sinh(n)) * 180) / Math.PI,
    lng: ((x + px / SIZE) / 2 ** 14) * 360 - 180,
  };
};
const route = [inTile(20), inTile(220)];
const lengthM = routeLengthKm(route) * 1000;

describe("terrengvarsel (Spec 23, del 7)", () => {
  it("regner fra og med 30° som skredterreng", () => {
    const classes = STEEPNESS_LEGEND.map(({ color }) =>
      classifyPixel("steep", ...rgb(color), 255),
    );
    expect(classes).toEqual(["clear", "hit", "hit", "hit", "hit", "hit"]);
    for (const { color } of RUNOUT_LEGEND) {
      expect(classifyPixel("runout", ...rgb(color), 255)).toBe("hit");
    }
  });

  it("skiller mellom ingen treff og ukjent farge", () => {
    expect(classifyPixel("steep", 0, 0, 0, 0)).toBe("clear");
    expect(classifyPixel("steep", 255, 254, 0, 255)).toBe("unknown");
    expect(classifyPixel("steep", 255, 255, 0, 120)).toBe("unknown");
    // Utløpsfarger hører ikke hjemme i bratthetskartet.
    expect(classifyPixel("steep", ...rgb(RUNOUT_LEGEND[0].color), 255)).toBe("unknown");
  });

  it("summerer meter og deler ruta der terrenget skifter", async () => {
    const check = await checkTerrain(route, async (layer) =>
      layer === "steep" ? tile(YELLOW, 70, 120) : tile("#004da8", 100, 170),
    );
    const perPixel = lengthM / 200;
    expect(check!.steepM).toBeGreaterThan(50 * perPixel - 11);
    expect(check!.steepM).toBeLessThan(50 * perPixel + 11);
    expect(Math.abs(check!.runoutM - 70 * perPixel)).toBeLessThan(11);
    expect(check!.uncheckedM).toBe(0);
    expect(check!.sections.map(({ mark }) => mark)).toEqual([
      "clear",
      "steep",
      "runout-short",
      "clear",
    ]);
    check!.sections.slice(1).forEach(({ startKm }, i) => {
      expect(startKm).toBe(check!.sections[i].endKm);
    });
    expect(check!.sections.at(-1)!.endKm).toBeCloseTo(check!.totalKm, 6);
  });

  it("skiller mellom korte, middels og lange utløp", async () => {
    for (const [i, reach] of (["short", "medium", "long"] as const).entries()) {
      const check = await checkTerrain(route, async (layer) =>
        layer === "steep" ? tile(null) : tile(RUNOUT_LEGEND[i].color),
      );
      expect(check!.sections.map(({ mark }) => mark)).toEqual([`runout-${reach}`]);
      expect(check!.runoutByReachM[reach]).toBeCloseTo(lengthM, 3);
      expect(check!.runoutM).toBeCloseTo(lengthM, 3);
      expect(TERRAIN_MARK_COLOR[`runout-${reach}`]).toBe(RUNOUT_LEGEND[i].color);
    }
  });

  it("melder deler uten data som ikke kontrollert, uten å miste treff", async () => {
    const check = await checkTerrain(route, async (layer) => {
      if (layer === "runout") throw new Error("nede");
      return tile(YELLOW, 70, 120);
    });
    expect(check!.uncheckedM).toBeCloseTo(lengthM, 3);
    expect(check!.steepM).toBeGreaterThan(0);
    expect(check!.sections.map(({ mark }) => mark)).toEqual([
      "unchecked",
      "steep",
      "unchecked",
    ]);
    const colors = await checkTerrain(route, async () => tile("#123456"));
    expect(colors!.uncheckedM).toBeCloseTo(lengthM, 3);
  });

  it("henter ingen fliser for svært lange ruter, og melder dem som ikke kontrollert", async () => {
    let calls = 0;
    const load = async () => {
      calls += 1;
      return tile(null);
    };
    for (const lat of [61.9, 64]) {
      const long = [start, { lat, lng: 7.2 }];
      const check = await checkTerrain(long, load);
      expect(check!.uncheckedM).toBeCloseTo(routeLengthKm(long) * 1000, 0);
    }
    expect(calls).toBe(0);
  });

  it("bruker aldri trygghetsord, heller ikke uten treff", async () => {
    const clear = await checkTerrain(route, async () => tile(null));
    expect(describeTerrain(clear!).map(({ mark }) => mark)).toEqual(["clear"]);
    const all = describeTerrain({
      steepM: 1,
      runoutM: 3,
      runoutByReachM: { short: 1, medium: 1, long: 1 },
      uncheckedM: 1,
      totalKm: 1,
      sections: [{ mark: "clear", startKm: 0, endKm: 1, points: route }],
    });
    expect(all).toHaveLength(6);
    const texts = [...all.map(({ text }) => text), TERRAIN_HITS_NOTE, TERRAIN_NO_HITS_TEXT];
    expect(texts.join(" ")).not.toMatch(/trygg|sikker|anbefal|lav risiko|klarert/i);
  });

  it("gir ikke noe for en rute uten linje", async () => {
    expect(await checkTerrain([start], async () => tile(null))).toBeNull();
  });
});
