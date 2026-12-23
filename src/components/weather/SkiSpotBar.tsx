"use client";

import { SOGNDAL_SKI_SPOTS, type SkiSpot } from "@/config/ski-spots";

interface SkiSpotBarProps {
  readonly selectedSpotId: string | null;
  readonly onSelectSpot: (spot: SkiSpot) => void;
}

export function SkiSpotBar({ selectedSpotId, onSelectSpot }: SkiSpotBarProps) {
  return (
    <section
      role="region"
      aria-label="Hurtigvalg for skisteder og topper"
      className="rounded-xl border border-slate-700/80 bg-slate-900/90 px-3 py-2 shadow-lg backdrop-blur"
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Værvarsel · Topper & skisteder
        </span>
        <span className="text-[10px] text-slate-500">eller klikk i kartet</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {SOGNDAL_SKI_SPOTS.map((spot) => {
          const isSelected = selectedSpotId === spot.id;
          return (
            <button
              key={spot.id}
              type="button"
              onClick={() => onSelectSpot(spot)}
              aria-pressed={isSelected}
              title={`${spot.name} (${spot.area}, ${spot.elevationM} moh.)`}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                isSelected
                  ? "border-sky-400 bg-sky-500/20 text-sky-200"
                  : "border-slate-700/90 bg-slate-800/80 text-slate-200 hover:bg-slate-700/90"
              }`}
            >
              <span>{spot.name}</span>
              <span className="font-mono text-[10px] text-slate-400">
                {spot.elevationM}m
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
