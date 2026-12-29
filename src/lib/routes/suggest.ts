import { routeLengthKm, type RoutePoint } from "@/lib/preferences/routes";
import {
  decodeTerrarium,
  toTilePosition,
  type TilePixels,
  type TilePosition,
} from "@/lib/routes/elevation";
import { classifyPixel, type TerrainLayer } from "@/lib/routes/terrain-check";

/** Én celle er én piksel på dette nivået, omtrent 9 m rundt Sogndal. */
const GRID_ZOOM = 13;
const TILE_SIZE = 256;
export const SUGGEST_MAX_KM = 15;
/** Enkeltpiksler med ukjent farge sperres. Er det flere, stoler vi ikke på kartet. */
const MAX_UNKNOWN_SHARE = 0.01;
const PARALLEL_TILES = 6;
const MIN_MARGIN_KM = 1.5;
const MAX_MARGIN_KM = 3;

/** 100 høydemeter koster like mye som 1 km, slik som i tidsanslaget. */
const CLIMB_COST = 10;
/** Tillegg per meter. Skredterreng er ikke sperret, for noen mål kan bare nås gjennom det. */
const STEEP_COST = 25;
const RUNOUT_COST = 8;
/** Naboceller til bratt terreng, siden kartene ikke er nøyaktige på meteren. */
const NEAR_STEEP_COST = 2;

export const CELL_STEEP = 1;
export const CELL_RUNOUT = 2;
export const CELL_NEAR_STEEP = 4;
/** Utenfor søkeområdet, hav eller uten data. */
export const CELL_BLOCKED = 8;

export interface SuggestGrid {
  readonly width: number;
  readonly height: number;
  readonly cellM: number;
  readonly elevation: Float32Array;
  readonly flags: Uint8Array;
}

export interface SuggestPlan {
  readonly tiles: readonly TilePosition[];
  readonly minX: number;
  readonly minY: number;
  readonly columns: number;
  readonly rows: number;
  readonly cellM: number;
  readonly start: number;
  readonly goal: number;
}

export type SuggestLayer = TerrainLayer | "elevation";
export type SuggestError = "too-far" | "missing-data" | "no-route" | "too-many-points";
export type SuggestResult =
  | { readonly ok: true; readonly points: readonly RoutePoint[] }
  | { readonly ok: false; readonly error: SuggestError };

/** Avstand i flisenheter fra et punkt til linjen mellom start og mål. */
function distanceToLine(
  x: number,
  y: number,
  a: { readonly x: number; readonly y: number },
  b: { readonly x: number; readonly y: number },
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length2 = dx * dx + dy * dy;
  const t =
    length2 === 0
      ? 0
      : Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / length2));
  return Math.hypot(x - (a.x + dx * t), y - (a.y + dy * t));
}

/** Flisene som trengs for et belte rundt linjen fra start til mål. `null` når det er for langt. */
export function planSuggestion(start: RoutePoint, goal: RoutePoint): SuggestPlan | null {
  const distanceKm = routeLengthKm([start, goal]);
  if (distanceKm > SUGGEST_MAX_KM) return null;
  const marginKm = Math.min(MAX_MARGIN_KM, Math.max(MIN_MARGIN_KM, distanceKm * 0.3));
  const latitude = (((start.lat + goal.lat) / 2) * Math.PI) / 180;
  const tileKm = (40_075.017 * Math.cos(latitude)) / 2 ** GRID_ZOOM;
  const margin = marginKm / tileKm;

  const from = toTilePosition(start, GRID_ZOOM);
  const to = toTilePosition(goal, GRID_ZOOM);
  const a = { x: from.x + from.px / TILE_SIZE, y: from.y + from.py / TILE_SIZE };
  const b = { x: to.x + to.px / TILE_SIZE, y: to.y + to.py / TILE_SIZE };
  const minX = Math.floor(Math.min(a.x, b.x) - margin);
  const minY = Math.floor(Math.min(a.y, b.y) - margin);
  const columns = Math.floor(Math.max(a.x, b.x) + margin) - minX + 1;
  const rows = Math.floor(Math.max(a.y, b.y) + margin) - minY + 1;

  const tiles: TilePosition[] = [];
  for (let y = minY; y < minY + rows; y += 1) {
    for (let x = minX; x < minX + columns; x += 1) {
      // En flis tas med når den kan ha noe innenfor beltet.
      if (distanceToLine(x + 0.5, y + 0.5, a, b) > margin + Math.SQRT1_2) continue;
      tiles.push({ key: `${GRID_ZOOM}/${x}/${y}`, z: GRID_ZOOM, x, y, px: 0, py: 0 });
    }
  }
  const width = columns * TILE_SIZE;
  const toCell = ({ x, y, px, py }: TilePosition) =>
    ((y - minY) * TILE_SIZE + Math.floor(py)) * width +
    (x - minX) * TILE_SIZE +
    Math.floor(px);
  return {
    tiles,
    minX,
    minY,
    columns,
    rows,
    cellM: (tileKm * 1000) / TILE_SIZE,
    start: toCell(from),
    goal: toCell(to),
  };
}

