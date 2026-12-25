"use client";

import {
  SNOW_MIN_DATE,
  SNOW_THEME_META,
  SNOW_THEME_ORDER,
} from "@/config/snow-layers";
import { LayerSwitch } from "@/components/ui/LayerSwitch";
import { StatusNote } from "@/components/ui/StatusNote";
import {
  diffDaysInclusive,
  formatNorwegianDateFull,
  formatNorwegianDateShort,
  getMaxForecastDate,
} from "@/lib/snow/dates";
import { joinClasses } from "@/lib/ui/primitives";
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
  readonly embedded?: boolean;
}

const PRESET_OPTIONS: readonly {
  readonly id: SnowPresetId;
  readonly label: string;
  readonly title: string;
}[] = [
  { id: "10d", label: "10 d", title: "Siste 10 dager" },
  { id: "30d", label: "30 d", title: "Siste 30 dager" },
  { id: "season", label: "Sesong", title: "Fra 1. oktober til i dag" },
  { id: "forecast10d", label: "+10 d", title: "+10 dager fremover" },
];

function getDateBadge(
  selectedDate: string,
  todayOslo: string,
): {
  readonly label: string;
  readonly className: string;
} {
  if (selectedDate > todayOslo) {
    const offset = diffDaysInclusive(todayOslo, selectedDate) - 1;
    return {
      label: `Prognose +${offset} d`,
      className: "border-outline bg-snow-forecast text-ink",
    };
  }
  if (selectedDate === todayOslo) {
    return {
      label: "I dag",
      className: "border-ink bg-ink text-surface",
    };
  }
  return {
    label: "Historikk",
    className: "border-line bg-fill text-ink",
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
  embedded = false,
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
      className={joinClasses(
        "space-y-3 rounded-card border border-line bg-surface p-3.5 text-ink",
        embedded ? "w-full" : "w-[min(19rem,calc(100vw-1.5rem))] shadow-map-card",
      )}
    >
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <LayerSwitch
            id="layer-snow"
            checked={enabled}
            onChange={() => onToggleEnabled()}
            label="Snøkart (seNorge)"
          />
        </div>
        {enabled ? (
          <span className="shrink-0 rounded-full border border-line bg-fill px-2 py-0.5 text-xs font-semibold text-ink">
            {SNOW_THEME_META[theme].shortLabel}
          </span>
        ) : null}
      </div>

      {enabled ? (
        <div className="space-y-3 border-t border-line pt-3">
          <fieldset className="space-y-1.5">
            <legend className="text-xs font-bold uppercase tracking-wider text-muted">
              Modus
            </legend>
            <div className="grid grid-cols-2 gap-1 rounded-control bg-fill p-1">
              <button
                type="button"
                aria-pressed={mode === "aggregated"}
                onClick={() => onChangeMode("aggregated")}
                className={joinClasses(
                  "ui-focus-ring min-h-9 cursor-pointer rounded-control-sm px-2 text-xs font-semibold transition-colors",
                  mode === "aggregated"
                    ? "bg-ink text-surface"
                    : "bg-transparent text-ink hover:bg-fill-strong",
                )}
              >
                Aggregert snø
              </button>
              <button
                type="button"
                aria-pressed={mode === "forecast"}
                onClick={() => onChangeMode("forecast")}
                className={joinClasses(
                  "ui-focus-ring min-h-9 cursor-pointer rounded-control-sm px-2 text-xs font-semibold transition-colors",
                  mode === "forecast"
                    ? "bg-ink text-surface"
                    : "bg-transparent text-ink hover:bg-fill-strong",
                )}
              >
                Snø fremover
              </button>
            </div>
          </fieldset>

          <fieldset className="space-y-1.5">
            <legend className="text-xs font-bold uppercase tracking-wider text-muted">
              Kartlag-tema
            </legend>
            <div className="grid grid-cols-2 gap-1 rounded-control bg-fill p-1">
              {SNOW_THEME_ORDER.map((candidate) => {
                const selected = theme === candidate;
                return (
                  <button
                    key={candidate}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChangeTheme(candidate)}
                    className={joinClasses(
                      "ui-focus-ring min-h-9 cursor-pointer rounded-control-sm px-2 text-xs font-semibold transition-colors",
                      selected
                        ? "bg-ink text-surface"
                        : "bg-transparent text-ink hover:bg-fill-strong",
                    )}
                  >
                    {SNOW_THEME_META[candidate].label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="space-y-2.5 rounded-control border border-line bg-fill p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-ink">
                {formatNorwegianDateFull(selectedDate)}
              </span>
              <span
                className={joinClasses(
                  "rounded-full border px-2 py-0.5 text-xs font-semibold",
                  badge.className,
                )}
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
                className="ui-focus-ring flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-control-sm border border-outline bg-surface text-sm font-semibold text-ink transition-colors hover:bg-fill-strong disabled:cursor-not-allowed disabled:opacity-40"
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
                className="ui-focus-ring h-2 min-w-0 flex-1 cursor-pointer appearance-none rounded-full bg-fill-strong accent-ink"
              />
              <button
                type="button"
                aria-label="Neste dag"
                disabled={sliderIndex >= maxIndex}
                onClick={() => handleStep(1)}
                className="ui-focus-ring flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-control-sm border border-outline bg-surface text-sm font-semibold text-ink transition-colors hover:bg-fill-strong disabled:cursor-not-allowed disabled:opacity-40"
              >
                →
              </button>
              <button
                type="button"
                aria-label={playing ? "Pause tidsslider" : "Spill av tidsslider"}
                aria-pressed={playing}
                onClick={onTogglePlaying}
                className={joinClasses(
                  "ui-focus-ring flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-control-sm border text-xs font-semibold transition-colors",
                  playing
                    ? "border-ink bg-ink text-surface"
                    : "border-outline bg-surface text-ink hover:bg-fill-strong",
                )}
              >
                {playing ? "⏸" : "▶"}
              </button>
            </div>

            <div className="flex items-center justify-between text-xs text-muted">
              <span>{firstLabel}</span>
              <span>10 dager</span>
              <span>{lastLabel}</span>
            </div>
          </div>

          <fieldset className="space-y-2 border-t border-line pt-3">
            <legend className="text-xs font-bold uppercase tracking-wider text-muted">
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
                    className={joinClasses(
                      "ui-focus-ring min-h-9 cursor-pointer rounded-control-sm border px-1 text-xs font-semibold transition-colors",
                      selected
                        ? "border-ink bg-ink text-surface"
                        : "border-line bg-fill text-ink hover:bg-fill-strong",
                    )}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 text-xs font-medium text-muted">
                <span>Fra dato</span>
                <input
                  type="date"
                  value={periodFrom}
                  min={SNOW_MIN_DATE}
                  max={maxForecastDate}
                  aria-label="Fra dato"
                  onChange={(e) => onChangePeriodFrom(e.target.value)}
                  className="ui-focus-ring min-h-11 w-full rounded-control-sm border border-outline bg-surface px-2 py-1 text-base text-ink lg:min-h-9 lg:text-xs"
                />
              </label>
              <label className="space-y-1 text-xs font-medium text-muted">
                <span>Til dato</span>
                <input
                  type="date"
                  value={periodTo}
                  min={SNOW_MIN_DATE}
                  max={maxForecastDate}
                  aria-label="Til dato"
                  onChange={(e) => onChangePeriodTo(e.target.value)}
                  className="ui-focus-ring min-h-11 w-full rounded-control-sm border border-outline bg-surface px-2 py-1 text-base text-ink lg:min-h-9 lg:text-xs"
                />
              </label>
            </div>

            {periodError ? <StatusNote tone="error">{periodError}</StatusNote> : null}
          </fieldset>

          <div className="space-y-1.5 border-t border-line pt-3">
            <div className="flex items-center justify-between text-[13px] text-muted">
              <label htmlFor="snow-opacity-slider">Opasitet</label>
              <span className="font-semibold text-ink">{opacity} %</span>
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
              className="ui-focus-ring h-2 w-full cursor-pointer appearance-none rounded-full bg-fill-strong accent-ink"
            />
          </div>

          <p className="text-[13px] leading-snug text-muted">
            Klikk i kartet for beregnet snødybde og nysnø i valgt periode.
          </p>
        </div>
      ) : null}
    </section>
  );
}
