"use client";

import {
  REGOBS_CATEGORY_META,
  REGOBS_CATEGORY_ORDER,
  REGOBS_TIME_WINDOW_OPTIONS,
} from "@/config/avalanche";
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
}: RegobsLayerControlsProps) {
  return (
    <section
      aria-label="Filter for Regobs-observasjoner"
      className="w-[min(19rem,calc(100vw-1.5rem))] space-y-3 rounded-xl border border-slate-700/80 bg-slate-900/95 p-3.5 text-slate-100 shadow-2xl backdrop-blur"
    >
      <label className="flex cursor-pointer items-center justify-between gap-3">
        <span className="flex items-center gap-2.5">
          <input
            type="checkbox"
            checked={enabled}
            onChange={onToggleEnabled}
            className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-sky-500 focus:ring-sky-400"
          />
          <span className="text-sm font-semibold text-slate-100">
            Regobs-observasjoner
          </span>
        </span>
        <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
          {loading ? "…" : `${filteredCount}/${totalCount}`}
        </span>
      </label>

      {enabled && (
        <div className="space-y-3 border-t border-slate-800 pt-3">
          <fieldset className="space-y-1.5">
            <legend className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Tidsrom
            </legend>
            <div className="grid grid-cols-3 gap-1.5">
              {REGOBS_TIME_WINDOW_OPTIONS.map((option) => {
                const selected = days === option.days;
                return (
                  <button
                    key={option.days}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChangeDays(option.days)}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                      selected
                        ? "border-sky-400 bg-sky-500/20 text-sky-100"
                        : "border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="space-y-1.5">
            <legend className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Observasjonstype
            </legend>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                aria-pressed={category === "all"}
                onClick={() => onChangeCategory("all")}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  category === "all"
                    ? "border-sky-400 bg-sky-500/20 text-sky-100"
                    : "border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-800"
                }`}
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
                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                      selected
                        ? "border-sky-400 bg-sky-500/20 text-sky-100"
                        : "border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: meta.colorHex }}
                    />
                    <span>{meta.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {stale && (
            <p className="text-[11px] text-amber-300">
              Viser hurtigbufrede observasjoner (Regobs svarte ikke).
            </p>
          )}
          {error && <p className="text-[11px] text-rose-300">{error}</p>}
          {!loading && !error && totalCount === 0 && (
            <p className="text-[11px] text-slate-400">
              Ingen snøobservasjoner i valgt tidsrom rundt Sogndal.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
