import { COMPASS_DIRECTIONS } from "@/config/avalanche";
import { describeExpositions } from "@/lib/avalanche/expositions";
import { COLOR_TOKENS } from "@/lib/ui/tokens";
import type { CompassDirection } from "@/types/avalanche";

interface AspectCompassProps {
  readonly exposed: readonly CompassDirection[];
  readonly size?: number;
}

const CENTER = 50;
const OUTER_RADIUS = 34;
const INNER_RADIUS = 10;

function polarToCartesian(angleDeg: number, radius: number): [number, number] {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return [CENTER + radius * Math.cos(rad), CENTER + radius * Math.sin(rad)];
}

function buildWedgePath(index: number): string {
  const startAngle = index * 45 - 22.5;
  const endAngle = index * 45 + 22.5;
  const [x1, y1] = polarToCartesian(startAngle, OUTER_RADIUS);
  const [x2, y2] = polarToCartesian(endAngle, OUTER_RADIUS);
  const [x3, y3] = polarToCartesian(endAngle, INNER_RADIUS);
  const [x4, y4] = polarToCartesian(startAngle, INNER_RADIUS);

  return [
    `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
    `A ${OUTER_RADIUS} ${OUTER_RADIUS} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
    `L ${x3.toFixed(2)} ${y3.toFixed(2)}`,
    `A ${INNER_RADIUS} ${INNER_RADIUS} 0 0 0 ${x4.toFixed(2)} ${y4.toFixed(2)}`,
    "Z",
  ].join(" ");
}

export function AspectCompass({ exposed, size = 60 }: AspectCompassProps) {
  const exposedSet = new Set<CompassDirection>(exposed);
  const label = describeExpositions(exposed);

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className="shrink-0"
    >
      {COMPASS_DIRECTIONS.map((direction, index) => {
        const isExposed = exposedSet.has(direction);
        return (
          <path
            key={direction}
            d={buildWedgePath(index)}
            fill={isExposed ? COLOR_TOKENS.aspectDanger : COLOR_TOKENS.fillStrong}
            stroke={COLOR_TOKENS.surface}
            strokeWidth={1.5}
          />
        );
      })}
      <circle cx={CENTER} cy={CENTER} r={INNER_RADIUS} fill={COLOR_TOKENS.surface} />
      <text
        x={CENTER}
        y={12}
        textAnchor="middle"
        fontSize={12}
        fontWeight={800}
        fill={COLOR_TOKENS.ink}
      >
        N
      </text>
      <text
        x={CENTER}
        y={97}
        textAnchor="middle"
        fontSize={12}
        fontWeight={700}
        fill={COLOR_TOKENS.muted}
      >
        S
      </text>
      <text
        x={6}
        y={54}
        textAnchor="middle"
        fontSize={12}
        fontWeight={700}
        fill={COLOR_TOKENS.muted}
      >
        V
      </text>
      <text
        x={93}
        y={54}
        textAnchor="middle"
        fontSize={12}
        fontWeight={700}
        fill={COLOR_TOKENS.muted}
      >
        Ø
      </text>
    </svg>
  );
}
