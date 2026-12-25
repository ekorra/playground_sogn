"use client";

import type { BasemapId, OverlayLayerId } from "@/config/map-layers";
import {
  AvalancheOverlaySection,
  BasemapSection,
  FrostStationsSection,
} from "@/components/map/LayerControlsSections";
import { Icon } from "@/components/ui/Icon";
import { joinClasses } from "@/lib/ui/primitives";

interface LayerControlPanelProps {
  readonly isOpen: boolean;
  readonly onToggleOpen: () => void;
  readonly basemap: BasemapId;
  readonly onChangeBasemap: (basemap: BasemapId) => void;
  readonly activeLayers: readonly OverlayLayerId[];
  readonly onToggleLayer: (layerId: OverlayLayerId) => void;
  readonly steepnessOpacity: number;
  readonly runoutOpacity: number;
  readonly onChangeOpacity: (layerId: OverlayLayerId, opacity: number) => void;
  readonly stationsEnabled: boolean;
  readonly onToggleStations: () => void;
  readonly stationsCount?: number;
  readonly stationsLoading?: boolean;
  readonly stationsConfigured?: boolean | null;
  readonly stationsStale?: boolean;
  readonly stationsError?: string | null;
  readonly onResetView: () => void;
}

/**
 * Sammenfoldbart lagpanel brukt i eldre mobiloppsett (< 1024 px) frem til `task-021`.
 */
export function LayerControlPanel({
  isOpen,
  onToggleOpen,
  basemap,
  onChangeBasemap,
  activeLayers,
  onToggleLayer,
  steepnessOpacity,
  runoutOpacity,
  onChangeOpacity,
  stationsEnabled,
  onToggleStations,
  stationsCount = 0,
  stationsLoading = false,
  stationsConfigured = null,
  stationsStale = false,
  stationsError = null,
  onResetView,
}: LayerControlPanelProps) {
  const activeCount = activeLayers.length + (stationsEnabled ? 1 : 0);

  return (
    <div className="pointer-events-auto flex flex-col items-end gap-2">
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={isOpen}
        aria-controls="map-layer-panel"
        className={joinClasses(
          "ui-focus-ring flex min-h-10 cursor-pointer items-center gap-2 rounded-button border px-3 py-2 text-sm font-semibold shadow-map-control transition-colors motion-reduce:transition-none",
          isOpen
            ? "border-ink bg-ink text-surface"
            : "border-line bg-surface text-ink hover:bg-fill",
        )}
      >
        <Icon name="layers" size={18} />
        <span>Kartlag</span>
        {activeCount > 0 ? (
          <span
            className={joinClasses(
              "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-bold",
              isOpen ? "bg-surface text-ink" : "bg-ink text-surface",
            )}
          >
            {activeCount}
          </span>
        ) : null}
      </button>

      {isOpen ? (
        <section
          id="map-layer-panel"
          role="region"
          aria-label="Kartlag og bakgrunnskart"
          className="w-[min(19rem,calc(100vw-1.5rem))] space-y-4 rounded-card border border-line bg-surface p-4 text-ink shadow-map-card"
        >
          <AvalancheOverlaySection
            activeLayers={activeLayers}
            onToggleLayer={onToggleLayer}
            steepnessOpacity={steepnessOpacity}
            runoutOpacity={runoutOpacity}
            onChangeOpacity={onChangeOpacity}
          />

          <div className="border-t border-line pt-3">
            <FrostStationsSection
              stationsEnabled={stationsEnabled}
              onToggleStations={onToggleStations}
              stationsCount={stationsCount}
              stationsLoading={stationsLoading}
              stationsConfigured={stationsConfigured}
              stationsStale={stationsStale}
              stationsError={stationsError}
            />
          </div>

          <div className="border-t border-line pt-3">
            <BasemapSection basemap={basemap} onChangeBasemap={onChangeBasemap} />
          </div>

          <div className="border-t border-line pt-3">
            <button
              type="button"
              onClick={onResetView}
              className="ui-focus-ring inline-flex min-h-10 w-full cursor-pointer items-center justify-center rounded-button border border-outline bg-fill px-3 text-sm font-semibold text-ink transition-colors hover:bg-fill-strong"
            >
              Tilbake til Sogndal
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
