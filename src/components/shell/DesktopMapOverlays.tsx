"use client";

import type { ReactNode } from "react";
import type { RegobsLayerControls } from "@/components/avalanche/RegobsLayerControls";
import type { RegobsObservationList } from "@/components/avalanche/RegobsObservationList";
import type { KartvalgLayersProps } from "@/components/map/LayerControlsSections";
import { MapAttribution } from "@/components/map/MapAttribution";
import { MapDetailPanel } from "@/components/map/MapDetailPanel";
import { MapLegend } from "@/components/map/MapLegend";
import { Terrain3DControls } from "@/components/map/Terrain3DControls";
import {
  MapControls,
  MyLocationStatusBanner,
  type MyLocationControlProps,
} from "@/components/shell/MapControls";
import { Icon } from "@/components/ui/Icon";
import type { SnowLayerControls } from "@/components/snow/SnowLayerControls";
import { AvalancheTheme } from "@/components/themes/AvalancheTheme";
import { CameraTheme } from "@/components/themes/CameraTheme";
import { SnowTheme } from "@/components/themes/SnowTheme";
import { WeatherTheme } from "@/components/themes/WeatherTheme";
import type { BasemapId, OverlayLayerId } from "@/config/map-layers";
import type { SkiSpot } from "@/config/ski-spots";
import type { MapThemeId } from "@/config/themes";
import type { UseAvalancheForecastResult } from "@/hooks/useAvalancheForecast";
import type { BuildInfo } from "@/hooks/useBuildInfo";
import type { useCameras } from "@/hooks/useCameras";
import type { usePointDetails } from "@/hooks/usePointDetails";
import type { useRegobs } from "@/hooks/useRegobs";
import type { useRoadWeather } from "@/hooks/useRoadWeather";
import type { useSnowLayer } from "@/hooks/useSnowLayer";
import type { useStations } from "@/hooks/useStations";
import type { useTerrain3D } from "@/hooks/useTerrain3D";
import type { MapViewState } from "@/lib/map-url";
import type { SnowLayerTheme } from "@/types/snow";
import type { WeatherStationObservation } from "@/types/weather";

export interface PanelGroups {
  readonly stationsProps: {
    readonly onToggleStations: () => void;
    readonly stations: readonly WeatherStationObservation[];
    readonly stationsCount: number;
    readonly stationsLoading: boolean;
    readonly stationsConfigured: boolean | null;
    readonly stationsStale: boolean;
    readonly stationsError: string | null;
    readonly selectedStationId: string | null;
    readonly onSelectStation: (station: WeatherStationObservation) => void;
  };
  readonly snowControlsProps: Omit<
    React.ComponentProps<typeof SnowLayerControls>,
    "enabled" | "embedded"
  >;
  readonly regobsControlsProps: Omit<
    React.ComponentProps<typeof RegobsLayerControls>,
    "enabled" | "embedded"
  >;
  readonly regobsListProps: Omit<
    React.ComponentProps<typeof RegobsObservationList>,
    "embedded"
  >;
  readonly cameraThemeProps: Omit<
    React.ComponentProps<typeof CameraTheme>,
    "camerasEnabled" | "weatherEnabled" | "isToday"
  >;
  readonly terrainControlsProps: Omit<
    React.ComponentProps<typeof Terrain3DControls>,
    "terrain3d" | "hideToggle" | "embedded"
  >;
  readonly detailPanelProps: Omit<
    React.ComponentProps<typeof MapDetailPanel>,
    "positioning"
  >;
}

