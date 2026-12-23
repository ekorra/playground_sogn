"use client";

import {
  SNOW_MIN_DATE,
  SNOW_THEME_META,
  SNOW_THEME_ORDER,
} from "@/config/snow-layers";
import {
  diffDaysInclusive,
  formatNorwegianDateFull,
  formatNorwegianDateShort,
  getMaxForecastDate,
} from "@/lib/snow/dates";
import type { SnowLayerTheme, SnowMapMode, SnowPresetId } from "@/types/snow";

interface SnowLayerControlsProps {
  readonly enabled: boolean;
  readonly onToggleEnabled: () => void;
  readonly mode: SnowMapMode;
  readonly onChangeMode: (mode: SnowMapMode) => void;
  readonly theme: SnowLayerTheme;
  readonly onChangeTheme: (theme: SnowLayerTheme) => void;
  readonly todayOslo: string;
  readonly sliderDates: readonly string[];
  readonly selectedDate: string;
  readonly onSelectDate: (date: string) => void;
  readonly playing: boolean;
  readonly onTogglePlaying: () => void;
  readonly periodFrom: string;
  readonly periodTo: string;
  readonly periodError: string | null;
  readonly activePreset: SnowPresetId | null;
  readonly onChangePeriodFrom: (date: string) => void;
  readonly onChangePeriodTo: (date: string) => void;
  readonly onApplyPreset: (preset: SnowPresetId) => void;
  readonly opacity: number;
  readonly onChangeOpacity: (opacity: number) => void;
}

const PRESET_OPTIONS: readonly { readonly id: SnowPresetId; readonly label: string; readonly title: string }[] = [
  { id: "10d", label: "10 d", title: "Siste 10 dager" },
  { id: "30d", label: "30 d", title: "Siste 30 dager" },
  { id: "season", label: "Sesong", title: "Fra 1. oktober til i dag" },
  { id: "forecast10d", label: "+10 d", title: "+10 dager fremover" },
];

function getDateBadge(selectedDate: string, todayOslo: string): {
  readonly label: string;
  readonly className: string;
} {
  if (selectedDate > todayOslo) {
    const offset = diffDaysInclusive(todayOslo, selectedDate) - 1;
    return {
      label: `Prognose +${offset} d`,
      className: "border-violet-400/50 bg-violet-500/20 text-violet-200",
    };
  }
  if (selectedDate === todayOslo) {
    return {
      label: "I dag",
      className: "border-cyan-400/50 bg-cyan-500/20 text-cyan-200",
    };
  }
  return {
    label: "Historikk",
    className: "border-slate-600 bg-slate-800/80 text-slate-300",
  };
}

