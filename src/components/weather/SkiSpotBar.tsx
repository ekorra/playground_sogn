"use client";

import { SOGNDAL_SKI_SPOTS, type SkiSpot } from "@/config/ski-spots";
import { joinClasses } from "@/lib/ui/primitives";

interface SkiSpotBarProps {
  readonly selectedSpotId: string | null;
  readonly onSelectSpot: (spot: SkiSpot) => void;
  readonly embedded?: boolean;
}

export function SkiSpotBar({
  selectedSpotId,
  onSelectSpot,
  embedded = false,
}: SkiSpotBarProps) {
  return (
    <section
      role="region"
      aria-label="Hurtigvalg for skisteder og topper"
      className={joinClasses(
        "rounded-card border border-line bg-surface p-3.5 text-ink",
        embedded ? "w-full" : "shadow-map-control",
      )}
    >
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-muted">
          Topper & skisteder
        </span>
        <span className="text-xs text-muted">eller klikk i kartet</span>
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
              className={joinClasses(
                "ui-focus-ring inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-button border px-2.5 py-1 text-[13px] font-semibold transition-colors",
                isSelected
                  ? "border-ink bg-ink text-surface"
                  : "border-line bg-fill text-ink hover:bg-fill-strong",
              )}
            >
              <span>{spot.name}</span>
              <span
                className={joinClasses(
                  "text-xs font-medium",
                  isSelected ? "text-on-ink-muted" : "text-muted",
                )}
              >
                {spot.elevationM}m
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
