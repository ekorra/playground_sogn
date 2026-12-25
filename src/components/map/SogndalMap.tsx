"use client";

import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import type maplibregl from "maplibre-gl";
import type { BasemapId, OverlayLayerId } from "@/config/map-layers";
import { SOGNDAL_CENTER } from "@/config/sogndal";
import { useBuildInfo } from "@/hooks/useBuildInfo";
import { useCameras } from "@/hooks/useCameras";
import { useMapSelection } from "@/hooks/useMapSelection";
import { useMapViewState } from "@/hooks/useMapViewState";
import { usePointForecast } from "@/hooks/usePointForecast";
import { useRegobs } from "@/hooks/useRegobs";
import { useRoadWeather } from "@/hooks/useRoadWeather";
import { useSnowLayer } from "@/hooks/useSnowLayer";
import { useStations } from "@/hooks/useStations";
import { useTerrain3D } from "@/hooks/useTerrain3D";
import { clampPitch, normalizeBearing } from "@/lib/map/terrain-3d";
import type { MapViewState } from "@/lib/map-url";
import { AvalancheForecastCard } from "@/components/avalanche/AvalancheForecastCard";
import { RegobsLayerControls } from "@/components/avalanche/RegobsLayerControls";
import { RegobsObservationList } from "@/components/avalanche/RegobsObservationList";
import { LayerControlPanel } from "@/components/map/LayerControlPanel";
import { MapAttribution } from "@/components/map/MapAttribution";
import { MapCanvas } from "@/components/map/MapCanvas";
import { MapDetailPanel } from "@/components/map/MapDetailPanel";
import { MapHeader } from "@/components/map/MapHeader";
import { MapLegend } from "@/components/map/MapLegend";
import { Terrain3DControls } from "@/components/map/Terrain3DControls";
import { SnowLayerControls } from "@/components/snow/SnowLayerControls";
import { SkiSpotBar } from "@/components/weather/SkiSpotBar";
import { CameraModal } from "@/components/vegvesen/CameraModal";
import { VegvesenLayerControls } from "@/components/vegvesen/VegvesenLayerControls";

interface SogndalMapProps {
  readonly topLeftExtra?: ReactNode;
}

/**
 * Sammensetning av kartinstans, tema-/datahooks og dagens paneler uten synlige
 * endringer i UI eller lazy-loading-atferd.
 */
