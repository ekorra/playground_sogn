"use client";

import {
  REGOBS_CATEGORY_META,
  REGOBS_CATEGORY_ORDER,
  REGOBS_TIME_WINDOW_OPTIONS,
} from "@/config/avalanche";
import { LayerSwitch } from "@/components/ui/LayerSwitch";
import { StatusNote } from "@/components/ui/StatusNote";
import { joinClasses } from "@/lib/ui/primitives";
import type { RegobsCategoryFilter } from "@/types/avalanche";

interface RegobsLayerControlsProps {
  readonly enabled: boolean;
  readonly onToggleEnabled: () => void;
  readonly days: number;
  readonly onChangeDays: (days: number) => void;
  readonly category: RegobsCategoryFilter;
  readonly onChangeCategory: (category: RegobsCategoryFilter) => void;
  readonly filteredCount: number;
  readonly totalCount: number;
  readonly loading: boolean;
  readonly stale: boolean;
  readonly error: string | null;
  readonly embedded?: boolean;
}

export function RegobsLayerControls({
  enabled,
  onToggleEnabled,
  days,
  onChangeDays,
  category,
  onChangeCategory,
  filteredCount,
  totalCount,
  loading,
  stale,
  error,
  embedded = false,
}: RegobsLayerControlsProps) {
  return (
    <section
      aria-label="Filter for Regobs-observasjoner"
      className={joinClasses(
        "space-y-3 rounded-card border border-line bg-surface p-3.5 text-ink",
        embedded ? "w-full" : "w-[min(19rem,calc(100vw-1.5rem))] shadow-map-card",
      )}
    >
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <LayerSwitch
            id="layer-regobs"
            checked={enabled}
            onChange={() => onToggleEnabled()}
            label="Regobs-observasjoner"
          />
        </div>
        <span className="shrink-0 rounded-full bg-fill px-2 py-0.5 text-xs font-semibold text-muted">
          {loading ? "…" : `${filteredCount}/${totalCount}`}
        </span>
      </div>

      {enabled ? (
        <div className="space-y-3 border-t border-line pt-3">
          <fieldset className="space-y-1.5">
            <legend className="text-xs font-bold uppercase tracking-wider text-muted">
              Tidsrom
            </legend>
            <div className="grid grid-cols-3 gap-1 rounded-control bg-fill p-1">
              {REGOBS_TIME_WINDOW_OPTIONS.map((option) => {
                const selected = days === option.days;
                return (
                  <button
                    key={option.days}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChangeDays(option.days)}
                    className={joinClasses(
                      "ui-focus-ring min-h-9 cursor-pointer rounded-control-sm px-2 text-xs font-semibold transition-colors",
                      selected
                        ? "bg-ink text-surface"
                        : "bg-transparent text-ink hover:bg-fill-strong",
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="space-y-1.5">
            <legend className="text-xs font-bold uppercase tracking-wider text-muted">
              Observasjonstype
            </legend>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                aria-pressed={category === "all"}
                onClick={() => onChangeCategory("all")}
                className={joinClasses(
                  "ui-focus-ring min-h-8 cursor-pointer rounded-full border px-2.5 text-xs font-semibold transition-colors",
                  category === "all"
                    ? "border-ink bg-ink text-surface"
                    : "border-line bg-fill text-ink hover:bg-fill-strong",
                )}
              >
                Alle
              </button>

              {REGOBS_CATEGORY_ORDER.map((catId) => {
                const meta = REGOBS_CATEGORY_META[catId];
                const selected = category === catId;
                return (
                  <button
                    key={catId}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChangeCategory(catId)}
                    className={joinClasses(
                      "ui-focus-ring flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold transition-colors",
                      selected
                        ? "border-ink bg-ink text-surface"
                        : "border-line bg-fill text-ink hover:bg-fill-strong",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 rounded-full border border-ink/20"
                      style={{ backgroundColor: meta.colorHex }}
                    />
                    <span>{meta.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {stale ? (
            <StatusNote tone="stale">
              Viser hurtigbufrede observasjoner (Regobs svarte ikke).
            </StatusNote>
          ) : null}
          {error ? <StatusNote tone="error">{error}</StatusNote> : null}
          {!loading && !error && totalCount === 0 ? (
            <p className="text-[13px] text-muted">
              Ingen snøobservasjoner i valgt tidsrom rundt Sogndal.
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
