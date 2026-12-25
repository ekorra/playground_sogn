"use client";

import type { ComponentProps, ReactNode } from "react";
import { AvalancheForecastCard } from "@/components/avalanche/AvalancheForecastCard";
import { RegobsLayerControls } from "@/components/avalanche/RegobsLayerControls";
import { RegobsObservationList } from "@/components/avalanche/RegobsObservationList";
import { LayerControlPanel } from "@/components/map/LayerControlPanel";
import { MapAttribution } from "@/components/map/MapAttribution";
import { MapDetailPanel } from "@/components/map/MapDetailPanel";
import { MapHeader } from "@/components/map/MapHeader";
import { MapLegend } from "@/components/map/MapLegend";
import { Terrain3DControls } from "@/components/map/Terrain3DControls";
import { SnowLayerControls } from "@/components/snow/SnowLayerControls";
import { VegvesenLayerControls } from "@/components/vegvesen/VegvesenLayerControls";
import { SkiSpotBar } from "@/components/weather/SkiSpotBar";
import type { BasemapId, OverlayLayerId } from "@/config/map-layers";
import type { BuildInfo } from "@/hooks/useBuildInfo";
import type { MapViewState } from "@/lib/map-url";

interface LegacyMapOverlaysProps {
  readonly buildInfo: BuildInfo | null;
  readonly viewState: MapViewState;
  readonly topLeftExtra?: ReactNode;
  readonly panelOpen: boolean;
  readonly onTogglePanelOpen: () => void;
  readonly onChangeBasemap: (basemap: BasemapId) => void;
  readonly onToggleLayer: (layerId: OverlayLayerId) => void;
  readonly onChangeOpacity: (layerId: OverlayLayerId, opacity: number) => void;
  readonly onResetView: () => void;
  readonly tileWarning: string | null;
  readonly onDismissTileWarning: () => void;
  readonly stationsEnabled: boolean;
  readonly snowEnabled: boolean;
  readonly regobsEnabled: boolean;
  readonly camerasEnabled: boolean;
  readonly weatherEnabled: boolean;
  readonly selectedSpotId: string | null;
  readonly onSelectSkiSpot: ComponentProps<typeof SkiSpotBar>["onSelectSpot"];
  readonly stationsProps: Pick<
    ComponentProps<typeof LayerControlPanel>,
    | "onToggleStations"
    | "stationsCount"
    | "stationsLoading"
    | "stationsConfigured"
    | "stationsStale"
    | "stationsError"
  >;
  readonly snowControlsProps: Omit<
    ComponentProps<typeof SnowLayerControls>,
    "enabled" | "embedded"
  >;
  readonly regobsControlsProps: Omit<
    ComponentProps<typeof RegobsLayerControls>,
    "enabled" | "embedded"
  >;
  readonly regobsListProps: Omit<
    ComponentProps<typeof RegobsObservationList>,
    "embedded"
  >;
  readonly vegvesenControlsProps: Omit<
    ComponentProps<typeof VegvesenLayerControls>,
    "camerasEnabled" | "weatherEnabled" | "embedded"
  >;
  readonly terrainControlsProps: Omit<
    ComponentProps<typeof Terrain3DControls>,
    "terrain3d" | "hideToggle" | "embedded"
  >;
  readonly detailPanelProps: Omit<
    ComponentProps<typeof MapDetailPanel>,
    "positioning"
  >;
  readonly showTerrainAttribution: boolean;
}

/**
 * Midlertidig beholdt flytende oppsett for skjermer under 1024 px frem til
 * mobilskallet med bunnark implementeres i `task-021`.
 */
export function LegacyMapOverlays({
  buildInfo,
  viewState,
  topLeftExtra,
  panelOpen,
  onTogglePanelOpen,
  onChangeBasemap,
  onToggleLayer,
  onChangeOpacity,
  onResetView,
  tileWarning,
  onDismissTileWarning,
  stationsEnabled,
  snowEnabled,
  regobsEnabled,
  camerasEnabled,
  weatherEnabled,
  selectedSpotId,
  onSelectSkiSpot,
  stationsProps,
  snowControlsProps,
  regobsControlsProps,
  regobsListProps,
  vegvesenControlsProps,
  terrainControlsProps,
  detailPanelProps,
  showTerrainAttribution,
}: LegacyMapOverlaysProps) {
  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 flex items-start justify-between gap-3 p-3 sm:p-4">
        <div className="pointer-events-none flex max-h-[calc(100dvh-2rem)] w-[min(21rem,calc(100vw-1.5rem))] flex-col gap-2 overflow-y-auto">
          <MapHeader
            buildInfo={buildInfo}
            lat={viewState.lat}
            lng={viewState.lng}
            zoom={viewState.zoom}
          />
          <div className="pointer-events-auto">
            <SkiSpotBar selectedSpotId={selectedSpotId} onSelectSpot={onSelectSkiSpot} />
          </div>
          <div className="pointer-events-auto">
            <AvalancheForecastCard compact />
          </div>
          {topLeftExtra ? (
            <div className="pointer-events-auto shadow-map-control">{topLeftExtra}</div>
          ) : null}
        </div>

        <div className="pointer-events-none flex max-h-[calc(100dvh-2rem)] flex-col items-end gap-2 overflow-y-auto">
          <LayerControlPanel
            isOpen={panelOpen}
            onToggleOpen={onTogglePanelOpen}
            basemap={viewState.basemap}
            onChangeBasemap={onChangeBasemap}
            activeLayers={viewState.layers}
            onToggleLayer={onToggleLayer}
            steepnessOpacity={viewState.steepnessOpacity}
            runoutOpacity={viewState.runoutOpacity}
            onChangeOpacity={onChangeOpacity}
            stationsEnabled={stationsEnabled}
            onResetView={onResetView}
            {...stationsProps}
          />
          <div className="pointer-events-auto">
            <SnowLayerControls enabled={snowEnabled} {...snowControlsProps} />
          </div>
          <div className="pointer-events-auto">
            <RegobsLayerControls enabled={regobsEnabled} {...regobsControlsProps} />
          </div>
          {regobsEnabled && regobsListProps.filteredCount > 0 ? (
            <RegobsObservationList {...regobsListProps} />
          ) : null}
          <div className="pointer-events-auto">
            <VegvesenLayerControls
              camerasEnabled={camerasEnabled}
              weatherEnabled={weatherEnabled}
              {...vegvesenControlsProps}
            />
          </div>
        </div>
      </div>

      {tileWarning ? (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto fixed left-1/2 top-20 z-20 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-control border border-outline bg-surface px-3.5 py-2 text-xs text-ink shadow-map-card"
        >
          <span>{tileWarning}</span>
          <button
            type="button"
            onClick={onDismissTileWarning}
            aria-label="Lukk advarsel"
            className="ui-focus-ring min-h-8 cursor-pointer rounded-control-sm border border-outline bg-fill px-2 py-0.5 text-xs font-semibold text-ink hover:bg-fill-strong"
          >
            Lukk
          </button>
        </div>
      ) : null}

      <div className="pointer-events-none fixed bottom-10 left-3 z-20 flex flex-col items-start gap-2 sm:left-4">
        <Terrain3DControls terrain3d={viewState.terrain3d} {...terrainControlsProps} />
        <MapLegend
          activeLayers={viewState.layers}
          snowEnabled={snowEnabled}
          snowTheme={snowControlsProps.theme}
        />
      </div>

      <MapDetailPanel positioning="fixed" {...detailPanelProps} />
      <MapAttribution positioning="fixed" showTerrainAttribution={showTerrainAttribution} />
    </>
  );
}
