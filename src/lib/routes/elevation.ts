import { TERRAIN_DEM_CONFIG } from "@/config/terrain";
import { routeLengthKm, type RoutePoint } from "@/lib/preferences/routes";

const SAMPLE_STEP_M = 20;
const MAX_SAMPLES = 2000;
/** Grovere fliser brukes på lange ruter, så én rute ikke laster ned hundrevis. */
const MAX_TILES = 40;
const MIN_ZOOM = 9;
/** Svingninger mindre enn dette regnes som støy i terrengmodellen, ikke som stigning. */
export const ELEVATION_NOISE_M = 5;
/** Havdybder er med i flisene, men ingenting i Norge er dypere enn dette. */
const NO_DATA_BELOW_M = -5000;

export interface ElevationSample extends RoutePoint {
  readonly distanceKm: number;
  readonly elevationM: number;
}

export interface ElevationProfile {
  readonly samples: readonly ElevationSample[];
  readonly ascentM: number;
  readonly descentM: number;
  readonly highestM: number;
  readonly lowestM: number;
}

export interface TilePosition {
  readonly key: string;
  readonly z: number;
  readonly x: number;
  readonly y: number;
  /** Posisjon i flisen i piksler. */
  readonly px: number;
  readonly py: number;
}

/** RGBA-verdiene i en flis, rad for rad. */
export type TilePixels = Uint8ClampedArray;

/** Høyde fra en Terrarium-piksel. Havbunn gir 0, og piksler uten data gir `null`. */
export function decodeTerrarium(r: number, g: number, b: number, a = 255): number | null {
  const elevation = r * 256 + g + b / 256 - 32768;
  if (a === 0 || elevation < NO_DATA_BELOW_M) return null;
  return Math.max(0, elevation);
}

/** Punkter med jevn avstand langs ruta. Rutepunktene selv er alltid med. */
export function sampleRoute(
  points: readonly RoutePoint[],
): readonly (RoutePoint & { readonly distanceKm: number })[] {
  if (points.length === 0) return [];
  const stepKm = Math.max(SAMPLE_STEP_M / 1000, routeLengthKm(points) / MAX_SAMPLES);
  const samples = [{ ...points[0], distanceKm: 0 }];
  let distance = 0;
  for (let i = 1; i < points.length; i += 1) {
    const from = points[i - 1];
    const to = points[i];
    const length = routeLengthKm([from, to]);
    const steps = Math.max(1, Math.ceil(length / stepKm));
    for (let step = 1; step <= steps; step += 1) {
      const t = step / steps;
      samples.push({
        lat: from.lat + (to.lat - from.lat) * t,
        lng: from.lng + (to.lng - from.lng) * t,
        distanceKm: distance + length * t,
      });
    }
    distance += length;
  }
  return samples;
}

export function toTilePosition({ lat, lng }: RoutePoint, z: number): TilePosition {
  const scale = 2 ** z;
  const sin = Math.sin((lat * Math.PI) / 180);
  const worldX = ((lng + 180) / 360) * scale;
  const worldY = (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale;
  const x = Math.min(scale - 1, Math.floor(worldX));
  const y = Math.min(scale - 1, Math.max(0, Math.floor(worldY)));
  const { tileSize } = TERRAIN_DEM_CONFIG;
  return {
    key: `${z}/${x}/${y}`,
    z,
    x,
    y,
    px: (worldX - x) * tileSize,
    py: (worldY - y) * tileSize,
  };
}

/** Mest detaljerte zoomnivå der ruta dekkes av et rimelig antall fliser. */
export function chooseTilePositions(
  points: readonly RoutePoint[],
): readonly TilePosition[] | null {
  for (let z = TERRAIN_DEM_CONFIG.maxzoom; z >= MIN_ZOOM; z -= 1) {
    const positions = points.map((point) => toTilePosition(point, z));
    if (new Set(positions.map(({ key }) => key)).size <= MAX_TILES) return positions;
  }
  return null;
}

/** Interpolerer mellom de fire nærmeste pikslene. `null` når en av dem mangler data. */
export function readElevation(
  pixels: TilePixels,
  { px, py }: Pick<TilePosition, "px" | "py">,
): number | null {
  const size = TERRAIN_DEM_CONFIG.tileSize;
  const clamp = (value: number) => Math.min(size - 1, Math.max(0, value));
  // Verdien i en piksel gjelder midten av den.
  const x = clamp(px - 0.5);
  const y = clamp(py - 0.5);
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = clamp(x0 + 1);
  const y1 = clamp(y0 + 1);
  const at = (col: number, row: number) => {
    const i = (row * size + col) * 4;
    return decodeTerrarium(pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]);
  };
  const [a, b, c, d] = [at(x0, y0), at(x1, y0), at(x0, y1), at(x1, y1)];
  if (a === null || b === null || c === null || d === null) return null;
  const tx = x - x0;
  const ty = y - y0;
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
}