export function buildPanelGroups(params: {
  readonly stations: ReturnType<typeof useStations>;
  readonly snow: ReturnType<typeof useSnowLayer>;
  readonly regobs: ReturnType<typeof useRegobs>;
  readonly roadWeather: ReturnType<typeof useRoadWeather>;
  readonly cameras: ReturnType<typeof useCameras>;
  readonly terrain: ReturnType<typeof useTerrain3D>;
  readonly pointDetails: ReturnType<typeof usePointDetails>;
  readonly avalancheForecast: UseAvalancheForecastResult;
  readonly selectedDay: string;
  readonly todayOslo: string;
  readonly onClearObservationSelection: () => void;
  readonly onClearStation: () => void;
  readonly onClearPoint: () => void;
  readonly onClearRoadStationSelection: () => void;
  readonly onOpenAvalancheTheme: () => void;
}): PanelGroups {
  const {
    stations,
    snow,
    regobs,
    roadWeather,
    cameras,
    terrain,
    pointDetails,
    avalancheForecast,
    selectedDay,
    todayOslo,
    onClearObservationSelection,
    onClearStation,
    onClearPoint,
    onClearRoadStationSelection,
    onOpenAvalancheTheme,
  } = params;

  return {
    stationsProps: {
      onToggleStations: stations.handleToggleStations,
      stations: stations.stationsData?.stations ?? [],
      stationsCount: stations.stationsData?.stations.length ?? 0,
      stationsLoading: stations.stationsLoading,
      stationsConfigured: stations.stationsData ? stations.stationsData.configured : null,
      stationsStale: stations.stationsData?.stale ?? false,
      stationsError: stations.stationsError,
      selectedStationId: stations.selectedStation?.id ?? null,
      onSelectStation: stations.handleSelectStationFromList,
    },
    snowControlsProps: {
      onToggleEnabled: snow.handleToggleSnow,
      theme: snow.snowTheme,
      onChangeTheme: snow.handleChangeSnowTheme,
      todayOslo,
      sliderDates: snow.snowSliderDates,
      selectedDate: selectedDay,
      onSelectDate: snow.handleSelectSnowDate,
      playing: snow.snowPlaying,
      onTogglePlaying: snow.handleToggleSnowPlaying,
      periodFrom: snow.snowPeriodFrom,
      periodTo: snow.snowPeriodTo,
      periodError: snow.snowPeriodValidation.ok ? null : snow.snowPeriodValidation.error,
      activePreset: snow.snowActivePreset,
      onChangePeriodFrom: snow.handleChangeSnowPeriodFrom,
      onChangePeriodTo: snow.handleChangeSnowPeriodTo,
      onApplyPreset: snow.handleApplySnowPreset,
      opacity: snow.snowOpacity,
      onChangeOpacity: snow.setSnowOpacity,
    },
    regobsControlsProps: {
      onToggleEnabled: regobs.handleToggleRegobs,
      days: regobs.regobsDays,
      onChangeDays: regobs.handleChangeRegobsDays,
      category: regobs.regobsCategory,
      onChangeCategory: regobs.setRegobsCategory,
      filteredCount: regobs.filteredRegobsCount,
      totalCount: regobs.totalRegobsCount,
      loading: regobs.regobsLoading,
      stale: regobs.regobsData?.meta.stale ?? false,
      error: regobs.regobsError,
    },
    regobsListProps: {
      open: regobs.obsListOpen,
      onToggleOpen: () => regobs.setObsListOpen((prev) => !prev),
      filteredCount: regobs.filteredRegobsCount,
      data: regobs.filteredRegobsData,
      selectedObservation: regobs.selectedObservation,
      onSelectObservation: regobs.handleSelectObservation,
    },
    cameraThemeProps: {
      onToggleCameras: cameras.handleToggleCameras,
      cameraSourceFilter: cameras.cameraSourceFilter,
      onChangeCameraSourceFilter: cameras.setCameraSourceFilter,
      availableOnly: cameras.camerasAvailableOnly,
      onChangeAvailableOnly: cameras.setCamerasAvailableOnly,
      cameraGroups: cameras.cameraGroups,
      totalCameraCount: cameras.totalCameraCount,
      staleCameraCount: cameras.staleCameraCount,
      unavailableCameraCount: cameras.unavailableCameraCount,
      camerasLoading: cameras.camerasLoading,
      camerasCacheStale:
        cameras.cameraSourceFilter !== "local" && (cameras.camerasData?.meta.stale ?? false),
      camerasError: cameras.cameraSourceFilter === "local" ? null : cameras.camerasError,
      localCamerasError:
        cameras.cameraSourceFilter === "vegvesen" ? null : cameras.localCamerasError,
      camerasImageVersion: cameras.camerasImageVersion,
      onRefreshCameras: cameras.handleRefreshCameras,
      selectedCameraId: cameras.selectedCamera?.id ?? null,
      onSelectCamera: cameras.handleSelectCamera,
      onToggleWeather: roadWeather.handleToggleWeather,
      weatherStations: roadWeather.weatherStations,
      weatherLoading: roadWeather.weatherLoading,
      weatherCacheStale: roadWeather.weatherData?.meta.stale ?? false,
      weatherError: roadWeather.weatherError,
      onRefreshWeather: roadWeather.handleRefreshWeather,
      selectedWeatherStationId: roadWeather.selectedWeatherStation?.id ?? null,
      onSelectWeatherStation: roadWeather.handleSelectWeatherStation,
    },
    terrainControlsProps: {
      onToggleTerrain3D: terrain.handleToggleTerrain3D,
      hillshadeEnabled: terrain.hillshadeEnabled,
      onToggleHillshade: terrain.handleToggleHillshade,
      dragMode: terrain.dragMode,
      onChangeDragMode: terrain.handleChangeDragMode,
      pitch: terrain.livePitch,
      onChangePitch: terrain.handleChangePitch,
      onSelectPitchPreset: terrain.handleSelectPitchPreset,
      bearing: terrain.liveBearing,
      onRotateBy: terrain.handleRotateBy,
      onResetNorth: terrain.handleResetNorth,
      exaggeration: terrain.terrainExaggeration,
      onChangeExaggeration: terrain.setTerrainExaggeration,
      orbitPlaying: terrain.orbitPlaying,
      onToggleOrbitPlaying: terrain.handleToggleOrbitPlaying,
      helpOpen: terrain.helpOpen,
      onToggleHelp: terrain.handleToggleHelp,
      onCloseHelp: terrain.handleCloseHelp,
    },
    detailPanelProps: {
      selectedObservation: regobs.selectedObservation,
      onCloseObservation: onClearObservationSelection,
      selectedStation: stations.selectedStation,
      onRequestStationForecast: pointDetails.handleRequestStationForecast,
      onCloseStation: onClearStation,
      selectedWeatherStation: roadWeather.selectedWeatherStation,
      roadWeatherLoading: roadWeather.weatherLoading,
      onRefreshRoadWeather: roadWeather.handleRefreshWeather,
      onCloseRoadWeather: onClearRoadStationSelection,
      pointSelection: pointDetails.pointSelection,
      weatherForecast: pointDetails.weatherForecast,
      weatherLoading: pointDetails.weatherLoading,
      weatherError: pointDetails.weatherError,
      onRetryWeather: pointDetails.retryWeather,
      snowData: pointDetails.snowData,
      snowLoading: pointDetails.snowLoading,
      snowError: pointDetails.snowError,
      snowRetryable: pointDetails.snowRetryable,
      onRetrySnow: pointDetails.retrySnow,
      avalancheForecast,
      selectedDay,
      todayOslo,
      onSelectDay: snow.handleSelectSnowDate,
      onOpenAvalancheTheme,
      onClosePoint: onClearPoint,
      registerPointCardElement: pointDetails.registerCardElement,
    },
  };
}