export function SnowLayerControls({
  enabled,
  onToggleEnabled,
  mode,
  onChangeMode,
  theme,
  onChangeTheme,
  todayOslo,
  sliderDates,
  selectedDate,
  onSelectDate,
  playing,
  onTogglePlaying,
  periodFrom,
  periodTo,
  periodError,
  activePreset,
  onChangePeriodFrom,
  onChangePeriodTo,
  onApplyPreset,
  opacity,
  onChangeOpacity,
}: SnowLayerControlsProps) {
  const maxForecastDate = getMaxForecastDate(todayOslo);
  const maxIndex = Math.max(0, sliderDates.length - 1);
  const rawIndex = sliderDates.indexOf(selectedDate);
  const sliderIndex = rawIndex >= 0 ? rawIndex : maxIndex;
  const badge = getDateBadge(selectedDate, todayOslo);
  const firstLabel = sliderDates[0] ? formatNorwegianDateShort(sliderDates[0]) : "";
  const lastLabel = sliderDates[maxIndex]
    ? formatNorwegianDateShort(sliderDates[maxIndex])
    : "";

  const handleStep = (delta: number) => {
    if (sliderDates.length === 0) return;
    const nextIdx = Math.min(maxIndex, Math.max(0, sliderIndex + delta));
    onSelectDate(sliderDates[nextIdx]);
  };

  return (
    <section
      aria-label="Snøkartlag (NVE seNorge)"
      className="w-[min(19rem,calc(100vw-1.5rem))] space-y-3 rounded-xl border border-slate-700/80 bg-slate-900/95 p-3.5 text-slate-100 shadow-2xl backdrop-blur"
    >
      <label className="flex cursor-pointer items-center justify-between gap-3">
        <span className="flex items-center gap-2.5">
          <input
            type="checkbox"
            checked={enabled}
            onChange={onToggleEnabled}
            className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-cyan-500 focus:ring-cyan-400"
          />
          <span className="text-sm font-semibold text-slate-100">
            Snøkart (seNorge)
          </span>
        </span>
        {enabled && (
          <span className="rounded-full border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">
            {SNOW_THEME_META[theme].shortLabel}
          </span>
        )}
      </label>

      {enabled && (
        <div className="space-y-3 border-t border-slate-800 pt-3">
          <fieldset className="space-y-1.5">
            <legend className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Modus
            </legend>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                aria-pressed={mode === "aggregated"}
                onClick={() => onChangeMode("aggregated")}
                className={`rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                  mode === "aggregated"
                    ? "border-cyan-400 bg-cyan-500/20 text-cyan-100"
                    : "border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-800"
                }`}
              >
                Aggregert snø
              </button>
              <button
                type="button"
                aria-pressed={mode === "forecast"}
                onClick={() => onChangeMode("forecast")}
                className={`rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                  mode === "forecast"
                    ? "border-violet-400 bg-violet-500/20 text-violet-100"
                    : "border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-800"
                }`}
              >
                Snø fremover
              </button>
            </div>
          </fieldset>

          <fieldset className="space-y-1.5">
            <legend className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Kartlag-tema
            </legend>
            <div className="grid grid-cols-2 gap-1.5">
              {SNOW_THEME_ORDER.map((candidate) => {
                const selected = theme === candidate;
                return (
                  <button
                    key={candidate}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChangeTheme(candidate)}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                      selected
                        ? "border-sky-400 bg-sky-500/20 text-sky-100"
                        : "border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    {SNOW_THEME_META[candidate].label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/60 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-slate-100">
                {formatNorwegianDateFull(selectedDate)}
              </span>
              <span
                className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${badge.className}`}
              >
                {badge.label}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Forrige dag"
                disabled={sliderIndex <= 0}
                onClick={() => handleStep(-1)}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-slate-700 bg-slate-800 text-xs text-slate-200 transition hover:bg-slate-700 disabled:opacity-40"
              >
                ←
              </button>
              <input
                type="range"
                min={0}
                max={maxIndex}
                step={1}
                value={sliderIndex}
                aria-label="Velg dag på tidsslider"
                onChange={(e) => {
                  const idx = Number.parseInt(e.target.value, 10);
                  const nextDate = sliderDates[idx];
                  if (nextDate) onSelectDate(nextDate);
                }}
                className="h-1.5 min-w-0 flex-1 cursor-pointer appearance-none rounded-lg bg-slate-700 accent-cyan-400"
              />
              <button
                type="button"
                aria-label="Neste dag"
                disabled={sliderIndex >= maxIndex}
                onClick={() => handleStep(1)}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-slate-700 bg-slate-800 text-xs text-slate-200 transition hover:bg-slate-700 disabled:opacity-40"
              >
                →
              </button>
              <button
                type="button"
                aria-label={playing ? "Pause tidsslider" : "Spill av tidsslider"}
                aria-pressed={playing}
                onClick={onTogglePlaying}
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded border text-[11px] transition ${
                  playing
                    ? "border-cyan-400 bg-cyan-500/20 text-cyan-100"
                    : "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                }`}
              >
                {playing ? "⏸" : "▶"}
              </button>
            </div>

            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <span>{firstLabel}</span>
              <span>10 dager</span>
              <span>{lastLabel}</span>
            </div>
          </div>

          <fieldset className="space-y-2 border-t border-slate-800 pt-2.5">
            <legend className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Periode (punkt &amp; aggregering)
            </legend>

            <div className="grid grid-cols-4 gap-1">
              {PRESET_OPTIONS.map((preset) => {
                const selected = activePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.title}
                    aria-pressed={selected}
                    onClick={() => onApplyPreset(preset.id)}
                    className={`rounded border px-1 py-1 text-[10px] font-medium transition ${
                      selected
                        ? "border-cyan-400 bg-cyan-500/20 text-cyan-100"
                        : "border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <label className="space-y-0.5 text-[10px] text-slate-400">
                <span>Fra dato</span>
                <input
                  type="date"
                  value={periodFrom}
                  min={SNOW_MIN_DATE}
                  max={maxForecastDate}
                  aria-label="Fra dato"
                  onChange={(e) => onChangePeriodFrom(e.target.value)}
                  className="w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 font-mono text-[11px] text-slate-100 focus:border-cyan-400 focus:outline-none"
                />
              </label>
              <label className="space-y-0.5 text-[10px] text-slate-400">
                <span>Til dato</span>
                <input
                  type="date"
                  value={periodTo}
                  min={SNOW_MIN_DATE}
                  max={maxForecastDate}
                  aria-label="Til dato"
                  onChange={(e) => onChangePeriodTo(e.target.value)}
                  className="w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 font-mono text-[11px] text-slate-100 focus:border-cyan-400 focus:outline-none"
                />
              </label>
            </div>

            {periodError && (
              <p role="alert" className="text-[11px] text-rose-300">
                {periodError}
              </p>
            )}
          </fieldset>

          <div className="space-y-1 border-t border-slate-800 pt-2.5">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <label htmlFor="snow-opacity-slider">Opasitet</label>
              <span className="font-mono text-slate-200">{opacity} %</span>
            </div>
            <input
              id="snow-opacity-slider"
              type="range"
              min={0}
              max={100}
              step={5}
              value={opacity}
              aria-label="Opasitet for snøkart"
              onChange={(e) => onChangeOpacity(Number.parseInt(e.target.value, 10))}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-700 accent-cyan-400"
            />
          </div>

          <p className="text-[11px] leading-snug text-slate-400">
            Klikk i kartet for snødybde og nysnø i valgt periode.
          </p>
        </div>
      )}
    </section>
  );
}
