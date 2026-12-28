import type { RoutePoint } from "@/lib/preferences/routes";

const METERS_PER_DEGREE = 111_320;

/** Avstand i meter fra `p` til linjestykket `a`–`b`, i et flatt utsnitt rundt `p`. */
function distanceToSegment(p: RoutePoint, a: RoutePoint, b: RoutePoint): number {
  const scaleX = METERS_PER_DEGREE * Math.cos((p.lat * Math.PI) / 180);
  const ax = (a.lng - p.lng) * scaleX;
  const ay = (a.lat - p.lat) * METERS_PER_DEGREE;
  const dx = (b.lng - a.lng) * scaleX;
  const dy = (b.lat - a.lat) * METERS_PER_DEGREE;
  const lengthSquared = dx * dx + dy * dy;
  const t =
    lengthSquared === 0
      ? 0
      : Math.min(1, Math.max(0, -(ax * dx + ay * dy) / lengthSquared));
  return Math.hypot(ax + t * dx, ay + t * dy);
}

/**
 * Forenkler til høyst `maxPoints` med Douglas–Peucker. Hvert punkt får avviket det ville
 * blitt beholdt ved, og de viktigste punktene beholdes. Start og slutt er alltid med.
 */
export function simplifyToCount(
  points: readonly RoutePoint[],
  maxPoints: number,
): readonly RoutePoint[] {
  if (points.length <= maxPoints || maxPoints < 2) return points;
  const last = points.length - 1;
  const weight = new Float64Array(points.length);
  weight[0] = Infinity;
  weight[last] = Infinity;
  const stack: [number, number, number][] = [[0, last, Infinity]];
  while (stack.length > 0) {
    const [start, end, limit] = stack.pop()!;
    if (end - start < 2) continue;
    let farthest = start + 1;
    let max = -1;
    for (let i = start + 1; i < end; i += 1) {
      const d = distanceToSegment(points[i], points[start], points[end]);
      if (d > max) {
        max = d;
        farthest = i;
      }
    }
    // Et punkt kan ikke veie mer enn punktet som delte stykket, ellers mister det rammen sin.
    const value = Math.min(max, limit);
    weight[farthest] = value;
    stack.push([start, farthest, value], [farthest, end, value]);
  }
  const keep = new Set(
    Array.from(weight.keys())
      .sort((a, b) => weight[b] - weight[a] || a - b)
      .slice(0, maxPoints),
  );
  keep.add(last);
  return points.filter((_, i) => keep.has(i));
}