/** Midten av en celle som kartposisjon. */
export function cellToPoint(plan: SuggestPlan, cell: number): RoutePoint {
  const width = plan.columns * TILE_SIZE;
  const scale = 2 ** GRID_ZOOM;
  const x = plan.minX + ((cell % width) + 0.5) / TILE_SIZE;
  const y = plan.minY + (Math.floor(cell / width) + 0.5) / TILE_SIZE;
  return {
    lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / scale))) * 180) / Math.PI,
    lng: (x / scale) * 360 - 180,
  };
}

/**
 * Leser flisene inn i ett rutenett. `null` når en flis mangler, eller når bratthetskartet
 * ikke ser ut til å dekke området, så appen ikke gjetter at terrenget er slakt.
 */
export async function buildSuggestGrid(
  plan: SuggestPlan,
  loadTile: (layer: SuggestLayer, tile: TilePosition) => Promise<TilePixels | null>,
  onProgress: (share: number) => void = () => {},
): Promise<SuggestGrid | null> {
  const width = plan.columns * TILE_SIZE;
  const height = plan.rows * TILE_SIZE;
  const elevation = new Float32Array(width * height);
  const flags = new Uint8Array(width * height).fill(CELL_BLOCKED);
  let done = 0;
  let steepCells = 0;
  let unknownCells = 0;

  const readTile = async (tile: TilePosition): Promise<boolean> => {
    const layers = await Promise.all(
      (["elevation", "steep", "runout"] as const).map((layer) =>
        loadTile(layer, tile).catch(() => null),
      ),
    );
    const [dem, steep, runout] = layers;
    if (!dem || !steep || !runout) return false;
    const left = (tile.x - plan.minX) * TILE_SIZE;
    const top = (tile.y - plan.minY) * TILE_SIZE;
    for (let i = 0; i < TILE_SIZE * TILE_SIZE; i += 1) {
      const p = i * 4;
      const cell = (top + Math.floor(i / TILE_SIZE)) * width + left + (i % TILE_SIZE);
      const meters = decodeTerrarium(dem[p], dem[p + 1], dem[p + 2], dem[p + 3]);
      const steepClass = classifyPixel(
        "steep",
        steep[p],
        steep[p + 1],
        steep[p + 2],
        steep[p + 3],
      );
      const runoutClass = classifyPixel(
        "runout",
        runout[p],
        runout[p + 1],
        runout[p + 2],
        runout[p + 3],
      );
      if (meters === null || steepClass === "unknown" || runoutClass === "unknown") {
        unknownCells += 1;
        continue;
      }
      // Havnivå er sjø i flisene. En rute over fjorden er aldri et brukbart forslag.
      if (meters === 0) continue;
      elevation[cell] = meters;
      flags[cell] =
        (steepClass === "hit" ? CELL_STEEP : 0) | (runoutClass === "hit" ? CELL_RUNOUT : 0);
      if (steepClass === "hit") steepCells += 1;
    }
    done += 1;
    onProgress(done / plan.tiles.length);
    return true;
  };

  // Få om gangen, så trege nett ikke gir tidsavbrudd på fliser som står i kø.
  const queue = [...plan.tiles];
  let missing = false;
  const readQueue = async () => {
    for (let tile = queue.shift(); tile && !missing; tile = queue.shift()) {
      if (!(await readTile(tile))) missing = true;
    }
  };
  await Promise.all(Array.from({ length: PARALLEL_TILES }, readQueue));
  if (missing || unknownCells > flags.length * MAX_UNKNOWN_SHARE) return null;
  const grid = { width, height, cellM: plan.cellM, elevation, flags };
  if (steepCells === 0 && hasSteepElevation(grid)) return null;
  markNearSteep(grid);
  return grid;
}

