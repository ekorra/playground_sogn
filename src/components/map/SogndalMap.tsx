"use client";

import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import type maplibregl from "maplibre-gl";
import type { BasemapId, OverlayLayerId } from "@/config/map-layers";
import { SOGNDAL_CENTER } from "@/config/sogndal";
import { resolveMapTheme } from "@/config/themes";
import { useBuildInfo } from "@/hooks/useBuildInfo";
import { useCameras } from "@/hooks/useCameras";
import { useMapSelection } from "@/hooks/useMapSelection";
import { useMapViewState } from "@/hooks/useMapViewState";
import { useIsDesktop } from "@/hooks/useMediaQuery";
import { useMobileShellState } from "@/hooks/useMobileShellState";
import { usePointForecast } from "@/hooks/usePointForecast";
import { useRegobs } from "@/hooks/useRegobs";
import { useRoadWeather } from "@/hooks/useRoadWeather";
import { useSnowAutoEnable } from "@/hooks/useSnowAutoEnable";
import { useSnowLayer } from "@/hooks/useSnowLayer";
import { useStations } from "@/hooks/useStations";
import { useTerrain3D } from "@/hooks/useTerrain3D";
import {
  clampPitch,
  isTerrainExaggerated,
  normalizeBearing,
} from "@/lib/map/terrain-3d";
import type { MapViewState } from "@/lib/map-url";
import { MapCanvas } from "@/components/map/MapCanvas";
import { Terrain3DControls } from "@/components/map/Terrain3DControls";
import {
  DesktopMapControlsSlot,
  DesktopMapOverlays,
  buildDesktopThemePanels,
  buildPanelGroups,
} from "@/components/shell/DesktopMapOverlays";
import { DesktopShell } from "@/components/shell/DesktopShell";
import { MobileShell } from "@/components/shell/MobileShell";
import { CameraModal } from "@/components/vegvesen/CameraModal";

interface SogndalMapProps {
  readonly topLeftExtra?: ReactNode;
}

/**
 * Sammensetning av én fast MapLibre-instans, tema-/datahooks, webskall (>= 1024 px)
 * og mobilskall (< 1024 px) med bunnark i tre høyder.
 */
