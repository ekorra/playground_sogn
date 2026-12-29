"use client";

import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type maplibregl from "maplibre-gl";
import type { BasemapId, OverlayLayerId } from "@/config/map-layers";
import { SOGNDAL_CENTER } from "@/config/sogndal";
import { resolveMapTheme } from "@/config/themes";
import { useAvalancheForecast } from "@/hooks/useAvalancheForecast";
import { useBuildInfo } from "@/hooks/useBuildInfo";
import { useCameras } from "@/hooks/useCameras";
import { useDayStripSnow } from "@/hooks/useDayStripSnow";
import { useMapSelection } from "@/hooks/useMapSelection";
import { useMapViewState } from "@/hooks/useMapViewState";
import { useFeature } from "@/hooks/useFeature";
import { useIsDesktop } from "@/hooks/useMediaQuery";
import { useMobileShellState } from "@/hooks/useMobileShellState";
import { useMyLocation } from "@/hooks/useMyLocation";
import { usePointDetails } from "@/hooks/usePointDetails";
import { useRegobs } from "@/hooks/useRegobs";
import { useRoadWeather } from "@/hooks/useRoadWeather";
import { useRoutePlanner } from "@/hooks/useRoutePlanner";
import { useSelectedDay } from "@/hooks/useSelectedDay";
import { useSnowAutoEnable } from "@/hooks/useSnowAutoEnable";
import { useSnowLayer } from "@/hooks/useSnowLayer";
import { useSoftwareRendering } from "@/hooks/useSoftwareRendering";
import { useStations } from "@/hooks/useStations";
import { useTerrain3D } from "@/hooks/useTerrain3D";
import { buildDayStrip } from "@/lib/day-strip";
import { getPlaceSpotId, type PlaceResult } from "@/lib/places/search";
import {
  clampPitch,
  isTerrainExaggerated,
  normalizeBearing,
} from "@/lib/map/terrain-3d";
import { hasUsedTerrainFallback } from "@/lib/map/terrain-protocol";
import { resolveHillshade, type MapViewState } from "@/lib/map-url";
import {
  hasExplicitUrlPosition,
  saveLastMapPosition,
} from "@/lib/preferences/last-position";
import { useStartupGps } from "@/hooks/useStartupGps";
import {
  extractMapPreferences,
  saveMapPreferences,
  type MergedMapPreferences,
  serializePreferencesSnapshot,
} from "@/lib/preferences/map-preferences";
import {
  BOTTOM_NAV_HEIGHT_PX,
  resolveDesktopThemeNavAction,
  type SheetSnap,
} from "@/lib/ui/sheet";
import { MapCanvas } from "@/components/map/MapCanvas";
import { Terrain3DControls } from "@/components/map/Terrain3DControls";
import { RoutesPanel } from "@/components/routes/RoutesPanel";
import { PlaceSearch } from "@/components/search/PlaceSearch";
import { DayStrip, HistoricDayBanner } from "@/components/shell/DayStrip";
import {
  DesktopMapControlsSlot,
  DesktopMapOverlays,
  buildDesktopThemePanels,
  buildPanelGroups,
} from "@/components/shell/DesktopMapOverlays";
import { DesktopShell } from "@/components/shell/DesktopShell";
import type {
  MyLocationControlProps,
  RoutesControlProps,
} from "@/components/shell/MapControls";
import { AboutDialog } from "@/components/shell/AboutDialog";
import { MobileShell } from "@/components/shell/MobileShell";
import { CameraModal } from "@/components/vegvesen/CameraModal";

interface SogndalMapProps {
  readonly topLeftExtra?: ReactNode;
}

/**
 * Sammensetning av én fast MapLibre-instans, felles dagvelger (`DayStrip`),
 * samlet punktkort (`usePointDetails` + `PointCard`), tema-/datahooks,
 * webskall (>= 1024 px) og mobilskall (< 1024 px).
 */
