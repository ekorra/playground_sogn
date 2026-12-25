"use client";

import { useState } from "react";
import type { OverlayLayerId } from "@/config/map-layers";
import { Icon } from "@/components/ui/Icon";
import { buildLegendEntries, type LegendEntry } from "@/lib/map/legend";
import { joinClasses } from "@/lib/ui/primitives";
import type { SnowLayerTheme } from "@/types/snow";

interface MapLegendProps {
  readonly activeLayers: readonly OverlayLayerId[];
  readonly snowEnabled?: boolean;
  readonly snowTheme?: SnowLayerTheme;
  readonly onToggleOverlayLayer?: (layerId: OverlayLayerId) => void;
  readonly onToggleSnow?: () => void;
  /** På mobil vises ett lag om gangen med «+ N til» når flere lag er aktive. */
  readonly collapsible?: boolean;
}

function getGridClass(count: number): {
  readonly gridClass: string;
  readonly barWidthClass: string;
} {
  if (count === 3) {
    return { gridClass: "grid-cols-3", barWidthClass: "sm:min-w-[260px]" };
  }
  if (count === 5) {
    return { gridClass: "grid-cols-5", barWidthClass: "sm:min-w-[230px]" };
  }
  return { gridClass: "grid-cols-8", barWidthClass: "sm:min-w-[224px]" };
}

function LegendRow({
  entry,
  onRemove,
  extraControl,
}: {
  readonly entry: LegendEntry;
  readonly onRemove?: () => void;
  readonly extraControl?: React.ReactNode;
}) {
  const { gridClass, barWidthClass } = getGridClass(entry.swatches.length);

  return (
    <div
      role="group"
      aria-label={entry.accessibleName}
      className="flex min-w-0 items-center gap-2 py-0.5"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-2.5">
        <span className="shrink-0 truncate text-xs font-bold leading-none text-ink">
          {entry.label}
        </span>

        <div className={joinClasses("min-w-0 flex-1", barWidthClass)}>
          <div
            aria-hidden="true"
            className={joinClasses(
              "grid h-2.5 w-full overflow-hidden rounded-sm border border-ink/20",
              gridClass,
            )}
          >
            {entry.swatches.map((swatch, idx) => (
              <span
                key={`${entry.id}-bar-${idx}`}
                className="h-full border-r border-surface/50 last:border-r-0"
                style={{ backgroundColor: swatch.color }}
              />
            ))}
          </div>

          <ul
            aria-label={`Skala for ${entry.accessibleName}`}
            className={joinClasses("mt-1 grid w-full gap-x-0.5", gridClass)}
          >
            {entry.swatches.map((swatch, idx) => {
              const showSeparateMobileTick = swatch.shortLabel !== swatch.fullLabel;
              return (
                <li
                  key={`${entry.id}-tick-${idx}`}
                  className={joinClasses(
                    "min-w-0 text-xs leading-none text-muted",
                    entry.id === "runout" ? "text-center" : "text-left",
                  )}
                >
                  {showSeparateMobileTick ? (
                    <>
                      <span aria-hidden="true" className="block truncate sm:hidden">
                        {swatch.shortLabel}
                      </span>
                      <span className="sr-only sm:not-sr-only sm:block sm:whitespace-nowrap sm:text-xs sm:leading-none sm:text-muted">
                        {swatch.screenReaderLabel &&
                        swatch.screenReaderLabel !== swatch.fullLabel ? (
                          <>
                            <span aria-hidden="true">{swatch.fullLabel}</span>
                            <span className="sr-only">{swatch.screenReaderLabel}</span>
                          </>
                        ) : (
                          swatch.fullLabel
                        )}
                      </span>
                    </>
                  ) : (
                    <>
                      <span aria-hidden="true" className="block truncate">
                        {swatch.fullLabel}
                      </span>
                      {swatch.screenReaderLabel ? (
                        <span className="sr-only">{swatch.screenReaderLabel}</span>
                      ) : null}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {extraControl}

      {onRemove ? (
        <button
          type="button"
          aria-label={entry.removeLabel}
          title={entry.removeLabel}
          onClick={onRemove}
          className="ui-focus-ring inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-control-sm text-muted transition-colors hover:bg-fill hover:text-ink lg:h-9 lg:w-9"
        >
          <Icon name="close" size={16} />
        </button>
      ) : null}
    </div>
  );
}

/**
 * Kompakt vannrett tegnforklaring (Spec 12, `task-026`):
 * én rad per aktivt rasterlag med navn, fargeskala og av-knapp.
 * På mobil vises ett lag om gangen med «+ N til» når flere er aktive.
 */
export function MapLegend({
  activeLayers,
  snowEnabled = false,
  snowTheme = "sd",
  onToggleOverlayLayer,
  onToggleSnow,
  collapsible = false,
}: MapLegendProps) {
  const [expanded, setExpanded] = useState(false);

  const entries = buildLegendEntries({ activeLayers, snowEnabled, snowTheme });
  if (entries.length === 0) {
    return null;
  }

  const hasOverflow = collapsible && entries.length > 1;
  const isExpanded = hasOverflow && expanded;
  const visibleEntries = hasOverflow && !isExpanded ? entries.slice(0, 1) : entries;
  const hiddenCount = entries.length - 1;

  const getRemoveHandler = (id: LegendEntry["id"]): (() => void) | undefined => {
    if (id === "snow") {
      if (!onToggleSnow) return undefined;
      return () => {
        if (entries.length <= 2) setExpanded(false);
        onToggleSnow();
      };
    }
    if (!onToggleOverlayLayer) return undefined;
    return () => {
      if (entries.length <= 2) setExpanded(false);
      onToggleOverlayLayer(id);
    };
  };

  return (
    <aside
      role="region"
      aria-label="Tegnforklaring"
      className="pointer-events-auto w-full rounded-control border border-line bg-surface/95 px-2.5 py-1 text-xs text-ink shadow-map-control backdrop-blur-sm sm:w-auto sm:max-w-full lg:max-w-[calc(100%-4.5rem)]"
    >
      <div className="divide-y divide-line">
        {visibleEntries.map((entry, idx) => (
          <LegendRow
            key={entry.id}
            entry={entry}
            onRemove={getRemoveHandler(entry.id)}
            extraControl={
              hasOverflow && !isExpanded && idx === 0 ? (
                <button
                  type="button"
                  aria-expanded={false}
                  onClick={() => setExpanded(true)}
                  className="ui-focus-ring inline-flex min-h-11 shrink-0 cursor-pointer items-center whitespace-nowrap rounded-control-sm border border-outline bg-fill px-2 text-xs font-semibold text-ink transition-colors hover:bg-fill-strong lg:min-h-9"
                >
                  + {hiddenCount} til
                </button>
              ) : undefined
            }
          />
        ))}
      </div>

      {isExpanded ? (
        <div className="flex justify-end border-t border-line pt-1">
          <button
            type="button"
            aria-expanded={true}
            onClick={() => setExpanded(false)}
            className="ui-focus-ring inline-flex min-h-11 cursor-pointer items-center rounded-control-sm px-2.5 text-xs font-semibold text-muted transition-colors hover:bg-fill hover:text-ink lg:min-h-9"
          >
            Skjul
          </button>
        </div>
      ) : null}
    </aside>
  );
}
