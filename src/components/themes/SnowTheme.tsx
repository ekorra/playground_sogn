"use client";

import { useState } from "react";
import {
  SENORGE_PORTAL_URL,
  SNOW_ATTRIBUTION,
  SNOW_MIN_DATE,
} from "@/config/snow-layers";
import { SnowDailyTable, SnowSummaryGrid } from "@/components/snow/SnowDailyTable";
import { LayerSwitch } from "@/components/ui/LayerSwitch";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SnowBars } from "@/components/ui/SnowBars";
import { SnowMapEstimateNote } from "@/components/snow/SnowMapEstimateNote";
import { StatusNote } from "@/components/ui/StatusNote";
import { DAY_STRIP_SNOW_DAY_NOTE } from "@/lib/day-strip";
import {
  diffDaysInclusive,
  formatNorwegianDateShort,
  getMaxForecastDate,
} from "@/lib/snow/dates";
import {
  formatNorwegianWeekdayDate,
  formatSnowCm,
  formatSnowCoord,
} from "@/lib/snow/snow-ui";
import { joinClasses } from "@/lib/ui/primitives";
import type {
  SnowLayerTheme,
  SnowPointResponse,
  SnowPresetId,
} from "@/types/snow";

export interface SnowThemeProps {
  readonly enabled: boolean;
  readonly onToggleEnabled: () => void;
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
  readonly selectedCoords: { readonly lat: number; readonly lng: number } | null;
  readonly pointData: SnowPointResponse | null;
  readonly pointLoading: boolean;
  readonly pointError: string | null;
  readonly pointRetryable: boolean;
  readonly onRetryPoint: () => void;
}

const SNOW_THEME_OPTIONS: readonly {
  readonly value: SnowLayerTheme;
  readonly label: string;
}[] = [
  { value: "sd", label: "Snødybde" },
  { value: "sdfsw", label: "Nysnø per døgn" },
];

const QUICK_PRESET_OPTIONS: readonly {
  readonly id: SnowPresetId;
  readonly label: string;
}[] = [
  { id: "10d", label: "10 dager" },
  { id: "30d", label: "30 dager" },
  { id: "season", label: "Sesong" },
];

function getDateStatusLabel(selectedDate: string, todayOslo: string): string {
  if (selectedDate > todayOslo) {
    const offset = diffDaysInclusive(todayOslo, selectedDate) - 1;
    return `Prognose +${offset} d`;
  }
  if (selectedDate === todayOslo) {
    return "I dag";
  }
  return "Beregnet";
}

/**
 * Snø-temaet (Spec 12 & Spec 13, `task-023` / `task-028`):
 * styrt av felles `DayStrip` uten egne modusknapper, `+10 d` eller egen tidslinje.
 */
