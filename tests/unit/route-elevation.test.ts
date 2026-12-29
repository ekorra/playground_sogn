import { describe, expect, it } from "vitest";
import { routeLengthKm, type RoutePoint } from "@/lib/preferences/routes";
import {
  buildElevationProfile,
  sliceProfile,
  chooseTilePositions,
  decodeTerrarium,
  readElevation,
  sampleRoute,
  sumAscent,
  terrainTileUrl,
  toTilePosition,
} from "@/lib/routes/elevation";

const SIZE = 256;
/** Flis der høyden i hver piksel er gitt av `height(kolonne, rad)`. */
function tile(height: (x: number, y: number) => number): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const value = height(x, y) + 32768;
      pixels.set(
        [Math.floor(value / 256), Math.floor(value) % 256, (value % 1) * 256, 255],
        (y * SIZE + x) * 4,
      );
    }
  }
  return pixels;
}

const route: RoutePoint[] = [
  { lat: 61.3, lng: 7 },
  { lat: 61.31, lng: 7 },
  { lat: 61.3, lng: 7 },
];

describe("høyder langs ruta (Spec 23, del 5)", () => {
  it("dekoder Terrarium-piksler og skiller havbunn fra manglende data", () => {
    expect(decodeTerrarium(128, 0, 0)).toBe(0);
    expect(decodeTerrarium(132, 179, 128)).toBe(1203.5);
    expect(decodeTerrarium(125, 0, 0)).toBe(0);
    expect(decodeTerrarium(0, 0, 0)).toBeNull();
    expect(decodeTerrarium(132, 179, 128, 0)).toBeNull();
  });

  it("tar prøver minst hver 20. meter og beholder rutepunktene", () => {
    const samples = sampleRoute(route);
    expect(samples[0]).toEqual({ ...route[0], distanceKm: 0 });
    expect(samples.at(-1)?.distanceKm).toBeCloseTo(routeLengthKm(route), 6);
    expect(samples.some((s) => s.lat === 61.31)).toBe(true);
    for (let i = 1; i < samples.length; i += 1) {
      expect(samples[i].distanceKm - samples[i - 1].distanceKm).toBeLessThanOrEqual(0.0201);
    }
  });

  it("finner riktig flis og begrenser antallet på lange ruter", () => {
    const position = toTilePosition({ lat: 61.33508, lng: 6.89296 }, 14);
    expect(terrainTileUrl(position)).toMatch(/\/terrarium\/14\/8505\/4633\.png$/);
    const long = sampleRoute([
      { lat: 59, lng: 6 },
      { lat: 63, lng: 10 },
    ]);
    const keys = new Set(chooseTilePositions(long)?.map(({ key }) => key));
    expect(keys.size).toBeLessThanOrEqual(40);
    expect(
      chooseTilePositions(
        sampleRoute([
          { lat: -60, lng: -170 },
          { lat: 60, lng: 170 },
        ]),
      ),
    ).toBeNull();
  });

  it("interpolerer mellom piksler og gir `null` når data mangler", () => {
    const pixels = tile((x) => x * 10);
    expect(readElevation(pixels, { px: 10.5, py: 5.5 })).toBeCloseTo(100, 5);
    expect(readElevation(pixels, { px: 11, py: 5.5 })).toBeCloseTo(105, 5);
    expect(readElevation(pixels, { px: 0, py: 0 })).toBeCloseTo(0, 5);
    expect(readElevation(pixels, { px: 256, py: 256 })).toBeCloseTo(2550, 5);
    pixels.fill(0);
    expect(readElevation(pixels, { px: 10, py: 10 })).toBeNull();
  });

  it("summerer stigning og fall uten å telle støy", () => {
    expect(sumAscent([100, 200, 300])).toEqual({ ascentM: 200, descentM: 0 });
    expect(sumAscent([300, 100])).toEqual({ ascentM: 0, descentM: 200 });
    expect(sumAscent([0, 100, 50, 120])).toEqual({ ascentM: 170, descentM: 50 });
    expect(sumAscent([100, 102, 99, 101, 98, 100])).toEqual({ ascentM: 0, descentM: 0 });
    // Støy på vei opp skal ikke øke stigningen.
    expect(sumAscent([0, 50, 47, 100, 98, 150])).toEqual({ ascentM: 150, descentM: 0 });
    expect(sumAscent([])).toEqual({ ascentM: 0, descentM: 0 });
  });

  it("gir like mye stigning som fall fram og tilbake", async () => {
    const profile = await buildElevationProfile(route, async ({ y }) =>
      tile((_, row) => 5000 - ((y % 16) * SIZE + row)),
    );
    expect(profile).not.toBeNull();
    expect(profile!.ascentM).toBeGreaterThan(100);
    expect(profile!.ascentM).toBeCloseTo(profile!.descentM, 1);
    expect(profile!.highestM - profile!.lowestM).toBeCloseTo(profile!.ascentM, 1);
  });

  it("gir ingen profil når en flis mangler", async () => {
    let calls = 0;
    const profile = await buildElevationProfile(route, async () =>
      calls++ === 0 ? null : tile(() => 500),
    );
    expect(profile).toBeNull();
    expect(await buildElevationProfile(route.slice(0, 1), async () => null)).toBeNull();
  });

  it("klipper ut en del av høydekurven med beregnede ender", () => {
    const samples = [0, 1, 2, 3].map((km) => ({
      lat: 61,
      lng: 7,
      distanceKm: km,
      elevationM: km * 100,
    }));
    const part = sliceProfile(samples, 0.5, 2.25);
    expect(part.map(({ distanceKm }) => distanceKm)).toEqual([0.5, 1, 2, 2.25]);
    expect(part.map(({ elevationM }) => elevationM)).toEqual([50, 100, 200, 225]);
    expect(sliceProfile(samples, 0, 3)).toHaveLength(4);
    // Terrengvarselet kan ha en ørliten avrundingsforskjell på slutten av ruta.
    expect(sliceProfile(samples, 2.5, 3.0000001).at(-1)!.elevationM).toBe(300);
  });
});