/**
 * Bygger de fire temapanelene for både web- og mobilskall med felles `selectedDay`.
 */
export function buildDesktopThemePanels(params: {
  readonly viewState: MapViewState;
  readonly forecast: UseAvalancheForecastResult;
  readonly selectedDay: string;
  readonly todayOslo: string;
  readonly isToday: boolean;
  readonly isHistoric: boolean;
  readonly snowEnabled: boolean;
  readonly regobsEnabled: boolean;
  readonly stationsEnabled: boolean;
  readonly camerasEnabled: boolean;
  readonly weatherEnabled: boolean;
  readonly selectedSpotId: string | null;
  readonly onSelectSkiSpot: (spot: SkiSpot) => void;
  readonly onToggleLayer: (layerId: OverlayLayerId) => void;
  readonly onChangeOpacity: (layerId: OverlayLayerId, opacity: number) => void;
  readonly groups: PanelGroups;
}): Record<MapThemeId, ReactNode> {
  const {
    viewState,
    forecast,
    selectedDay,
    todayOslo,
    isToday,
    isHistoric,
    snowEnabled,
    regobsEnabled,
    stationsEnabled,
    camerasEnabled,
    weatherEnabled,
    selectedSpotId,
    onSelectSkiSpot,
    onToggleLayer,
    onChangeOpacity,
    groups,
  } = params;

  const selectedPointCoords = groups.detailPanelProps.pointSelection
    ? {
        lat: groups.detailPanelProps.pointSelection.lat,
        lng: groups.detailPanelProps.pointSelection.lng,
      }
    : null;

  return {
    avalanche: (
      <AvalancheTheme
        forecast={forecast}
        isHistoric={isHistoric}
        activeLayers={viewState.layers}
        onToggleLayer={onToggleLayer}
        steepnessOpacity={viewState.steepnessOpacity}
        runoutOpacity={viewState.runoutOpacity}
        onChangeOpacity={onChangeOpacity}
        regobsEnabled={regobsEnabled}
        regobsControlsProps={groups.regobsControlsProps}
        regobsListProps={groups.regobsListProps}
        selectedObservation={groups.detailPanelProps.selectedObservation}
        onCloseObservation={groups.detailPanelProps.onCloseObservation}
      />
    ),
    snow: (
      <SnowTheme
        enabled={snowEnabled}
        {...groups.snowControlsProps}
        selectedCoords={selectedPointCoords}
        pointData={groups.detailPanelProps.snowData}
        pointLoading={groups.detailPanelProps.snowLoading}
        pointError={groups.detailPanelProps.snowError}
        pointRetryable={groups.detailPanelProps.snowRetryable}
        onRetryPoint={groups.detailPanelProps.onRetrySnow}
      />
    ),
    weather: (
      <WeatherTheme
        selectedDay={selectedDay}
        todayOslo={todayOslo}
        selectedSpotId={selectedSpotId}
        onSelectSpot={onSelectSkiSpot}
        stationsEnabled={stationsEnabled}
        {...groups.stationsProps}
        roadWeatherEnabled={weatherEnabled}
        onToggleRoadWeather={groups.cameraThemeProps.onToggleWeather}
        roadWeatherCount={groups.cameraThemeProps.weatherStations.length}
        roadWeatherLoading={groups.cameraThemeProps.weatherLoading}
        roadWeatherStale={groups.cameraThemeProps.weatherCacheStale}
        roadWeatherError={groups.cameraThemeProps.weatherError}
      />
    ),
    cameras: (
      <CameraTheme
        isToday={isToday}
        camerasEnabled={camerasEnabled}
        weatherEnabled={weatherEnabled}
        {...groups.cameraThemeProps}
      />
    ),
  };
}