/** Terrengmodellen har tydelig bratt terreng, for eksempel der NVEs kart ikke dekker. */
function hasSteepElevation({
  width,
  height,
  cellM,
  elevation,
  flags,
}: SuggestGrid): boolean {
  let count = 0;
  for (let y = 0; y < height - 2; y += 1) {
    for (let x = 0; x < width - 2; x += 1) {
      const cell = y * width + x;
      const right = cell + 2;
      const down = cell + 2 * width;
      if ((flags[cell] | flags[right] | flags[down]) & CELL_BLOCKED) continue;
      const rise = Math.hypot(
        elevation[right] - elevation[cell],
        elevation[down] - elevation[cell],
      );
      // Omtrent 35 grader, godt over der kartet skulle hatt farge.
      if (rise / (2 * cellM) > 0.7) count += 1;
    }
  }
  return count > 50;
}

function markNearSteep({ width, height, flags }: SuggestGrid): void {
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const cell = y * width + x;
      if (!(flags[cell] & CELL_STEEP)) continue;
      for (const neighbour of [cell - 1, cell + 1, cell - width, cell + width]) {
        flags[neighbour] |= CELL_NEAR_STEEP;
      }
    }
  }
}

function dangerCost(flag: number): number {
  return (
    (flag & CELL_STEEP ? STEEP_COST : flag & CELL_NEAR_STEEP ? NEAR_STEEP_COST : 0) +
    (flag & CELL_RUNOUT ? RUNOUT_COST : 0)
  );
}

/** Minste kostnad først. Egne tabeller, siden søket kan ha millioner av celler. */
class CellHeap {
  private cells = new Int32Array(1024);
  private costs = new Float64Array(1024);
  size = 0;

  push(cell: number, cost: number): void {
    if (this.size === this.cells.length) {
      const cells = new Int32Array(this.size * 2);
      const costs = new Float64Array(this.size * 2);
      cells.set(this.cells);
      costs.set(this.costs);
      this.cells = cells;
      this.costs = costs;
    }
    let i = this.size;
    this.size += 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.costs[parent] <= cost) break;
      this.cells[i] = this.cells[parent];
      this.costs[i] = this.costs[parent];
      i = parent;
    }
    this.cells[i] = cell;
    this.costs[i] = cost;
  }

  pop(): number {
    const top = this.cells[0];
    this.size -= 1;
    const cell = this.cells[this.size];
    const cost = this.costs[this.size];
    let i = 0;
    for (;;) {
      let child = 2 * i + 1;
      if (child >= this.size) break;
      if (child + 1 < this.size && this.costs[child + 1] < this.costs[child]) child += 1;
      if (this.costs[child] >= cost) break;
      this.cells[i] = this.cells[child];
      this.costs[i] = this.costs[child];
      i = child;
    }
    this.cells[i] = cell;
    this.costs[i] = cost;
    return top;
  }
}

/** A* fra start til mål. Gir cellene langs ruta, eller `null` når målet ikke kan nås. */
export function findPath(
  { width, height, cellM, elevation, flags }: SuggestGrid,
  start: number,
  goal: number,
  avoidTerrain = true,
): readonly number[] | null {
  if ((flags[start] | flags[goal]) & CELL_BLOCKED) return null;
  const goalX = goal % width;
  const goalY = Math.floor(goal / width);
  const costs = new Float64Array(width * height).fill(Infinity);
  const parents = new Int32Array(width * height).fill(-1);
  const closed = new Uint8Array(width * height);
  const diagonal = Math.SQRT2 - 1;
  const danger = avoidTerrain ? dangerCost : () => 0;
  // Aldri høyere enn den virkelige kostnaden, så første treff er den billigste ruta.
  const estimate = (x: number, y: number, cell: number) => {
    const dx = Math.abs(x - goalX);
    const dy = Math.abs(y - goalY);
    return (
      (Math.max(dx, dy) + diagonal * Math.min(dx, dy)) * cellM +
      CLIMB_COST * Math.max(0, elevation[goal] - elevation[cell])
    );
  };

  const heap = new CellHeap();
  costs[start] = 0;
  heap.push(start, 0);
  while (heap.size > 0) {
    const cell = heap.pop();
    if (closed[cell]) continue;
    closed[cell] = 1;
    if (cell === goal) break;
    const x = cell % width;
    const y = (cell - x) / width;
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const nx = x + dx;
        const ny = y + dy;
        if ((dx === 0 && dy === 0) || nx < 0 || ny < 0 || nx >= width || ny >= height)
          continue;
        const next = ny * width + nx;
        if (closed[next] || flags[next] & CELL_BLOCKED) continue;
        const length = (dx !== 0 && dy !== 0 ? Math.SQRT2 : 1) * cellM;
        const cost =
          costs[cell] +
          length * (1 + (danger(flags[cell]) + danger(flags[next])) / 2) +
          CLIMB_COST * Math.max(0, elevation[next] - elevation[cell]);
        if (cost >= costs[next]) continue;
        costs[next] = cost;
        parents[next] = cell;
        heap.push(next, cost + estimate(nx, ny, next));
      }
    }
  }
  if (!closed[goal]) return null;
  const path = [goal];
  while (path[path.length - 1] !== start) path.push(parents[path[path.length - 1]]);
  return path.reverse();
}