export function SnowTheme({
  enabled,
  onToggleEnabled,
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
  selectedCoords,
  pointData,
  pointLoading,
  pointError,
  pointRetryable,
  onRetryPoint,
}: SnowThemeProps) {
  const [customDatesOpen, setCustomDatesOpen] = useState(false);

  const showCustomDateFields = customDatesOpen || Boolean(periodError);
  const maxForecastDate = getMaxForecastDate(todayOslo);

  const activeDay =
    pointData && pointData.daily.length > 0
      ? pointData.daily.find((day) => day.date === selectedDate) ?? null
      : null;

  const isSelectedOutsidePeriod = Boolean(pointData && pointData.daily.length > 0 && !activeDay);
  const weekdayDate = formatNorwegianWeekdayDate(selectedDate);
  const freshText =
    activeDay === null
      ? isSelectedOutsidePeriod
        ? `Valgt dag ligger utenfor perioden (${formatNorwegianDateShort(periodFrom)}–${formatNorwegianDateShort(periodTo)}).`
        : null
      : activeDay.freshSnowCm === null
        ? "Beregnet nysnø mangler for denne dagen."
        : activeDay.isForecast
          ? `${formatSnowCm(activeDay.freshSnowCm)} beregnet nysnø ventet denne dagen.`
          : `${formatSnowCm(activeDay.freshSnowCm)} beregnet nysnø denne dagen.`;

  return (
    <div className="space-y-3 lg:space-y-4" data-testid="snow-theme">
      {/* 1. Hva kartet viser */}
      <SegmentedControl
        label="Hva snøkartet viser"
        options={SNOW_THEME_OPTIONS}
        value={theme}
        onChange={onChangeTheme}
        fullWidth
      />

      {/* 2. Hovedsvar */}
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
              <span className="capitalize">{weekdayDate}</span>
              <span
                className={joinClasses(
                  "rounded-full border px-2 py-0.5 text-xs font-semibold normal-case",
                  selectedDate > todayOslo
                    ? "border-snow-past bg-snow-forecast text-ink"
                    : selectedDate === todayOslo
                      ? "border-ink bg-ink text-surface"
                      : "border-line bg-fill text-ink",
                )}
              >
                {getDateStatusLabel(selectedDate, todayOslo)}
              </span>
            </div>

            {pointData ? (
              <>
                <p
                  className="text-[38px] font-extrabold leading-none tracking-tight text-ink lg:text-[40px]"
                  data-testid="snow-headline-depth"
                >
                  {activeDay ? formatSnowCm(activeDay.snowDepthCm) : "—"}
                </p>
                {freshText ? (
                  <p className="text-[13px] leading-snug text-muted">{freshText}</p>
                ) : null}
                {selectedCoords ? (
                  <p className="text-xs text-muted">
                    {formatSnowCoord(selectedCoords.lat, "N", "S")},{" "}
                    {formatSnowCoord(selectedCoords.lng, "Ø", "V")}
                    {pointData.location.gridAltitudeM !== null
                      ? ` · ${pointData.location.gridAltitudeM} moh. (1×1 km)`
                      : " · 1×1 km rute"}
                  </p>
                ) : null}
              </>
            ) : (
              <>
                <p className="text-[15px] font-semibold leading-snug text-ink">
                  {enabled
                    ? "Trykk i kartet for å se snødybde."
                    : "Snøkartet er slått av."}
                </p>
                <p className="text-[13px] leading-snug text-muted">
                  {enabled
                    ? "Beregnet for ruter på 1 × 1 km."
                    : "Slå på snøkartet under «Vis i kartet» for å se beregnet snødybde."}
                </p>
              </>
            )}
          </div>

          <button
            type="button"
            disabled={!enabled || sliderDates.length === 0}
            aria-pressed={playing}
            aria-label={playing ? "Pause avspilling i kartet" : "Spill av i kartet"}
            onClick={onTogglePlaying}
            className={joinClasses(
              "ui-focus-ring inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-button border px-3 text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:transition-none lg:min-h-9",
              playing
                ? "border-ink bg-ink text-surface"
                : "border-outline bg-fill text-ink hover:bg-fill-strong",
            )}
          >
            <span aria-hidden="true">{playing ? "⏸" : "▶"}</span>
            <span>{playing ? "Pause" : "Spill av"}</span>
          </button>
        </div>

        <p className="text-xs leading-snug text-muted">{DAY_STRIP_SNOW_DAY_NOTE}</p>

        {pointLoading && !pointData ? (
          <StatusNote tone="loading">
            Henter beregnet snødybde fra NVE seNorge…
          </StatusNote>
        ) : null}

        {pointError ? (
          pointRetryable ? (
            <>
              {selectedCoords ? (
                <SnowMapEstimateNote
                  lat={selectedCoords.lat}
                  lng={selectedCoords.lng}
                  date={selectedDate}
                />
              ) : null}
              <StatusNote
                tone="error"
                onAction={onRetryPoint}
                actionLabel="Prøv igjen"
              >
                {pointError}
              </StatusNote>
            </>
          ) : (
            <StatusNote tone="empty" title="Ingen snødata her">
              {pointError}
            </StatusNote>
          )
        ) : null}

        {pointData?.stale ? (
          <StatusNote tone="stale">
            Viser hurtigbufrede tall. Oppdatering fra NVE seNorge feilet akkurat nå.
          </StatusNote>
        ) : null}
      </div>

      {/* 3. Søylediagram for valgt punkt (ingen egen tidslinje når intet punkt er valgt) */}
      {pointData && pointData.daily.length > 0 ? (
        <SnowBars
          daily={pointData.daily}
          selectedDate={selectedDate}
          onSelectDate={onSelectDate}
        />
      ) : null}

      {/* 4. Tilbakeblikk */}
      <fieldset className="space-y-2.5 border-t border-line pt-3">
        <legend className="text-[16px] font-bold text-ink">Tilbakeblikk</legend>

        <div className="flex flex-wrap gap-2">
          {QUICK_PRESET_OPTIONS.map((preset) => {
            const isSelected = !showCustomDateFields && activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setCustomDatesOpen(false);
                  onApplyPreset(preset.id);
                }}
                className={joinClasses(
                  "ui-focus-ring inline-flex min-h-11 cursor-pointer items-center justify-center rounded-button border px-3 text-[14px] font-semibold transition-colors motion-reduce:transition-none lg:min-h-9 lg:text-[13px]",
                  isSelected
                    ? "border-ink bg-ink text-surface"
                    : "border-line bg-fill text-ink hover:bg-fill-strong",
                )}
              >
                {preset.label}
              </button>
            );
          })}

          <button
            type="button"
            aria-expanded={showCustomDateFields}
            aria-pressed={showCustomDateFields}
            onClick={() => setCustomDatesOpen((prev) => !prev)}
            className={joinClasses(
              "ui-focus-ring inline-flex min-h-11 cursor-pointer items-center justify-center rounded-button border px-3 text-[14px] font-semibold transition-colors motion-reduce:transition-none lg:min-h-9 lg:text-[13px]",
              showCustomDateFields
                ? "border-ink bg-ink text-surface"
                : "border-line bg-fill text-ink hover:bg-fill-strong",
            )}
          >
            Egne datoer
          </button>
        </div>

        {showCustomDateFields ? (
          <div className="space-y-2 rounded-control border border-line bg-fill p-3">
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 text-[13px] font-medium text-muted">
                <span>Fra dato</span>
                <input
                  type="date"
                  value={periodFrom}
                  min={SNOW_MIN_DATE}
                  max={maxForecastDate}
                  aria-label="Fra dato"
                  onChange={(event) => onChangePeriodFrom(event.target.value)}
                  className="ui-focus-ring min-h-11 w-full rounded-control-sm border border-outline bg-surface px-2.5 py-1.5 text-base text-ink lg:min-h-9 lg:text-xs"
                />
              </label>
              <label className="space-y-1 text-[13px] font-medium text-muted">
                <span>Til dato</span>
                <input
                  type="date"
                  value={periodTo}
                  min={SNOW_MIN_DATE}
                  max={maxForecastDate}
                  aria-label="Til dato"
                  onChange={(event) => onChangePeriodTo(event.target.value)}
                  className="ui-focus-ring min-h-11 w-full rounded-control-sm border border-outline bg-surface px-2.5 py-1.5 text-base text-ink lg:min-h-9 lg:text-xs"
                />
              </label>
            </div>

            {periodError ? <StatusNote tone="error">{periodError}</StatusNote> : null}
          </div>
        ) : null}

        {sliderDates.length > 0 ? (
          <p className="text-xs text-muted">
            Avspillingsperiode: {formatNorwegianDateShort(sliderDates[0])}–
            {formatNorwegianDateShort(sliderDates[sliderDates.length - 1])}
          </p>
        ) : null}
      </fieldset>

      {/* 5. Summer og sammenfoldet dag-for-dag tabell */}
      {pointData ? (
        <section
          aria-label="Summer og tabell"
          className="space-y-2.5 border-t border-line pt-3"
        >
          <h3 className="text-[16px] font-bold text-ink">Summer</h3>
          <SnowSummaryGrid summary={pointData.summary} period={pointData.period} />
          <SnowDailyTable
            daily={pointData.daily}
            selectedDate={selectedDate}
            onSelectDate={onSelectDate}
            defaultExpanded={false}
          />
        </section>
      ) : null}

      {/* 6. Vis i kartet */}
      <section
        aria-label="Vis snølag i kartet"
        className="space-y-2.5 border-t border-line pt-3"
      >
        <h3 className="text-[16px] font-bold text-ink">Vis i kartet</h3>
        <LayerSwitch
          id="layer-snow"
          checked={enabled}
          onChange={() => onToggleEnabled()}
          label="Snøkart fra seNorge"
          description="Beregnet for ruter på 1 × 1 km."
        />

        {enabled ? (
          <div className="space-y-1 px-1.5">
            <div className="flex items-center justify-between text-[13px] text-muted">
              <label htmlFor="snow-opacity-slider">Styrke</label>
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
              onChange={(event) => onChangeOpacity(Number.parseInt(event.target.value, 10))}
              className="ui-focus-ring min-h-11 w-full cursor-pointer accent-ink lg:min-h-9"
            />
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 text-xs text-muted">
          <span>{SNOW_ATTRIBUTION}</span>
          <a
            href={SENORGE_PORTAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="ui-focus-ring inline-flex min-h-9 items-center font-semibold text-ink underline decoration-outline underline-offset-2 hover:text-muted"
          >
            senorge.no
          </a>
        </div>
      </section>
    </div>
  );
}
