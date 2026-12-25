"use client";

import { type KeyboardEvent, useMemo, useRef } from "react";
import { formatNorwegianDateFull, formatNorwegianDateShort } from "@/lib/snow/dates";
import {
  computeSnowBarLayout,
  formatSnowCm,
  getNextSnowBarIndex,
  resolveActiveSnowBarIndex,
  type SnowPeriodKind,
} from "@/lib/snow/snow-ui";
import { joinClasses } from "@/lib/ui/primitives";
import { COLOR_TOKENS } from "@/lib/ui/tokens";
import type { SnowDailyPoint } from "@/types/snow";

export interface SnowBarsProps {
  readonly daily: readonly SnowDailyPoint[];
  readonly selectedDate: string;
  readonly onSelectDate: (date: string) => void;
  /** Høyde på søyleflaten (standard tilpasset 390×844 halv høyde). */
  readonly heightClassName?: string;
  readonly className?: string;
}

function getPeriodCaption(periodKind: SnowPeriodKind): string {
  switch (periodKind) {
    case "mixed":
      return "Omriss er prognose";
    case "forecast-only":
      return "Bare prognose";
    case "past-only":
      return "Beregnet historikk";
    default:
      return "";
  }
}

/**
 * Dag-for-dag søylediagram for beregnet snødybde og nysnø (Spec 12, `task-023`).
 * - Fylte søyler til og med i dag (`snow-past`), omriss for prognose (`snow-forecast`), valgt i `ink`.
 * - Manglende verdier (`null`) vises som prikk på grunnlinjen, aldri som null-søyle.
 * - Roving `tabindex` med piltaster, Home og End (kaller `preventDefault` så kartet ikke panorerer).
 * - Flere enn 40 dager bytter til SVG-oversikt med én skyvekontroll for brukbar trykkflate.
 */
