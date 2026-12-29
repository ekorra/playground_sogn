import { OVERLAY_LAYERS, RUNOUT_LEGEND, STEEPNESS_LEGEND } from "@/config/map-layers";
import { routeLengthKm, type RoutePoint } from "@/lib/preferences/routes";
import { toTilePosition, type TilePixels, type TilePosition } from "@/lib/routes/elevation";

const SAMPLE_STEP_M = 10;
/** Omtrent 5 m per piksel i Norge, finere enn terrengdataene bak NVEs kart. */
const CHECK_ZOOM = 14;
/** Lengre ruter kontrolleres ikke, så én rute ikke henter hundrevis av fliser. */
const MAX_TILES = 60;
const MAX_INTERVALS = 10_000;
/** Første klasse i bratthetskartet som regnes som skredterreng: 30–35°. */
const STEEP_FROM_COLOR = "#ffff00";

export type TerrainLayer = "steep" | "runout";
export type RunoutReach = "short" | "medium" | "long";
export type RunoutMark = `runout-${RunoutReach}`;
export type TerrainMark = "steep" | RunoutMark | "clear" | "unchecked";
export type PixelClass = "hit" | "clear" | "unknown";

/** Sammenhengende del av ruta med samme markering. Delene dekker hele ruta. */
export interface TerrainSection {
  readonly mark: TerrainMark;
  readonly startKm: number;
  readonly endKm: number;
  readonly points: readonly RoutePoint[];
}

export interface TerrainCheck {
  readonly steepM: number;
  readonly runoutM: number;
  /** `runoutM` fordelt på NVEs utløpsklasser. */
  readonly runoutByReachM: Readonly<Record<RunoutReach, number>>;
  readonly uncheckedM: number;
  readonly totalKm: number;
  readonly sections: readonly TerrainSection[];
}

function buildColors(layer: TerrainLayer): ReadonlyMap<string, PixelClass> {
  if (layer === "runout") {
    return new Map(RUNOUT_LEGEND.map(({ color }) => [color, "hit"]));
  }
  const from = STEEPNESS_LEGEND.findIndex(({ color }) => color === STEEP_FROM_COLOR);
  return new Map(
    STEEPNESS_LEGEND.map(({ color }, i) => [
      color,
      from >= 0 && i < from ? "clear" : "hit",
    ]),
  );
}

/** Rekkefølgen er den samme som i `RUNOUT_LEGEND`. */
const REACHES: readonly RunoutReach[] = ["short", "medium", "long"];
const REACH_BY_COLOR = new Map(RUNOUT_LEGEND.map(({ color }, i) => [color, REACHES[i]]));

/** Farger på ruta. Rødt er alt på 30° eller mer, og blått er de samme som i NVEs utløpskart. */
export const TERRAIN_MARK_COLOR: Readonly<
  Record<Exclude<TerrainMark, "unchecked">, string>
> = {
  steep: "#d7191c",
  "runout-short": RUNOUT_LEGEND[0].color,
  "runout-medium": RUNOUT_LEGEND[1].color,
  "runout-long": RUNOUT_LEGEND[2].color,
  // Ikke grønt: ingen treff i kartene betyr ikke at det er greit å gå.
  clear: "#eef1f2",
};

const COLORS: Record<TerrainLayer, ReadonlyMap<string, PixelClass>> = {
  steep: buildColors("steep"),
  runout: buildColors("runout"),
};

function toHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

/**
 * Klassen til en piksel i NVEs kart. Gjennomsiktig betyr ingen treff. En farge vi ikke
 * kjenner, gir `unknown`, så en endring hos NVE ikke fjerner varsler i stillhet.
 */
export function classifyPixel(
  layer: TerrainLayer,
  r: number,
  g: number,
  b: number,
  a: number,
): PixelClass {
  if (a === 0) return "clear";
  if (a !== 255) return "unknown";
  return COLORS[layer].get(toHex(r, g, b)) ?? "unknown";
}

interface Interval {
  readonly from: RoutePoint;
  readonly to: RoutePoint;
  readonly middle: RoutePoint;
  readonly startKm: number;
  readonly endKm: number;
}

function splitRoute(points: readonly RoutePoint[], stepKm: number): readonly Interval[] {
  const intervals: Interval[] = [];
  let distance = 0;
  for (let i = 1; i < points.length; i += 1) {
    const from = points[i - 1];
    const to = points[i];
    const length = routeLengthKm([from, to]);
    const steps = Math.max(1, Math.ceil(length / stepKm));
    const at = (t: number): RoutePoint => ({
      lat: from.lat + (to.lat - from.lat) * t,
      lng: from.lng + (to.lng - from.lng) * t,
    });
    for (let step = 0; step < steps; step += 1) {
      intervals.push({
        from: at(step / steps),
        to: at((step + 1) / steps),
        middle: at((step + 0.5) / steps),
        startKm: distance + (length * step) / steps,
        endKm: distance + (length * (step + 1)) / steps,
      });
    }
    distance += length;
  }
  return intervals;
}

type Pixel = readonly [r: number, g: number, b: number, a: number];