/** Skredkostnaden langs den rette linjen mellom to celler. `Infinity` når den er sperret. */
function lineDanger({ width, flags }: SuggestGrid, from: number, to: number): number {
  const x0 = from % width;
  const y0 = Math.floor(from / width);
  const dx = (to % width) - x0;
  const dy = Math.floor(to / width) - y0;
  // To prøver per celle, så linjen ikke hopper over et hjørne.
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 2));
  const stepLength = Math.hypot(dx, dy) / steps;
  let danger = 0;
  for (let i = 0; i <= steps; i += 1) {
    const flag =
      flags[Math.round(y0 + (dy * i) / steps) * width + Math.round(x0 + (dx * i) / steps)];
    if (flag & CELL_BLOCKED) return Infinity;
    danger += dangerCost(flag) * stepLength;
  }
  return danger;
}

/**
 * Forenkler til høyst `maxPoints` celler. Et rett stykke godtas bare når det holder seg nær
 * den beregnede ruta og ikke går mer gjennom skredterreng enn den gjorde.
 */
export function simplifyPath(
  grid: SuggestGrid,
  path: readonly number[],
  maxPoints: number,
): readonly number[] | null {
  const { width } = grid;
  const at = (cell: number) => ({ x: cell % width, y: Math.floor(cell / width) });
  const dangers = [0];
  for (let i = 1; i < path.length; i += 1) {
    dangers.push(dangers[i - 1] + lineDanger(grid, path[i - 1], path[i]));
  }
  for (let tolerance = 1.5; tolerance <= 12; tolerance *= 2) {
    const kept = [path[0]];
    let from = 0;
    while (from < path.length - 1) {
      let to = from + 1;
      for (let candidate = from + 2; candidate < path.length; candidate += 1) {
        const a = at(path[from]);
        const b = at(path[candidate]);
        let near = true;
        for (let i = from + 1; i < candidate && near; i += 1) {
          const { x, y } = at(path[i]);
          near = distanceToLine(x, y, a, b) <= tolerance;
        }
        if (!near) break;
        const allowed = dangers[candidate] - dangers[from];
        if (lineDanger(grid, path[from], path[candidate]) <= allowed + 1e-6) to = candidate;
      }
      kept.push(path[to]);
      from = to;
    }
    if (kept.length <= maxPoints) return kept;
  }
  return null;
}

/**
 * Punktene etter `start` fram til og med `goal`, høyst `room` stykker. Uten
 * `avoidTerrain` teller bare lengde og stigning.
 */
export async function suggestRoute(
  start: RoutePoint,
  goal: RoutePoint,
  options: { readonly room: number; readonly avoidTerrain: boolean },
  loadTile: (layer: SuggestLayer, tile: TilePosition) => Promise<TilePixels | null>,
  onProgress?: (share: number) => void,
): Promise<SuggestResult> {
  const plan = planSuggestion(start, goal);
  if (!plan) return { ok: false, error: "too-far" };
  const grid = await buildSuggestGrid(plan, loadTile, onProgress);
  if (!grid) return { ok: false, error: "missing-data" };
  const path = findPath(grid, plan.start, plan.goal, options.avoidTerrain);
  if (!path) return { ok: false, error: "no-route" };
  const simple = simplifyPath(grid, path, options.room + 1);
  if (!simple) return { ok: false, error: "too-many-points" };
  const between = simple.slice(1, -1).map((cell) => cellToPoint(plan, cell));
  return { ok: true, points: [...between, goal] };
}
