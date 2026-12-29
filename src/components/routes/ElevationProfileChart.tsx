"use client";

import { type KeyboardEvent, type PointerEvent, useId, useMemo, useState } from "react";
import { StatusNote } from "@/components/ui/StatusNote";
import type { ElevationProfileState } from "@/hooks/useElevationProfile";
import { formatNumber } from "@/lib/format";
import type { RoutePoint } from "@/lib/preferences/routes";
import {
  sliceProfile,
  type ElevationProfile,
  type ElevationSample,
} from "@/lib/routes/elevation";
import {
  TERRAIN_MARK_COLOR,
  type TerrainCheck,
  type TerrainMark,
} from "@/lib/routes/terrain-check";

const WIDTH = 300;
const HEIGHT = 84;
/** Plass til den tykke streken øverst og nederst. */
const PADDING = 7;
/** Tegnes i denne rekkefølgen, så skredterreng alltid ligger øverst. */
const MARKS: readonly TerrainMark[] = [
  "clear",
  "runout-long",
  "runout-medium",
  "runout-short",
  "unchecked",
  "steep",
];
/** Minste høydeforskjell på aksen, så en flat tur ikke ser bratt ut. */
const MIN_RANGE_M = 100;

const meters = (value: number) => formatNumber(value, 0, "m");
const masl = (value: number) => formatNumber(value, 0, "moh.");

function findNearest(samples: readonly ElevationSample[], distanceKm: number): number {
  let low = 0;
  let high = samples.length - 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (samples[middle].distanceKm < distanceKm) low = middle + 1;
    else high = middle;
  }
  const before = Math.max(0, low - 1);
  return distanceKm - samples[before].distanceKm < samples[low].distanceKm - distanceKm
    ? before
    : low;
}

