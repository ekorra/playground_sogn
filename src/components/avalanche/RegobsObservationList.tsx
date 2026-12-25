"use client";

import { REGOBS_CATEGORY_META } from "@/config/avalanche";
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
}

export function RegobsObservationList({
  open,
  onToggleOpen,
  filteredCount,
  data,
  selectedObservation,
  onSelectObservation,
}: RegobsObservationListProps) {
  return (
    <div className="pointer-events-auto flex flex-col items-end gap-2">
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={open}
        className="rounded-lg border border-slate-700/80 bg-slate-900/92 px-3 py-1.5 text-xs font-medium text-slate-100 shadow-lg backdrop-blur transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
      >
        {open ? "Skjul liste" : `Vis liste (${filteredCount})`}
      </button>

      {open && (
        <ul
          aria-label="Liste over filtrerte Regobs-observasjoner"
          className="max-h-[35dvh] w-[min(19rem,calc(100vw-1.5rem))] divide-y divide-slate-800 overflow-y-auto rounded-xl border border-slate-700/80 bg-slate-900/95 shadow-2xl backdrop-blur"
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
                  className={`flex w-full items-start gap-2.5 px-3 py-2 text-left text-xs transition hover:bg-slate-800/80 ${
                    isSelected ? "bg-sky-500/15" : ""
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: meta.colorHex }}
                  />
                  <span className="min-w-0 flex-1 space-y-0.5">
                    <span className="block truncate font-medium text-slate-100">
                      {feature.properties.locationName}
                    </span>
                    <span className="block truncate text-[11px] text-slate-400">
                      {feature.properties.headline}
                    </span>
                    <span className="block text-[10px] text-slate-500">
                      {formatShortObsTime(feature.properties.observedAt)} ·{" "}
                      {feature.properties.observerNickName}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