export function SogndalMap({ topLeftExtra }: SogndalMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const styleLoadedRef = useRef(false);
  const commitCameraRef = useRef<(map: maplibregl.Map) => void>(() => {});
  const suppressCameraUrlSyncRef = useRef(false);

  const isDesktop = useIsDesktop();
  const [desktopPanelOpen, setDesktopPanelOpen] = useState(true);
  const [aboutOpen, setAboutOpen] = useState(false);
  const aboutTriggerRef = useRef<HTMLElement | null>(null);
  const [tileWarning, setTileWarning] = useState<string | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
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
    setSelectedDayParam,
    toggleOverlayLayer,
    changeOverlayOpacity,
    toggleHillshade,
    resetCameraToSogndal,
  } = useMapViewState();

  const urlHadPositionRef = useRef(false);
  const userInteractedRef = useRef(false);
  const handleUserInteract = useCallback(() => {
    userInteractedRef.current = true;
  }, []);
  const [prefsHydrated, setPrefsHydrated] = useState(false);
  const savedPrefsSnapshotRef = useRef<string | null>(null);

  const dayState = useSelectedDay({ onCommitDayToUrl: setSelectedDayParam });
  const {
    todayOslo,
    selectedDay,
    selectedDayRef,
    isToday,
    isHistoric,
    setSelectedDay,
    commitSelectedDayToUrl,
    goToToday,
    applyInitialDay,
  } = dayState;

  const forecast = useAvalancheForecast(selectedDay);

  const activeTheme = resolveMapTheme(viewState);
  const stationsEnabled = viewState.featureLayers.includes("stations");
  const snowEnabled = viewState.featureLayers.includes("snow");
  const regobsEnabled = viewState.featureLayers.includes("regobs");
  const camerasEnabled = viewState.featureLayers.includes("cameras");
  const weatherEnabled = viewState.featureLayers.includes("roadweather");

  const { selection, select, clear, clearKind } = useMapSelection();

  const highResTerrain = useFeature("terreng");
  // Skygge i 3D tegnes på nytt hele tiden og er for tungt uten grafikkort.
  const softwareRendering = useSoftwareRendering();
  const hillshadeDefaultOn =
    highResTerrain && !(viewState.terrain3d && softwareRendering);
  const handleToggleHillshade = useCallback(
    () => toggleHillshade(hillshadeDefaultOn),
    [toggleHillshade, hillshadeDefaultOn],
  );
  const terrain = useTerrain3D({
    mapRef,
    styleLoadedRef,
    stateRef,
    terrain3d: viewState.terrain3d,
    hillshadeEnabled: resolveHillshade(viewState, hillshadeDefaultOn),
    highResTerrain,
    onToggleHillshade: handleToggleHillshade,
    basemap: viewState.basemap,
    updateState,
    commitCameraRef,
  });
  const { updateLiveAngles, stopOrbitSweep, handleChangeDragMode } = terrain;

  const handleUrlSyncPauseChange = useCallback((paused: boolean) => {
    suppressCameraUrlSyncRef.current = paused;
  }, []);

  const commitCameraToStateAndUrl = useCallback(
    (map: maplibregl.Map) => {
      const center = map.getCenter();
      const pitch = clampPitch(map.getPitch());
      const bearing = normalizeBearing(map.getBearing());
      updateLiveAngles(pitch, bearing);
      if (suppressCameraUrlSyncRef.current) {
        return;
      }
      // Lagre sist viste posisjon (ikke under GPS-følging, og ikke ved åpning av delt URL
      // før brukeren selv har flyttet kartet).
      if (!urlHadPositionRef.current || userInteractedRef.current) {
        saveLastMapPosition({
          lat: center.lat,
          lng: center.lng,
          zoom: map.getZoom(),
        });
      }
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

  const {
    recordInitialUrl,
    handleSetTheme,
    markSnowToggledOff,
  } = useSnowAutoEnable({ snowEnabled, stateRef, updateState, setTheme });

  const handleSelectDesktopTheme = useCallback(
    (targetTheme: Parameters<typeof handleSetTheme>[0]) => {
      const next = resolveDesktopThemeNavAction(
        activeTheme,
        targetTheme,
        desktopPanelOpen,
      );
      setDesktopPanelOpen(next.isPanelOpen);
      if (next.isPanelOpen) {
        handleSetTheme(next.theme);
      }
    },
    [activeTheme, desktopPanelOpen, handleSetTheme],
  );

  const handleCloseDesktopPanel = useCallback(() => {
    setDesktopPanelOpen(false);
  }, []);

  const handleOpenAbout = useCallback(() => {
    aboutTriggerRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setAboutOpen(true);
  }, []);

  const handleCloseAbout = useCallback(() => {
    setAboutOpen(false);
    aboutTriggerRef.current?.focus();
    aboutTriggerRef.current = null;
  }, []);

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
    todayOslo,
    selectedDay,
    selectedDayRef,
    onSelectDay: setSelectedDay,
    onCommitDayToUrl: commitSelectedDayToUrl,
  });
  const { stopPlayback } = snow;

  const handleSelectDayFromUi = useCallback(
    (day: string) => {
      stopPlayback();
      setSelectedDay(day);
    },
    [stopPlayback, setSelectedDay],
  );
  const handleGoToToday = useCallback(() => {
    stopPlayback();
    goToToday();
  }, [stopPlayback, goToToday]);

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
        : selection.kind === "point"
          ? `point:${selection.lat.toFixed(5)},${selection.lng.toFixed(5)}`
          : null;

  const mobile = useMobileShellState({
    isDesktop,
    activeTheme,
    setTheme: handleSetTheme,
    selection,
    clearSelection: clear,
    detailSelectionKey,
  });

  const { showSheet, handleSelectMobileTheme, handleSheetSnapChange } = mobile;
  const handleOpenRouteList = useCallback(() => {
    clear();
    showSheet("half");
  }, [clear, showSheet]);
  const handleOpenRouteDrawing = useCallback(() => {
    clear();
    stopOrbitSweep(false);
    handleChangeDragMode("pan");
    showSheet("low");
  }, [clear, stopOrbitSweep, handleChangeDragMode, showSheet]);
  const handleShowForecast = useCallback(() => {
    handleSetTheme("avalanche");
    if (isDesktop) {
      setDesktopPanelOpen(true);
    } else {
      showSheet("half");
    }
  }, [handleSetTheme, isDesktop, showSheet]);
  const handleSharedRouteOpened = useCallback(() => {
    // Ruta bestemmer utsnittet, på samme måte som en posisjon i URL-en.
    urlHadPositionRef.current = true;
  }, []);
  const routePlanner = useRoutePlanner({
    mapRef,
    mapLoaded,
    isDesktop,
    onOpenList: handleOpenRouteList,
    onOpenDrawing: handleOpenRouteDrawing,
    onSharedRouteOpened: handleSharedRouteOpened,
    onShowForecast: handleShowForecast,
  });
  const routesControl: RoutesControlProps | null = routePlanner.enabled
    ? {
        open: routePlanner.open,
        onToggle: routePlanner.handleToggle,
        panel: <RoutesPanel {...routePlanner.panelProps} />,
      }
    : null;
  const { drawing: routeDrawing, handleClose: handleCloseRoutes } = routePlanner;
  const handleSelectThemeFromNav = useCallback(
    (targetTheme: Parameters<typeof handleSetTheme>[0]) => {
      // Under tegning byttes bare kartlagene, så verktøylinjen forblir framme.
      if (routeDrawing) {
        handleSetTheme(targetTheme);
        return;
      }
      handleCloseRoutes();
      handleSelectMobileTheme(targetTheme);
    },
    [routeDrawing, handleSetTheme, handleCloseRoutes, handleSelectMobileTheme],
  );

  const handleMobileSnapChange = useCallback(
    (snap: SheetSnap) => {
      handleSheetSnapChange(snap);
      if (snap === "collapsed") handleCloseRoutes();
    },
    [handleSheetSnapChange, handleCloseRoutes],
  );

  const preferredSnowPeriod = useMemo(
    () =>
      snowEnabled && snow.snowActivePreset !== "10d" && snow.snowPeriodValidation.ok
        ? { from: snow.snowPeriodValidation.from, to: snow.snowPeriodValidation.to }
        : null,
    [snowEnabled, snow.snowActivePreset, snow.snowPeriodValidation],
  );

  const mobileSheetHalfHeightPx =
    mobile.sheetHeights.half + BOTTOM_NAV_HEIGHT_PX + mobile.mobileViewport.safeBottom;

  const pointDetails = usePointDetails({
    mapRef,
    selection,
    onSelectPoint: select,
    onStopOrbitSweep: stopOrbitSweep,
    todayOslo,
    selectedDay,
    preferredSnowPeriod,
    isDesktop,
    mobileSheetHalfHeightPx,
    mobilePointMapPadding: mobile.pointMapPadding,
  });

  const layerStackKey = `${viewState.basemap}:${viewState.layers.join(",")}:${snowEnabled ? "1" : "0"}`;
  const myLocation = useMyLocation({
    mapRef,
    mapLoaded,
    layerStackKey,
    onSelectPoint: pointDetails.selectPoint,
    onStopOrbitSweep: stopOrbitSweep,
    onUrlSyncPauseChange: handleUrlSyncPauseChange,
  });
  const { stopFollowing } = myLocation;

  useStartupGps({
    mapRef,
    mapLoaded,
    urlHadPositionRef,
    userInteractedRef,
    onUrlSyncPauseChange: handleUrlSyncPauseChange,
  });

  const dayStripSnow = useDayStripSnow({
    mapLoaded,
    todayOslo,
    selection,
    snowPointData: pointDetails.snowData,
    snowPointLoading: pointDetails.snowLoading,
    snowPointError: pointDetails.snowError !== null,
    pointCoversDayStrip: pointDetails.coversDayStrip,
  });

  const dayStripItems = useMemo(
    () =>
      buildDayStrip({
        today: todayOslo,
        forecast: forecast.data,
        forecastLoading: forecast.loading,
        forecastError: Boolean(forecast.error),
        snowDaily: dayStripSnow.daily,
        snowLoading: dayStripSnow.loading,
        snowError: dayStripSnow.error,
      }),
    [
      todayOslo,
      forecast.data,
      forecast.loading,
      forecast.error,
      dayStripSnow.daily,
      dayStripSnow.loading,
      dayStripSnow.error,
    ],
  );

  const { applySnowPreferences } = snow;
  const { applyRegobsPreferences } = regobs;
  const { applyTerrainPreferences } = terrain;

  const handleInitialState = useCallback(
    (merged: MergedMapPreferences) => {
      // URL (vinner per felt) er allerede slått sammen med lagrede preferanser i MapCanvas.
      // Hydreringen skriver verken til URL eller localStorage.
      const initial: MapViewState = merged.viewState;
      urlHadPositionRef.current = hasExplicitUrlPosition(window.location.search);
      recordInitialUrl(
        initial,
        new URLSearchParams(window.location.search).has("tema"),
      );
      applyInitialState(initial);
      applyInitialDay(initial.selectedDay);
      updateLiveAngles(initial.pitch, initial.bearing);
      applySnowPreferences({
        snowTheme: merged.snowTheme,
        snowOpacity: merged.snowOpacity,
      });
      applyRegobsPreferences({
        days: merged.regobsDays,
        category: merged.regobsCategory,
      });
      applyTerrainPreferences({ exaggeration: merged.terrainExaggeration });
      savedPrefsSnapshotRef.current = serializePreferencesSnapshot(
        extractMapPreferences({
          viewState: initial,
          snowTheme: merged.snowTheme,
          snowOpacity: merged.snowOpacity,
          regobsDays: merged.regobsDays,
          regobsCategory: merged.regobsCategory,
          terrainExaggeration: merged.terrainExaggeration,
        }),
      );
      setPrefsHydrated(true);
    },
    [
      recordInitialUrl,
      applyInitialState,
      applyInitialDay,
      updateLiveAngles,
      applySnowPreferences,
      applyRegobsPreferences,
      applyTerrainPreferences,
    ],
  );

  // Lagre kun etter hydrering og kun når brukeren faktisk har endret et preferansefelt.
  const currentPrefs = extractMapPreferences({
    viewState,
    snowTheme: snow.snowTheme,
    snowOpacity: snow.snowOpacity,
    regobsDays: regobs.regobsDays,
    regobsCategory: regobs.regobsCategory,
    terrainExaggeration: terrain.terrainExaggeration,
  });
  const currentPrefsSnapshot = serializePreferencesSnapshot(currentPrefs);
  useEffect(() => {
    if (!prefsHydrated) return;
    if (savedPrefsSnapshotRef.current === currentPrefsSnapshot) return;
    savedPrefsSnapshotRef.current = currentPrefsSnapshot;
    saveMapPreferences(currentPrefs);
    // `currentPrefs` følger `currentPrefsSnapshot`; vi vil kun skrive ved faktisk endring.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefsHydrated, currentPrefsSnapshot]);

  const handleMapLoaded = useCallback(() => {
    setMapLoaded(true);
  }, []);

  const handleSelectPointFromMap = useCallback(
    (lat: number, lng: number) =>
      pointDetails.selectPoint({ lat, lon: lng, flyTo: false }),
    [pointDetails],
  );
  const handleSelectPlace = useCallback(
    (place: PlaceResult) => {
      stopFollowing();
      pointDetails.selectPoint({
        lat: place.lat,
        lon: place.lon,
        altitude: place.elevationM ?? null,
        label: place.name,
        spotId: getPlaceSpotId(place),
        flyTo: true,
        minZoom: 12,
      });
      // Samme sted kan velges på nytt etter at arket er sveipet bort.
      if (!isDesktop) showSheet("half");
    },
    [stopFollowing, pointDetails, isDesktop, showSheet],
  );
  const handleOpenAvalancheTheme = useCallback(
    () => handleSetTheme("avalanche"),
    [handleSetTheme],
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
    stopFollowing();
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
  }, [stopFollowing, stopOrbitSweep, stateRef, resetCameraToSogndal]);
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
      : ""
  }`;

  const groups = buildPanelGroups({
    stations,
    snow,
    regobs,
    roadWeather,
    cameras,
    terrain,
    pointDetails,
    avalancheForecast: forecast,
    selectedDay,
    todayOslo,
    onClearObservationSelection: () => {
      onClearObservationSelection();
      mobile.collapseSheetOnMobile();
    },
    onClearStation: () => {
      clear();
      mobile.collapseSheetOnMobile();
    },
    onClearPoint: () => {
      clear();
      mobile.collapseSheetOnMobile();
    },
    onClearRoadStationSelection: () => {
      onClearRoadStationSelection();
      mobile.collapseSheetOnMobile();
    },
    onOpenAvalancheTheme: handleOpenAvalancheTheme,
  });

  const themePanels = buildDesktopThemePanels({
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
    selectedSpotId: pointDetails.selectedSpotId,
    onSelectSkiSpot: pointDetails.handleSelectSkiSpot,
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
  const showHighResAttribution =
    highResTerrain && (viewState.terrain3d || terrain.hillshadeEnabled);
  // Mapzen brukes av høydeprofilen og som reserve for det nye terrenget.
  const showTerrainAttribution =
    viewState.terrain3d ||
    routePlanner.usesElevation ||
    (terrain.hillshadeEnabled && (!highResTerrain || hasUsedTerrainFallback()));
  const terrainExaggerated =
    viewState.terrain3d && isTerrainExaggerated(terrain.terrainExaggeration);

  const historicBanner = isHistoric ? (
    <HistoricDayBanner selectedDay={selectedDay} onGoToToday={handleGoToToday} />
  ) : null;

  const dayStripProps = {
    items: dayStripItems,
    selectedDay,
    onSelectDay: handleSelectDayFromUi,
    referencePlaceName: dayStripSnow.placeName,
    snowLoading: dayStripSnow.loading,
  };

  const myLocationControlProps: MyLocationControlProps = useMemo(
    () => ({
      supported: myLocation.supported,
      status: myLocation.status,
      followIntent: myLocation.followIntent,
      buttonMeta: myLocation.buttonMeta,
      statusNotice: myLocation.statusNotice,
      onToggle: myLocation.handleToggle,
      onDismissNotice: myLocation.handleDismissNotice,
    }),
    [
      myLocation.supported,
      myLocation.status,
      myLocation.followIntent,
      myLocation.buttonMeta,
      myLocation.statusNotice,
      myLocation.handleToggle,
      myLocation.handleDismissNotice,
    ],
  );

  return (
    <DesktopShell
      isDesktop={isDesktop}
      activeTheme={activeTheme}
      isPanelOpen={desktopPanelOpen}
      onClosePanel={handleCloseDesktopPanel}
      onSelectTheme={handleSelectDesktopTheme}
      aboutOpen={aboutOpen}
      onOpenAbout={handleOpenAbout}
      authSlot={topLeftExtra}
      panelHeaderExtra={
        <>
          <div className="mt-3">
            <PlaceSearch variant="desktop" onSelectPlace={handleSelectPlace} />
          </div>
          <DayStrip {...dayStripProps} variant="desktop" />
        </>
      }
      historicBannerSlot={historicBanner}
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
          myLocation={myLocationControlProps}
          routes={routesControl}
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
          myLocation={myLocationControlProps}
          tileWarning={tileWarning}
          onDismissTileWarning={handleDismissTileWarning}
          detailPanelProps={
            activeTheme === "avalanche"
              ? { ...groups.detailPanelProps, selectedObservation: null }
              : groups.detailPanelProps
          }
        />
      }
      mobileOverlays={
        <MobileShell
          activeTheme={activeTheme}
          onSelectTheme={handleSelectThemeFromNav}
          snap={mobile.sheetSnap}
          onSnapChange={handleMobileSnapChange}
          sheetDismissible={!routeDrawing}
          heights={mobile.sheetHeights}
          viewport={mobile.mobileViewport}
          landscapeCollapsed={mobile.landscapeCollapsed}
          onToggleLandscapeCollapsed={mobile.handleToggleLandscapeCollapsed}
          fullscreen={mobile.mobileFullscreen}
          onToggleFullscreen={mobile.handleToggleMobileFullscreen}
          onExitFullscreen={mobile.handleExitMobileFullscreen}
          authSlot={topLeftExtra}
          searchSlot={
            <>
              <h1 className="sr-only">Playground Sogn</h1>
              <PlaceSearch variant="mobile" onSelectPlace={handleSelectPlace} />
            </>
          }
          sheetHeaderExtra={<DayStrip {...dayStripProps} variant="mobile" />}
          historicBannerSlot={historicBanner}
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
          myLocation={myLocationControlProps}
          routes={routesControl}
          onResetView={handleResetView}
          tileWarning={tileWarning}
          onDismissTileWarning={handleDismissTileWarning}
          hasDetailSelection={detailSelectionKey !== null}
          detailPanelProps={groups.detailPanelProps}
          aboutOpen={aboutOpen}
          onOpenAbout={handleOpenAbout}
          buildInfo={buildInfo}
        />
      }
      modalSlot={
        <>
          <AboutDialog
            open={aboutOpen}
            onClose={handleCloseAbout}
            showTerrainAttribution={showTerrainAttribution}
            showHighResAttribution={showHighResAttribution}
            buildInfo={buildInfo}
          />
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
        </>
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
        onMapLoaded={handleMapLoaded}
        onCommitCamera={commitCameraToStateAndUrl}
        onMoveAngles={updateLiveAngles}
        onUserInteract={handleUserInteract}
        onTileError={handleTileError}
        onSelectPoint={handleSelectPointFromMap}
        routeDrawing={routePlanner.drawing}
        onRouteClick={routePlanner.handleRouteClick}
        onSelectObservation={regobs.handleSelectObservation}
        onSelectCamera={cameras.handleSelectCamera}
        onSelectWeatherStation={roadWeather.handleSelectWeatherStation}
      />
    </DesktopShell>
  );
}