export function SogndalMap({ topLeftExtra }: SogndalMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const styleLoadedRef = useRef(false);
  const commitCameraRef = useRef<(map: maplibregl.Map) => void>(() => {});

  const [panelOpen, setPanelOpen] = useState(false);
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
    toggleOverlayLayer,
    changeOverlayOpacity,
    resetCameraToSogndal,
  } = useMapViewState();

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
      commitCamera({ lat: center.lat, lng: center.lng, zoom: map.getZoom(), pitch, bearing });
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

  const onSelectSnowPoint = useCallback(
    (lat: number, lng: number) =>
      select({ kind: "point", lat, lng, altitudeM: null, label: null, spotId: null }, "snow"),
    [select],
  );
  const onClearSnowSelection = useCallback(() => clearKind("point", "snow"), [clearKind]);
  const onToggleSnowLayer = useCallback(() => toggleFeatureLayer("snow"), [toggleFeatureLayer]);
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
  const onClearObservationSelection = useCallback(() => clearKind("observation"), [clearKind]);
  const onToggleRegobsLayer = useCallback(() => toggleFeatureLayer("regobs"), [toggleFeatureLayer]);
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
  const onClearRoadStationSelection = useCallback(() => clearKind("roadStation"), [clearKind]);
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
  const onToggleCamerasLayer = useCallback(() => toggleFeatureLayer("cameras"), [toggleFeatureLayer]);
  const cameras = useCameras({
    mapRef,
    styleLoadedRef,
    enabled: camerasEnabled,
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

  const handleInitialState = useCallback(
    (initial: MapViewState) => {
      applyInitialState(initial);
      updateLiveAngles(initial.pitch, initial.bearing);
      if (window.matchMedia("(min-width: 768px)").matches) setPanelOpen(true);
    },
    [applyInitialState, updateLiveAngles],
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

  const cursorClassName = `h-full w-full ${
    viewState.terrain3d && terrain.dragMode === "orbit"
      ? terrain.isOrbitDragging
        ? "cursor-grabbing"
        : "cursor-grab"
      : snowEnabled
        ? "cursor-crosshair"
        : ""
  }`;

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-slate-950">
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

      {/* Øvre overlay: venstre stabel (tittel, hurtigvalg skisteder, Varsom-varsel, AuthStatus) og høyre stabel (kartlag, snøkart, Regobs) */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 flex items-start justify-between gap-3 p-3 sm:p-4">
        <div className="pointer-events-none flex max-h-[calc(100dvh-2rem)] w-[min(21rem,calc(100vw-1.5rem))] flex-col gap-2 overflow-y-auto">
          <MapHeader buildInfo={buildInfo} lat={viewState.lat} lng={viewState.lng} zoom={viewState.zoom} />
          <div className="pointer-events-auto">
            <SkiSpotBar selectedSpotId={pointForecast.selectedSpotId} onSelectSpot={pointForecast.handleSelectSkiSpot} />
          </div>
          <div className="pointer-events-auto">
            <AvalancheForecastCard compact />
          </div>
          {topLeftExtra && (
            <div className="pointer-events-auto shadow-lg backdrop-blur">{topLeftExtra}</div>
          )}
        </div>

        <div className="pointer-events-none flex max-h-[calc(100dvh-2rem)] flex-col items-end gap-2 overflow-y-auto">
          <LayerControlPanel
            isOpen={panelOpen}
            onToggleOpen={() => setPanelOpen((prev) => !prev)}
            basemap={viewState.basemap}
            onChangeBasemap={handleChangeBasemap}
            activeLayers={viewState.layers}
            onToggleLayer={handleToggleLayer}
            steepnessOpacity={viewState.steepnessOpacity}
            runoutOpacity={viewState.runoutOpacity}
            onChangeOpacity={changeOverlayOpacity}
            stationsEnabled={stationsEnabled}
            onToggleStations={stations.handleToggleStations}
            stationsCount={stations.stationsData?.stations.length ?? 0}
            stationsLoading={stations.stationsLoading}
            stationsConfigured={stations.stationsData ? stations.stationsData.configured : null}
            stationsStale={stations.stationsData?.stale ?? false}
            stationsError={stations.stationsError}
            onResetView={handleResetView}
          />
          <div className="pointer-events-auto">
            <SnowLayerControls
              enabled={snowEnabled}
              onToggleEnabled={snow.handleToggleSnow}
              mode={snow.snowMode}
              onChangeMode={snow.handleChangeSnowMode}
              theme={snow.snowTheme}
              onChangeTheme={snow.handleChangeSnowTheme}
              todayOslo={snow.todayOslo}
              sliderDates={snow.snowSliderDates}
              selectedDate={snow.snowSelectedDate}
              onSelectDate={snow.handleSelectSnowDate}
              playing={snow.snowPlaying}
              onTogglePlaying={snow.handleToggleSnowPlaying}
              periodFrom={snow.snowPeriodFrom}
              periodTo={snow.snowPeriodTo}
              periodError={snow.snowPeriodValidation.ok ? null : snow.snowPeriodValidation.error}
              activePreset={snow.snowActivePreset}
              onChangePeriodFrom={snow.handleChangeSnowPeriodFrom}
              onChangePeriodTo={snow.handleChangeSnowPeriodTo}
              onApplyPreset={snow.handleApplySnowPreset}
              opacity={snow.snowOpacity}
              onChangeOpacity={snow.setSnowOpacity}
            />
          </div>
          <div className="pointer-events-auto">
            <RegobsLayerControls
              enabled={regobsEnabled}
              onToggleEnabled={regobs.handleToggleRegobs}
              days={regobs.regobsDays}
              onChangeDays={regobs.handleChangeRegobsDays}
              category={regobs.regobsCategory}
              onChangeCategory={regobs.setRegobsCategory}
              filteredCount={regobs.filteredRegobsCount}
              totalCount={regobs.totalRegobsCount}
              loading={regobs.regobsLoading}
              stale={regobs.regobsData?.meta.stale ?? false}
              error={regobs.regobsError}
            />
          </div>
          {regobsEnabled && regobs.filteredRegobsCount > 0 && (
            <RegobsObservationList
              open={regobs.obsListOpen}
              onToggleOpen={() => regobs.setObsListOpen((prev) => !prev)}
              filteredCount={regobs.filteredRegobsCount}
              data={regobs.filteredRegobsData}
              selectedObservation={regobs.selectedObservation}
              onSelectObservation={regobs.handleSelectObservation}
            />
          )}
          <div className="pointer-events-auto">
            <VegvesenLayerControls
              camerasEnabled={camerasEnabled}
              onToggleCameras={cameras.handleToggleCameras}
              cameraSourceFilter={cameras.cameraSourceFilter}
              onChangeCameraSourceFilter={cameras.setCameraSourceFilter}
              availableOnly={cameras.camerasAvailableOnly}
              onChangeAvailableOnly={cameras.setCamerasAvailableOnly}
              cameras={cameras.visibleCameras}
              totalCameraCount={cameras.totalCameraCount}
              staleCameraCount={cameras.staleCameraCount}
              unavailableCameraCount={cameras.unavailableCameraCount}
              camerasLoading={cameras.camerasLoading}
              camerasCacheStale={cameras.cameraSourceFilter !== "local" && (cameras.camerasData?.meta.stale ?? false)}
              camerasError={cameras.cameraSourceFilter === "local" ? null : cameras.camerasError}
              localCamerasError={cameras.cameraSourceFilter === "vegvesen" ? null : cameras.localCamerasError}
              selectedCameraId={cameras.selectedCamera?.id ?? null}
              onSelectCamera={cameras.handleSelectCamera}
              weatherEnabled={weatherEnabled}
              onToggleWeather={roadWeather.handleToggleWeather}
              weatherStations={roadWeather.weatherStations}
              weatherLoading={roadWeather.weatherLoading}
              weatherCacheStale={roadWeather.weatherData?.meta.stale ?? false}
              weatherError={roadWeather.weatherError}
              selectedWeatherStationId={roadWeather.selectedWeatherStation?.id ?? null}
              onSelectWeatherStation={roadWeather.handleSelectWeatherStation}
            />
          </div>
        </div>
      </div>

      {/* Diskret advarsel ved flisfeil */}
      {tileWarning && (
        <div role="status" aria-live="polite" className="pointer-events-auto fixed left-1/2 top-20 z-20 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-lg border border-amber-500/40 bg-slate-900/95 px-3.5 py-2 text-xs text-amber-200 shadow-lg backdrop-blur">
          <span>{tileWarning}</span>
          <button type="button" onClick={() => setTileWarning(null)} aria-label="Lukk advarsel" className="rounded px-1.5 py-0.5 text-amber-300 hover:bg-amber-500/20">
            Lukk
          </button>
        </div>
      )}

      {/* Nedre venstre: 3D-terreng/navigasjon og tegnforklaring for aktive skred- og snølag */}
      <div className="pointer-events-none fixed bottom-3 left-3 z-20 flex flex-col items-start gap-2 sm:bottom-4 sm:left-4">
        <Terrain3DControls
          terrain3d={viewState.terrain3d}
          onToggleTerrain3D={terrain.handleToggleTerrain3D}
          hillshadeEnabled={terrain.hillshadeEnabled}
          onToggleHillshade={terrain.handleToggleHillshade}
          dragMode={terrain.dragMode}
          onChangeDragMode={terrain.handleChangeDragMode}
          pitch={terrain.livePitch}
          onChangePitch={terrain.handleChangePitch}
          onSelectPitchPreset={terrain.handleSelectPitchPreset}
          bearing={terrain.liveBearing}
          onRotateBy={terrain.handleRotateBy}
          onResetNorth={terrain.handleResetNorth}
          exaggeration={terrain.terrainExaggeration}
          onChangeExaggeration={terrain.setTerrainExaggeration}
          orbitPlaying={terrain.orbitPlaying}
          onToggleOrbitPlaying={terrain.handleToggleOrbitPlaying}
          helpOpen={terrain.helpOpen}
          onToggleHelp={terrain.handleToggleHelp}
          onCloseHelp={terrain.handleCloseHelp}
        />
        <MapLegend activeLayers={viewState.layers} snowEnabled={snowEnabled} snowTheme={snow.snowTheme} />
      </div>

      <MapDetailPanel
        selectedObservation={regobs.selectedObservation}
        onCloseObservation={onClearObservationSelection}
        selectedStation={stations.selectedStation}
        weatherForecast={pointForecast.weatherForecast}
        forecastLoading={pointForecast.forecastLoading}
        forecastError={pointForecast.forecastError}
        onRequestStationForecast={pointForecast.handleRequestStationForecast}
        onCloseWeather={clear}
        selectedWeatherStation={roadWeather.selectedWeatherStation}
        roadWeatherLoading={roadWeather.weatherLoading}
        onRefreshRoadWeather={roadWeather.handleRefreshWeather}
        onCloseRoadWeather={onClearRoadStationSelection}
        snowEnabled={snowEnabled}
        selectedSnowCoords={snow.selectedSnowCoords}
        snowMode={snow.snowMode}
        snowSelectedDate={snow.snowSelectedDate}
        snowPointData={snow.snowPointData}
        snowPointLoading={snow.snowPointLoading}
        snowPointError={snow.snowPointError}
        snowPointRetryable={snow.snowPointRetryable}
        onSelectSnowDate={snow.handleSelectSnowDate}
        onRetrySnowPoint={snow.handleRetrySnowPoint}
        onCloseSnowPoint={snow.handleCloseSnowPanel}
      />

      <CameraModal
        camera={cameras.selectedCamera}
        siblingCameras={cameras.siblingCameras}
        nearbyWeather={cameras.nearbyWeather}
        refreshing={cameras.camerasLoading}
        onSelectCamera={cameras.handleSelectCamera}
        onRefresh={cameras.handleRefreshCameras}
        onClose={onClearCameraSelection}
      />

      <MapAttribution showTerrainAttribution={viewState.terrain3d || terrain.hillshadeEnabled} />
    </div>
  );
}