export function SogndalMap({ topLeftExtra }: SogndalMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const styleLoadedRef = useRef(false);
  const commitCameraRef = useRef<(map: maplibregl.Map) => void>(() => {});

  const isDesktop = useIsDesktop();
  const [tileWarning, setTileWarning] = useState<string | null>(null);
  const buildInfo = useBuildInfo();

  const {
    viewState,
    stateRef,
    applyInitialState,
    updateState,
    commitCamera,
    toggleFeatureLayer,
    setBasemap,
    setTheme,
    toggleOverlayLayer,
    changeOverlayOpacity,
    toggleHillshade,
    resetCameraToSogndal,
  } = useMapViewState();

  const activeTheme = resolveMapTheme(viewState);
  const stationsEnabled = viewState.featureLayers.includes("stations");
  const snowEnabled = viewState.featureLayers.includes("snow");
  const regobsEnabled = viewState.featureLayers.includes("regobs");
  const camerasEnabled = viewState.featureLayers.includes("cameras");
  const weatherEnabled = viewState.featureLayers.includes("roadweather");

  const { selection, pointMode, select, clear, clearKind } = useMapSelection();

  const terrain = useTerrain3D({
    mapRef,
    styleLoadedRef,
    stateRef,
    terrain3d: viewState.terrain3d,
    hillshadeEnabled: Boolean(viewState.hillshade),
    onToggleHillshade: toggleHillshade,
    basemap: viewState.basemap,
    updateState,
    commitCameraRef,
  });
  const { updateLiveAngles, stopOrbitSweep } = terrain;

  const commitCameraToStateAndUrl = useCallback(
    (map: maplibregl.Map) => {
      const center = map.getCenter();
      const pitch = clampPitch(map.getPitch());
      const bearing = normalizeBearing(map.getBearing());
      updateLiveAngles(pitch, bearing);
      commitCamera({
        lat: center.lat,
        lng: center.lng,
        zoom: map.getZoom(),
        pitch,
        bearing,
      });
    },
    [updateLiveAngles, commitCamera],
  );
  useEffect(() => {
    commitCameraRef.current = commitCameraToStateAndUrl;
  }, [commitCameraToStateAndUrl]);

  const pointForecast = usePointForecast({
    mapRef,
    selection,
    pointMode,
    onSelectPoint: select,
    onStopOrbitSweep: stopOrbitSweep,
  });
  const { fetchWeatherForPoint } = pointForecast;

  const {
    recordInitialUrl,
    handleSetTheme,
    markSnowToggledOff,
  } = useSnowAutoEnable({ snowEnabled, stateRef, updateState, setTheme });

  const onSelectSnowPoint = useCallback(
    (lat: number, lng: number) =>
      select(
        { kind: "point", lat, lng, altitudeM: null, label: null, spotId: null },
        "snow",
      ),
    [select],
  );
  const onClearSnowSelection = useCallback(() => clearKind("point", "snow"), [clearKind]);
  const onToggleSnowLayer = useCallback(() => {
    if (stateRef.current.featureLayers.includes("snow")) {
      markSnowToggledOff();
    }
    toggleFeatureLayer("snow");
  }, [stateRef, markSnowToggledOff, toggleFeatureLayer]);
  const snow = useSnowLayer({
    mapRef,
    styleLoadedRef,
    enabled: snowEnabled,
    onToggleEnabled: onToggleSnowLayer,
    selection,
    pointMode,
    onSelectSnowPoint,
    onClearSnowSelection,
  });

  const onSelectObservationId = useCallback(
    (regId: number) => select({ kind: "observation", regId }),
    [select],
  );
  const onClearObservationSelection = useCallback(
    () => clearKind("observation"),
    [clearKind],
  );
  const onToggleRegobsLayer = useCallback(
    () => toggleFeatureLayer("regobs"),
    [toggleFeatureLayer],
  );
  const regobs = useRegobs({
    mapRef,
    styleLoadedRef,
    enabled: regobsEnabled,
    onToggleEnabled: onToggleRegobsLayer,
    selection,
    onSelectObservationId,
    onClearObservationSelection,
  });

  const onSelectRoadStationId = useCallback(
    (stationId: string) => select({ kind: "roadStation", stationId }),
    [select],
  );
  const onClearRoadStationSelection = useCallback(
    () => clearKind("roadStation"),
    [clearKind],
  );
  const onToggleRoadWeatherLayer = useCallback(
    () => toggleFeatureLayer("roadweather"),
    [toggleFeatureLayer],
  );
  const roadWeather = useRoadWeather({
    mapRef,
    styleLoadedRef,
    enabled: weatherEnabled,
    onToggleEnabled: onToggleRoadWeatherLayer,
    selection,
    onSelectRoadStationId,
    onClearRoadStationSelection,
  });

  const onSelectCameraId = useCallback(
    (cameraId: string) => select({ kind: "camera", cameraId }),
    [select],
  );
  const onClearCameraSelection = useCallback(() => clearKind("camera"), [clearKind]);
  const onToggleCamerasLayer = useCallback(
    () => toggleFeatureLayer("cameras"),
    [toggleFeatureLayer],
  );
  const cameras = useCameras({
    mapRef,
    styleLoadedRef,
    enabled: camerasEnabled,
    themeOpen: activeTheme === "cameras",
    onToggleEnabled: onToggleCamerasLayer,
    selection,
    weatherData: roadWeather.weatherData,
    onSelectCameraId,
    onClearCameraSelection,
  });

  const onSelectStationId = useCallback(
    (stationId: string) => select({ kind: "station", stationId }),
    [select],
  );
  const onClearStationSelection = useCallback(() => clearKind("station"), [clearKind]);
  const onToggleStationsLayer = useCallback(
    () => toggleFeatureLayer("stations"),
    [toggleFeatureLayer],
  );
  const stations = useStations({
    mapRef,
    enabled: stationsEnabled,
    onToggleEnabled: onToggleStationsLayer,
    selection,
    onSelectStationId,
    onClearStationSelection,
  });

  const detailSelectionKey = regobs.selectedObservation
    ? `obs:${regobs.selectedObservation.properties.regId}`
    : stations.selectedStation
      ? `station:${stations.selectedStation.id}`
      : roadWeather.selectedWeatherStation
        ? `road:${roadWeather.selectedWeatherStation.id}`
        : snowEnabled && snow.selectedSnowCoords
          ? `snow:${snow.selectedSnowCoords.lat.toFixed(5)},${snow.selectedSnowCoords.lng.toFixed(5)}`
          : pointForecast.weatherForecast ||
              pointForecast.forecastLoading ||
              pointForecast.forecastError
            ? selection.kind === "point"
              ? `point:${selection.lat.toFixed(5)},${selection.lng.toFixed(5)}`
              : "point:pending"
            : null;

  const mobile = useMobileShellState({
    isDesktop,
    activeTheme,
    setTheme: handleSetTheme,
    selection,
    clearSelection: clear,
    detailSelectionKey,
  });

  const handleInitialState = useCallback(
    (initial: MapViewState) => {
      recordInitialUrl(initial);
      applyInitialState(initial);
      updateLiveAngles(initial.pitch, initial.bearing);
    },
    [recordInitialUrl, applyInitialState, updateLiveAngles],
  );

  const handleSelectWeatherPointFromMap = useCallback(
    (lat: number, lon: number) => fetchWeatherForPoint({ lat, lon }),
    [fetchWeatherForPoint],
  );
  const handleTileError = useCallback(() => {
    setTileWarning(
      "Noen kartfliser kunne ikke lastes akkurat nå. Prøv igjen eller sjekk nettforbindelsen.",
    );
  }, []);
  const handleChangeBasemap = useCallback(
    (basemap: BasemapId) => {
      setTileWarning(null);
      setBasemap(basemap);
    },
    [setBasemap],
  );
  const handleToggleLayer = useCallback(
    (layerId: OverlayLayerId) => {
      setTileWarning(null);
      toggleOverlayLayer(layerId);
    },
    [toggleOverlayLayer],
  );
  const handleResetView = useCallback(() => {
    stopOrbitSweep(false);
    const is3d = stateRef.current.terrain3d;
    mapRef.current?.flyTo({
      center: [SOGNDAL_CENTER.lng, SOGNDAL_CENTER.lat],
      zoom: SOGNDAL_CENTER.zoom,
      bearing: 0,
      ...(is3d ? {} : { pitch: 0 }),
      duration: 600,
    });
    resetCameraToSogndal();
  }, [stopOrbitSweep, stateRef, resetCameraToSogndal]);
  const handleZoomIn = useCallback(() => {
    stopOrbitSweep(false);
    mapRef.current?.zoomIn({ duration: 200 });
  }, [stopOrbitSweep]);
  const handleZoomOut = useCallback(() => {
    stopOrbitSweep(false);
    mapRef.current?.zoomOut({ duration: 200 });
  }, [stopOrbitSweep]);
  const handleDismissTileWarning = useCallback(() => setTileWarning(null), []);

  const cursorClassName = `h-full w-full ${
    viewState.terrain3d && terrain.dragMode === "orbit"
      ? terrain.isOrbitDragging
        ? "cursor-grabbing"
        : "cursor-grab"
      : snowEnabled
        ? "cursor-crosshair"
        : ""
  }`;

  const groups = buildPanelGroups({
    stations,
    snow,
    regobs,
    roadWeather,
    cameras,
    terrain,
    pointForecast,
    snowEnabled,
    onClearObservationSelection: () => {
      onClearObservationSelection();
      mobile.collapseSheetOnMobile();
    },
    onClearWeather: () => {
      clear();
      mobile.collapseSheetOnMobile();
    },
    onClearRoadStationSelection: () => {
      onClearRoadStationSelection();
      mobile.collapseSheetOnMobile();
    },
  });
  const detailPanelProps = {
    ...groups.detailPanelProps,
    onCloseSnowPoint: () => {
      snow.handleCloseSnowPanel();
      mobile.collapseSheetOnMobile();
    },
  };

  const themePanels = buildDesktopThemePanels({
    viewState,
    snowEnabled,
    regobsEnabled,
    stationsEnabled,
    camerasEnabled,
    weatherEnabled,
    selectedSpotId: pointForecast.selectedSpotId,
    onSelectSkiSpot: pointForecast.handleSelectSkiSpot,
    onToggleLayer: handleToggleLayer,
    onChangeOpacity: changeOverlayOpacity,
    groups,
  });

  const kartvalgLayers = {
    activeLayers: viewState.layers,
    onToggleOverlayLayer: handleToggleLayer,
    steepnessOpacity: viewState.steepnessOpacity,
    runoutOpacity: viewState.runoutOpacity,
    onChangeOverlayOpacity: changeOverlayOpacity,
    snowEnabled,
    onToggleSnow: snow.handleToggleSnow,
    snowTheme: snow.snowTheme,
    snowOpacity: snow.snowOpacity,
    onChangeSnowOpacity: snow.setSnowOpacity,
    regobsEnabled,
    onToggleRegobs: regobs.handleToggleRegobs,
    stationsEnabled,
    onToggleStations: stations.handleToggleStations,
    camerasEnabled,
    onToggleCameras: cameras.handleToggleCameras,
    roadWeatherEnabled: weatherEnabled,
    onToggleRoadWeather: roadWeather.handleToggleWeather,
  };
  const showTerrainAttribution = viewState.terrain3d || terrain.hillshadeEnabled;
  const terrainExaggerated =
    viewState.terrain3d && isTerrainExaggerated(terrain.terrainExaggeration);

  return (
    <DesktopShell
      isDesktop={isDesktop}
      activeTheme={activeTheme}
      onSelectTheme={handleSetTheme}
      authSlot={topLeftExtra}
      themePanels={themePanels}
      mainStyle={mobile.mobileMainStyle}
      hideScaleControl={mobile.hideScaleControl}
      mapControls={
        <DesktopMapControlsSlot
          kartvalgOpen={mobile.kartvalgOpen}
          onToggleKartvalg={mobile.handleToggleKartvalg}
          onCloseKartvalg={mobile.handleCloseKartvalg}
          basemap={viewState.basemap}
          onChangeBasemap={handleChangeBasemap}
          layersProps={kartvalgLayers}
          terrain3d={viewState.terrain3d}
          terrainControlsProps={groups.terrainControlsProps}
          onResetView={handleResetView}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          buildInfo={buildInfo}
        />
      }
      mapOverlays={
        <DesktopMapOverlays
          activeLayers={viewState.layers}
          snowEnabled={snowEnabled}
          snowTheme={snow.snowTheme}
          onToggleOverlayLayer={handleToggleLayer}
          onToggleSnow={snow.handleToggleSnow}
          terrainExaggerated={terrainExaggerated}
          tileWarning={tileWarning}
          onDismissTileWarning={handleDismissTileWarning}
          detailPanelProps={
            activeTheme === "avalanche"
              ? { ...detailPanelProps, selectedObservation: null }
              : detailPanelProps
          }
          showTerrainAttribution={showTerrainAttribution}
        />
      }
      mobileOverlays={
        <MobileShell
          activeTheme={activeTheme}
          onSelectTheme={mobile.handleSelectMobileTheme}
          snap={mobile.sheetSnap}
          onSnapChange={mobile.setSheetSnap}
          heights={mobile.sheetHeights}
          viewport={mobile.mobileViewport}
          landscapeCollapsed={mobile.landscapeCollapsed}
          onToggleLandscapeCollapsed={mobile.handleToggleLandscapeCollapsed}
          authSlot={topLeftExtra}
          themePanels={themePanels}
          kartvalgOpen={mobile.kartvalgOpen}
          onToggleKartvalg={mobile.handleToggleKartvalg}
          onCloseKartvalg={mobile.handleCloseKartvalg}
          basemap={viewState.basemap}
          onChangeBasemap={handleChangeBasemap}
          layersProps={kartvalgLayers}
          activeLayers={viewState.layers}
          snowEnabled={snowEnabled}
          snowTheme={snow.snowTheme}
          terrain3d={viewState.terrain3d}
          terrainControlsProps={groups.terrainControlsProps}
          terrainPanelSlot={
            <Terrain3DControls
              terrain3d={viewState.terrain3d}
              hideToggle
              embedded
              {...groups.terrainControlsProps}
            />
          }
          onResetView={handleResetView}
          tileWarning={tileWarning}
          onDismissTileWarning={handleDismissTileWarning}
          hasDetailSelection={detailSelectionKey !== null}
          detailPanelProps={detailPanelProps}
          showTerrainAttribution={showTerrainAttribution}
          buildInfo={buildInfo}
        />
      }
      modalSlot={
        <CameraModal
          camera={cameras.selectedCamera}
          siblingCameras={cameras.siblingCameras}
          nearbyWeather={cameras.nearbyWeather}
          refreshing={cameras.camerasLoading}
          onSelectCamera={cameras.handleSelectCamera}
          onShowInMap={(feature) => {
            cameras.handleShowCameraInMap(feature);
            mobile.collapseSheetOnMobile();
          }}
          onRefresh={cameras.handleRefreshCameras}
          onClose={onClearCameraSelection}
        />
      }
    >
      <MapCanvas
        containerRef={containerRef}
        mapRef={mapRef}
        styleLoadedRef={styleLoadedRef}
        stateRef={stateRef}
        basemap={viewState.basemap}
        layers={viewState.layers}
        steepnessOpacity={viewState.steepnessOpacity}
        runoutOpacity={viewState.runoutOpacity}
        cursorClassName={cursorClassName}
        mapPadding={mobile.mapPadding}
        terrainRefs={terrain.terrainMapRefs}
        snowRefs={snow.snowMapRefs}
        regobsRefs={regobs.regobsMapRefs}
        camerasRefs={cameras.camerasMapRefs}
        roadWeatherRefs={roadWeather.roadWeatherMapRefs}
        onInitialState={handleInitialState}
        onCommitCamera={commitCameraToStateAndUrl}
        onMoveAngles={updateLiveAngles}
        onTileError={handleTileError}
        onSelectSnowPoint={snow.handleSelectSnowPoint}
        onSelectWeatherPoint={handleSelectWeatherPointFromMap}
        onSelectObservation={regobs.handleSelectObservation}
        onSelectCamera={cameras.handleSelectCamera}
        onSelectWeatherStation={roadWeather.handleSelectWeatherStation}
      />
    </DesktopShell>
  );
}