function readPixel(
  pixels: TilePixels | null | undefined,
  { px, py }: TilePosition,
): Pixel | null {
  if (!pixels) return null;
  const { tileSize } = OVERLAY_LAYERS.steepness;
  const i = (Math.floor(py) * tileSize + Math.floor(px)) * 4;
  return [pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]];
}

/**
 * Kontrollerer ruta mot NVEs kart over bratthet og utløp. Deler der minst ett av kartene
 * ikke kan leses, telles som ikke kontrollert, også når det andre kartet har treff.
 */
export async function checkTerrain(
  points: readonly RoutePoint[],
  loadTile: (layer: TerrainLayer, tile: TilePosition) => Promise<TilePixels | null>,
): Promise<TerrainCheck | null> {
  if (points.length < 2) return null;
  const totalKm = routeLengthKm(points);
  const tooLong = (totalKm * 1000) / SAMPLE_STEP_M > MAX_INTERVALS;
  const intervals = splitRoute(points, tooLong ? Infinity : SAMPLE_STEP_M / 1000);
  const positions = intervals.map(({ middle }) => toTilePosition(middle, CHECK_ZOOM));
  const tiles = new Map(positions.map((position) => [position.key, position]));
  const load = async (layer: TerrainLayer) =>
    new Map(
      tooLong || tiles.size > MAX_TILES
        ? []
        : await Promise.all(
            [...tiles].map(
              async ([key, tile]) =>
                [key, await loadTile(layer, tile).catch(() => null)] as const,
            ),
          ),
    );
  const [steepTiles, runoutTiles] = await Promise.all([load("steep"), load("runout")]);

  let steepKm = 0;
  const runoutKm = { short: 0, medium: 0, long: 0 };
  let uncheckedKm = 0;
  const sections: {
    mark: TerrainMark;
    startKm: number;
    endKm: number;
    points: RoutePoint[];
  }[] = [];
  for (const [i, interval] of intervals.entries()) {
    const position = positions[i];
    const steepPixel = readPixel(steepTiles.get(position.key), position);
    const runoutPixel = readPixel(runoutTiles.get(position.key), position);
    const steep = steepPixel ? classifyPixel("steep", ...steepPixel) : "unknown";
    const runout = runoutPixel ? classifyPixel("runout", ...runoutPixel) : "unknown";
    const [r, g, b] = runoutPixel ?? [0, 0, 0];
    const reach = runout === "hit" ? REACH_BY_COLOR.get(toHex(r, g, b)) : undefined;
    const length = interval.endKm - interval.startKm;
    const unchecked = steep === "unknown" || runout === "unknown";
    if (steep === "hit") steepKm += length;
    if (reach) runoutKm[reach] += length;
    if (unchecked) uncheckedKm += length;

    const mark: TerrainMark =
      steep === "hit"
        ? "steep"
        : reach
          ? `runout-${reach}`
          : unchecked
            ? "unchecked"
            : "clear";
    if (length === 0) continue;
    const previous = sections.at(-1);
    if (previous?.mark === mark && previous.endKm === interval.startKm) {
      previous.endKm = interval.endKm;
      previous.points.push(interval.to);
    } else {
      sections.push({
        mark,
        startKm: interval.startKm,
        endKm: interval.endKm,
        points: [interval.from, interval.to],
      });
    }
  }
  return {
    steepM: steepKm * 1000,
    runoutM: (runoutKm.short + runoutKm.medium + runoutKm.long) * 1000,
    runoutByReachM: {
      short: runoutKm.short * 1000,
      medium: runoutKm.medium * 1000,
      long: runoutKm.long * 1000,
    },
    uncheckedM: uncheckedKm * 1000,
    totalKm,
    sections,
  };
}

export interface TerrainFinding {
  readonly mark: TerrainMark;
  readonly text: string;
  readonly meters: number;
}

/** Tekstene i terrengvarselet. De skal aldri si noe om at en rute er grei å gå. */
export function describeTerrain(check: TerrainCheck): readonly TerrainFinding[] {
  const clearKm = check.sections
    .filter(({ mark }) => mark === "clear")
    .reduce((sum, { startKm, endKm }) => sum + endKm - startKm, 0);
  const findings: TerrainFinding[] = [
    {
      mark: "steep",
      text: "Skredterreng, 30° eller brattere",
      meters: check.steepM,
    },
    {
      mark: "runout-short",
      text: "Kort utløpssone for snøskred",
      meters: check.runoutByReachM.short,
    },
    {
      mark: "runout-medium",
      text: "Middels utløpssone for snøskred",
      meters: check.runoutByReachM.medium,
    },
    {
      mark: "runout-long",
      text: "Lang utløpssone for snøskred",
      meters: check.runoutByReachM.long,
    },
    { mark: "unchecked", text: "Ikke kontrollert", meters: check.uncheckedM },
    { mark: "clear", text: "Ingen treff i kartene", meters: clearKm * 1000 },
  ];
  return findings.filter(({ meters }) => meters > 0);
}

export const TERRAIN_NO_HITS_TEXT =
  "Ingen treff i NVEs kart over bratthet og utløp. Kartene gjelder bare Norge og kan ta feil, og du må vurdere forholdene selv.";
export const TERRAIN_HITS_NOTE =
  "Fra NVEs kart over bratthet og utløp. Kartene kan ta feil, og sier ikke noe om forholdene i dag.";
