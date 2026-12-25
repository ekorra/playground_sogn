"use client";

import { REGOBS_CATEGORY_META } from "@/config/avalanche";
import { joinClasses } from "@/lib/ui/primitives";
import type {
  RegobsObservationFeature,
  RegobsObservationsResponse,
} from "@/types/avalanche";

function formatShortObsTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("nb-NO", {
    timeZone: "Europe/Oslo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

interface RegobsObservationListProps {
  readonly open: boolean;
  readonly onToggleOpen: () => void;
  readonly filteredCount: number;
  readonly data: RegobsObservationsResponse | null;
  readonly selectedObservation: RegobsObservationFeature | null;
  readonly onSelectObservation: (feature: RegobsObservationFeature) => void;
  readonly embedded?: boolean;
}

export function RegobsObservationList({
  open,
  onToggleOpen,
  filteredCount,
  data,
  selectedObservation,
  onSelectObservation,
  embedded = false,
}: RegobsObservationListProps) {
  return (
    <div
      className={joinClasses(
        "pointer-events-auto flex flex-col gap-2",
        embedded ? "w-full items-stretch" : "items-end",
      )}
    >
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={open}
        className={joinClasses(
          "ui-focus-ring min-h-10 cursor-pointer rounded-button border border-outline bg-surface px-3 py-1.5 text-sm font-semibold text-ink transition-colors hover:bg-fill",
          embedded ? "w-full" : "shadow-map-control",
        )}
      >
        {open ? "Skjul liste" : `Vis liste (${filteredCount})`}
      </button>

      {open ? (
        <ul
          aria-label="Liste over filtrerte Regobs-observasjoner"
          className={joinClasses(
            "max-h-[35dvh] divide-y divide-line overflow-y-auto rounded-card border border-line bg-surface",
            embedded ? "w-full" : "w-[min(19rem,calc(100vw-1.5rem))] shadow-map-card",
          )}
        >
          {data?.features.map((feature) => {
            const meta = REGOBS_CATEGORY_META[feature.properties.primaryCategory];
            const isSelected =
              selectedObservation?.properties.regId === feature.properties.regId;
            return (
              <li key={feature.properties.regId}>
                <button
                  type="button"
                  onClick={() => onSelectObservation(feature)}
                  className={joinClasses(
                    "ui-focus-ring flex w-full cursor-pointer items-start gap-2.5 px-3 py-2.5 text-left text-xs transition-colors hover:bg-fill",
                    isSelected ? "bg-fill-strong" : "",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full border border-ink/20"
                    style={{ backgroundColor: meta.colorHex }}
                  />
                  <span className="min-w-0 flex-1 space-y-0.5">
                    <span className="block truncate text-sm font-semibold text-ink">
                      {feature.properties.locationName}
                    </span>
                    <span className="block truncate text-[13px] text-ink">
                      {feature.properties.headline}
                    </span>
                    <span className="block text-xs text-muted">
                      {formatShortObsTime(feature.properties.observedAt)} ·{" "}
                      {feature.properties.observerNickName}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