function Chart({
  profile,
  terrain,
  onHighlight,
}: {
  readonly profile: ElevationProfile;
  readonly terrain: TerrainCheck | null;
  readonly onHighlight: (point: RoutePoint | null) => void;
}) {
  const [index, setIndex] = useState<number | null>(null);
  const { samples, highestM, lowestM } = profile;
  const totalKm = samples[samples.length - 1].distanceKm;
  const range = Math.max(MIN_RANGE_M, highestM - lowestM);
  const toX = (km: number) => (totalKm > 0 ? (km / totalKm) * WIDTH : 0);
  const toY = (m: number) =>
    HEIGHT - PADDING - ((m - lowestM) / range) * (HEIGHT - 2 * PADDING);

  const toPath = (part: ReturnType<typeof sliceProfile>) =>
    part
      .map(
        ({ distanceKm, elevationM }, i) =>
          `${i === 0 ? "M" : "L"}${toX(distanceKm).toFixed(2)} ${toY(elevationM).toFixed(1)}`,
      )
      .join("");
  const line = useMemo(
    () => toPath(samples),
    // Skalaen følger av `profile`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [profile],
  );

  const markPaths = useMemo(
    () =>
      MARKS.map((mark) => ({
        mark,
        path: (terrain?.sections ?? [])
          .filter((section) => section.mark === mark)
          .map(({ startKm, endKm }) => toPath(sliceProfile(samples, startKm, endKm)))
          .join(""),
      })).filter(({ path }) => path !== ""),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [profile, terrain],
  );

  const highlight = (next: number | null) => {
    setIndex(next);
    onHighlight(next === null ? null : samples[next]);
  };
  const handlePointer = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    highlight(findNearest(samples, t * totalKm));
  };
  const handleKeyDown = (event: KeyboardEvent) => {
    const last = samples.length - 1;
    const step = Math.max(1, Math.round(last / 50));
    const current = index ?? 0;
    const next: Record<string, number> = {
      ArrowRight: current + step,
      ArrowUp: current + step,
      ArrowLeft: current - step,
      ArrowDown: current - step,
      Home: 0,
      End: last,
    };
    if (!(event.key in next)) return;
    event.preventDefault();
    highlight(Math.min(last, Math.max(0, next[event.key])));
  };

  const active = index === null ? null : samples[index];
  const describe = (sample: ElevationSample) =>
    `${formatNumber(sample.distanceKm, 1, "km")} · ${masl(sample.elevationM)}`;

  return (
    <div>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Sted langs ruta"
        aria-valuemin={0}
        aria-valuemax={Math.round(totalKm * 1000)}
        aria-valuenow={Math.round((active?.distanceKm ?? 0) * 1000)}
        aria-valuetext={describe(active ?? samples[0])}
        onPointerDown={handlePointer}
        onPointerMove={handlePointer}
        onPointerLeave={() => highlight(null)}
        onPointerCancel={() => highlight(null)}
        onBlur={() => highlight(null)}
        onKeyDown={handleKeyDown}
        className="ui-focus-ring cursor-crosshair touch-pan-y rounded-control-sm bg-fill"
      >
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          className="block h-[84px] w-full text-ink"
        >
          <path
            d={`${line}L${WIDTH} ${HEIGHT}L0 ${HEIGHT}Z`}
            fill="currentColor"
            fillOpacity={0.15}
          />
          <path
            d={line}
            fill="none"
            stroke="currentColor"
            strokeWidth={markPaths.length > 0 ? 7 : 2}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          {/* Samme farger som på ruta i kartet: mørk kant, og bredere i skredterreng. */}
          {markPaths.map(({ mark, path }) => (
            <g key={mark} fill="none" strokeLinejoin="round">
              {mark === "steep" ? (
                <path
                  d={path}
                  stroke="currentColor"
                  strokeWidth={10}
                  vectorEffect="non-scaling-stroke"
                />
              ) : null}
              <path
                d={path}
                stroke={mark === "unchecked" ? "#ffffff" : TERRAIN_MARK_COLOR[mark]}
                strokeWidth={mark === "steep" ? 7 : 4.5}
                strokeDasharray={mark === "unchecked" ? "5 5" : undefined}
                vectorEffect="non-scaling-stroke"
              />
            </g>
          ))}
          {active ? (
            <line
              x1={toX(active.distanceKm)}
              x2={toX(active.distanceKm)}
              y1={0}
              y2={HEIGHT}
              stroke="currentColor"
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
            />
          ) : null}
        </svg>
      </div>
      <p className="mt-1 text-[13px] text-muted">
        {active ? (
          <span className="font-semibold text-ink">{describe(active)}</span>
        ) : (
          "Omtrentlige høyder fra en terrengmodell."
        )}
      </p>
    </div>
  );
}

/** Stigning, fall, høyeste punkt og høydeprofil for en rute (Spec 23, del 5). */
export function ElevationProfileChart({
  elevation,
  terrain,
  onHighlight,
}: {
  readonly elevation: ElevationProfileState;
  readonly terrain: TerrainCheck | null;
  readonly onHighlight: (point: RoutePoint | null) => void;
}) {
  const headingId = useId();
  const { status, result: profile, retry } = elevation;
  if (status === "idle") return null;
  if (status === "unavailable") {
    return (
      <StatusNote tone="unconfigured" actionLabel="Prøv igjen" onAction={retry}>
        Høydeprofil er ikke tilgjengelig.
      </StatusNote>
    );
  }

  const stats = [
    ["Stigning", profile ? meters(profile.ascentM) : "–"],
    ["Fall", profile ? meters(profile.descentM) : "–"],
    ["Høyeste punkt", profile ? masl(profile.highestM) : "–"],
  ];
  return (
    <section
      data-testid="route-elevation"
      aria-labelledby={headingId}
      aria-busy={status === "loading"}
      className="space-y-2"
    >
      <h3 id={headingId} className="sr-only">
        Høydeprofil
      </h3>
      <dl className="flex flex-wrap justify-between gap-x-3 gap-y-1">
        {stats.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="text-sm font-semibold text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      {profile ? (
        <Chart profile={profile} terrain={terrain} onHighlight={onHighlight} />
      ) : (
        <div className="h-[96px] rounded-control-sm bg-fill motion-safe:animate-pulse">
          <span className="sr-only">Henter høyder</span>
        </div>
      )}
    </section>
  );
}