/**
 * Samlet stigning og fall. En retningsendring telles først når den er større enn
 * `ELEVATION_NOISE_M`, så små hopp i modellen ikke blåser opp tallene og toppene beholdes.
 */
export function sumAscent(
  elevations: readonly number[],
  noise: number = ELEVATION_NOISE_M,
): { readonly ascentM: number; readonly descentM: number } {
  let ascentM = 0;
  let descentM = 0;
  if (elevations.length === 0) return { ascentM, descentM };
  // Siste bekreftede vendepunkt og ytterpunktet etter det.
  let turn = elevations[0];
  let low = turn;
  let high = turn;
  let direction = 0;
  for (const elevation of elevations) {
    low = Math.min(low, elevation);
    high = Math.max(high, elevation);
    if (direction >= 0 && high - elevation >= noise) {
      ascentM += high - turn;
      turn = high;
      low = elevation;
      direction = -1;
    } else if (direction <= 0 && elevation - low >= noise) {
      descentM += turn - low;
      turn = low;
      high = elevation;
      direction = 1;
    }
  }
  if (direction > 0) ascentM += high - turn;
  if (direction < 0) descentM += turn - low;
  return { ascentM, descentM };
}

/**
 * Bygger høydeprofilen. `null` når noe av ruta mangler høyde, så en ufullstendig profil
 * aldri vises som om den gjaldt hele ruta.
 */
export async function buildElevationProfile(
  points: readonly RoutePoint[],
  loadTile: (tile: TilePosition) => Promise<TilePixels | null>,
): Promise<ElevationProfile | null> {
  if (points.length < 2) return null;
  const route = sampleRoute(points);
  const positions = chooseTilePositions(route);
  if (!positions) return null;
  const tiles = new Map(positions.map((position) => [position.key, position]));
  const pixels = new Map(
    await Promise.all(
      [...tiles].map(async ([key, tile]) => [key, await loadTile(tile)] as const),
    ),
  );
  const samples: ElevationSample[] = [];
  for (const [i, position] of positions.entries()) {
    const tile = pixels.get(position.key);
    const elevationM = tile ? readElevation(tile, position) : null;
    if (elevationM === null) return null;
    samples.push({ ...route[i], elevationM });
  }
  const elevations = samples.map((sample) => sample.elevationM);
  return {
    samples,
    ...sumAscent(elevations),
    highestM: elevations.reduce((a, b) => Math.max(a, b)),
    lowestM: elevations.reduce((a, b) => Math.min(a, b)),
  };
}

export function terrainTileUrl({ z, x, y }: Pick<TilePosition, "z" | "x" | "y">): string {
  return TERRAIN_DEM_CONFIG.tiles[0]
    .replace("{z}", String(z))
    .replace("{x}", String(x))
    .replace("{y}", String(y));
}

/** Høydekurven fra `startKm` til `endKm`, med beregnede endepunkter mellom prøvene. */
export function sliceProfile(
  samples: readonly ElevationSample[],
  startKm: number,
  endKm: number,
): readonly Pick<ElevationSample, "distanceKm" | "elevationM">[] {
  const at = (km: number) => {
    const next = samples.findIndex(({ distanceKm }) => distanceKm >= km);
    if (next <= 0) return samples.at(next)!;
    const a = samples[next - 1];
    const b = samples[next];
    const t = (km - a.distanceKm) / (b.distanceKm - a.distanceKm);
    return { distanceKm: km, elevationM: a.elevationM + (b.elevationM - a.elevationM) * t };
  };
  return [
    at(startKm),
    ...samples.filter(({ distanceKm }) => distanceKm > startKm && distanceKm < endKm),
    at(endKm),
  ];
}