export function DesktopMapOverlays({
  activeLayers,
  snowEnabled,
  snowTheme,
  onToggleOverlayLayer,
  onToggleSnow,
  terrainExaggerated = false,
  myLocation = null,
  tileWarning,
  onDismissTileWarning,
  detailPanelProps,
  showTerrainAttribution,
}: {
  readonly activeLayers: readonly OverlayLayerId[];
  readonly snowEnabled: boolean;
  readonly snowTheme: SnowLayerTheme;
  readonly onToggleOverlayLayer?: (layerId: OverlayLayerId) => void;
  readonly onToggleSnow?: () => void;
  readonly terrainExaggerated?: boolean;
  readonly myLocation?: MyLocationControlProps | null;
  readonly tileWarning: string | null;
  readonly onDismissTileWarning: () => void;
  readonly detailPanelProps: PanelGroups["detailPanelProps"];
  readonly showTerrainAttribution: boolean;
}) {
  return (
    <>
      <div className="pointer-events-none absolute left-4 top-4 z-10 flex max-w-[calc(100%-5.5rem)] flex-col items-start gap-2">
        <MapLegend
          activeLayers={activeLayers}
          snowEnabled={snowEnabled}
          snowTheme={snowTheme}
          onToggleOverlayLayer={onToggleOverlayLayer}
          onToggleSnow={onToggleSnow}
        />

        {terrainExaggerated ? (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-control border border-outline bg-surface/95 px-3 py-1.5 text-xs font-semibold text-ink shadow-map-control backdrop-blur-sm"
          >
            <Icon name="alert" size={14} />
            <span>Høydene er forsterket</span>
          </div>
        ) : null}

        {myLocation?.statusNotice ? (
          <MyLocationStatusBanner
            status={myLocation.status}
            statusNotice={myLocation.statusNotice}
            onDismissNotice={myLocation.onDismissNotice}
          />
        ) : null}
      </div>

      {tileWarning ? (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto absolute left-1/2 top-4 z-30 flex max-w-[calc(100%-9rem)] -translate-x-1/2 items-center gap-3 rounded-control border border-outline bg-surface px-3.5 py-2 text-xs text-ink shadow-map-card"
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

      <MapDetailPanel positioning="absolute" {...detailPanelProps} />
      <MapAttribution
        positioning="absolute"
        showTerrainAttribution={showTerrainAttribution}
      />
    </>
  );
}

export function DesktopMapControlsSlot({
  kartvalgOpen,
  onToggleKartvalg,
  onCloseKartvalg,
  basemap,
  onChangeBasemap,
  layersProps,
  terrain3d,
  terrainControlsProps,
  myLocation = null,
  onResetView,
  onZoomIn,
  onZoomOut,
  buildInfo,
}: {
  readonly kartvalgOpen: boolean;
  readonly onToggleKartvalg: () => void;
  readonly onCloseKartvalg: () => void;
  readonly basemap: BasemapId;
  readonly onChangeBasemap: (basemap: BasemapId) => void;
  readonly layersProps: KartvalgLayersProps;
  readonly terrain3d: boolean;
  readonly terrainControlsProps: PanelGroups["terrainControlsProps"];
  readonly myLocation?: MyLocationControlProps | null;
  readonly onResetView: () => void;
  readonly onZoomIn: () => void;
  readonly onZoomOut: () => void;
  readonly buildInfo: BuildInfo | null;
}) {
  return (
    <MapControls
      kartvalgOpen={kartvalgOpen}
      onToggleKartvalg={onToggleKartvalg}
      onCloseKartvalg={onCloseKartvalg}
      basemap={basemap}
      onChangeBasemap={onChangeBasemap}
      layersProps={layersProps}
      hillshadeEnabled={terrainControlsProps.hillshadeEnabled}
      onToggleHillshade={terrainControlsProps.onToggleHillshade}
      onResetView={onResetView}
      terrain3d={terrain3d}
      onToggleTerrain3D={terrainControlsProps.onToggleTerrain3D}
      terrainPanelSlot={
        <Terrain3DControls
          terrain3d={terrain3d}
          hideToggle
          embedded
          {...terrainControlsProps}
        />
      }
      myLocation={myLocation}
      bearing={terrainControlsProps.bearing}
      onZoomIn={onZoomIn}
      onZoomOut={onZoomOut}
      onResetNorth={terrainControlsProps.onResetNorth}
      buildInfo={buildInfo}
    />
  );
}