export function SnowBars({
  daily,
  selectedDate,
  onSelectDate,
  heightClassName = "h-20 lg:h-24",
  className,
}: SnowBarsProps) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const layout = useMemo(() => computeSnowBarLayout(daily), [daily]);

  if (daily.length === 0) {
    return null;
  }

  const activeIndex = resolveActiveSnowBarIndex(daily, selectedDate);
  const activeDay = daily[activeIndex];
  const firstLabel = formatNorwegianDateShort(daily[0].date);
  const lastLabel = formatNorwegianDateShort(daily[daily.length - 1].date);
  const caption = getPeriodCaption(layout.periodKind);

  const handleBarKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number,
  ) => {
    const nextIndex = getNextSnowBarIndex(currentIndex, event.key, layout.bars.length);
    if (nextIndex === null) return;
    event.preventDefault();
    event.stopPropagation();
    if (nextIndex !== currentIndex) {
      const targetBar = layout.bars[nextIndex];
      onSelectDate(targetBar.date);
      buttonRefs.current[nextIndex]?.focus();
    }
  };

  const legendRow = (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className="inline-flex items-center gap-1">
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-[2px] bg-snow-past"
          />
          Beregnet
        </span>
        <span className="inline-flex items-center gap-1">
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-[2px] border-[1.5px] border-snow-past bg-snow-forecast"
          />
          Prognose
        </span>
        {layout.hasMissingDepth ? (
          <span className="inline-flex items-center gap-1">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-outline"
            />
            Mangler
          </span>
        ) : null}
      </div>
      <span className="font-semibold text-ink" data-testid="snow-bars-max-label">
        {layout.maxLabel}
      </span>
    </div>
  );

  const footerRow = (
    <div className="flex items-center justify-between gap-2 text-xs text-muted">
      <span>{firstLabel}</span>
      <span>{caption}</span>
      <span>{lastLabel}</span>
    </div>
  );

  if (layout.useSliderFallback) {
    const width = 360;
    const height = 80;
    const padTop = 6;
    const padBottom = 8;
    const plotHeight = height - padTop - padBottom;
    const baselineY = height - padBottom;
    const slotWidth = width / layout.bars.length;
    const barWidth = Math.max(1, slotWidth * 0.78);

    return (
      <div
        className={joinClasses(
          "space-y-1.5 rounded-control border border-line bg-surface p-2.5",
          className,
        )}
        data-testid="snow-bars-slider-fallback"
      >
        {legendRow}

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-20 w-full overflow-visible"
          role="img"
          aria-label={`Oversikt over beregnet snødybde i ${daily.length} dager, maks ${layout.maxLabel}`}
        >
          <line
            x1={0}
            y1={baselineY}
            x2={width}
            y2={baselineY}
            stroke={COLOR_TOKENS.outline}
            strokeWidth={1}
          />

          {layout.bars.map((bar, idx) => {
            const x = idx * slotWidth + (slotWidth - barWidth) / 2;
            const centerX = idx * slotWidth + slotWidth / 2;
            const isSelected = idx === activeIndex;

            if (bar.isMissing) {
              return (
                <circle
                  key={bar.date}
                  cx={centerX}
                  cy={baselineY - 2}
                  r={1.6}
                  fill={isSelected ? COLOR_TOKENS.ink : COLOR_TOKENS.outline}
                />
              );
            }

            const rawHeight = (bar.heightPercent / 100) * plotHeight;
            const barHeight = bar.heightPercent > 0 ? Math.max(1.5, rawHeight) : 0;
            if (barHeight === 0 && !isSelected) return null;

            return (
              <g key={bar.date}>
                {isSelected ? (
                  <line
                    x1={centerX}
                    y1={padTop}
                    x2={centerX}
                    y2={baselineY}
                    stroke={COLOR_TOKENS.ink}
                    strokeWidth={1.5}
                    strokeDasharray="2 2"
                  />
                ) : null}
                {barHeight > 0 ? (
                  <rect
                    x={x}
                    y={baselineY - barHeight}
                    width={barWidth}
                    height={barHeight}
                    fill={
                      isSelected
                        ? COLOR_TOKENS.ink
                        : bar.isForecast
                          ? COLOR_TOKENS.snowForecast
                          : COLOR_TOKENS.snowPast
                    }
                    stroke={
                      isSelected
                        ? COLOR_TOKENS.ink
                        : bar.isForecast
                          ? COLOR_TOKENS.snowPast
                          : "none"
                    }
                    strokeWidth={bar.isForecast ? 0.8 : 0}
                  />
                ) : null}
              </g>
            );
          })}
        </svg>

        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs text-muted">
            <label htmlFor="snow-bars-range-slider" className="font-medium text-ink">
              {formatNorwegianDateFull(activeDay.date)}
            </label>
            <span>
              {activeDay.snowDepthCm === null
                ? "Mangler"
                : formatSnowCm(activeDay.snowDepthCm)}
              {activeDay.isForecast ? " · prognose" : " · beregnet"}
            </span>
          </div>
          <input
            id="snow-bars-range-slider"
            type="range"
            min={0}
            max={layout.bars.length - 1}
            step={1}
            value={activeIndex}
            aria-label={`Velg dag i perioden (${layout.bars.length} dager)`}
            onChange={(event) => {
              const nextIdx = Number.parseInt(event.target.value, 10);
              const nextBar = layout.bars[nextIdx];
              if (nextBar) onSelectDate(nextBar.date);
            }}
            className="ui-focus-ring min-h-11 w-full cursor-pointer accent-ink lg:min-h-9"
          />
        </div>

        {footerRow}
      </div>
    );
  }

  return (
    <div
      className={joinClasses(
        "space-y-1.5 rounded-control border border-line bg-surface p-2.5",
        className,
      )}
    >
      {legendRow}

      <div
        role="group"
        aria-label="Dag-for-dag diagram for beregnet snødybde og nysnø"
        data-testid="snow-bars"
        className={joinClasses(
          "flex w-full items-end gap-[2px] border-b border-outline pt-1",
          heightClassName,
        )}
      >
        {layout.bars.map((bar, idx) => {
          const isSelected = idx === activeIndex;
          const depthBarStyle =
            bar.heightPercent > 0 ? { height: `${bar.heightPercent}%` } : undefined;
          const freshBarStyle =
            bar.freshHeightPercent > 0
              ? { height: `${bar.freshHeightPercent}%` }
              : undefined;

          return (
            <button
              key={bar.date}
              ref={(el) => {
                buttonRefs.current[idx] = el;
              }}
              type="button"
              tabIndex={isSelected ? 0 : -1}
              aria-pressed={isSelected}
              aria-label={bar.ariaLabel}
              title={bar.ariaLabel}
              data-date={bar.date}
              data-forecast={bar.isForecast ? "true" : "false"}
              data-missing={bar.isMissing ? "true" : "false"}
              onClick={() => onSelectDate(bar.date)}
              onKeyDown={(event) => handleBarKeyDown(event, idx)}
              className="ui-focus-ring group relative flex h-full min-h-11 min-w-0 flex-1 cursor-pointer flex-col items-center justify-end rounded-t-[3px] focus-visible:z-10"
            >
              {isSelected ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 inset-y-0 rounded-t-[3px] bg-ink/10"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 inset-y-0 rounded-t-[3px] bg-transparent transition-colors group-hover:bg-fill"
                />
              )}

              {bar.isMissing ? (
                <span
                  aria-hidden="true"
                  data-testid="snow-bar-missing-dot"
                  className={joinClasses(
                    "relative mb-1 h-1.5 w-1.5 shrink-0 rounded-full",
                    isSelected ? "bg-ink" : "bg-outline",
                  )}
                />
              ) : bar.heightPercent > 0 ? (
                <span
                  aria-hidden="true"
                  style={depthBarStyle}
                  className={joinClasses(
                    "relative w-full min-h-[2px] rounded-t-[3px]",
                    isSelected
                      ? "border-[1.5px] border-ink bg-ink"
                      : bar.isForecast
                        ? "border-[1.5px] border-b-0 border-snow-past bg-snow-forecast"
                        : "bg-snow-past",
                  )}
                />
              ) : null}

              {!bar.isMissing && freshBarStyle ? (
                <span
                  aria-hidden="true"
                  style={freshBarStyle}
                  className={joinClasses(
                    "pointer-events-none absolute bottom-0 left-1/4 w-1/2 min-h-[2px] rounded-t-[1px]",
                    isSelected ? "bg-surface/45" : "bg-ink/25",
                  )}
                />
              ) : null}
            </button>
          );
        })}
      </div>

      {layout.allZero ? (
        <p className="text-xs text-muted">Ingen beregnet snø i valgt periode.</p>
      ) : null}

      {footerRow}
    </div>
  );
}
