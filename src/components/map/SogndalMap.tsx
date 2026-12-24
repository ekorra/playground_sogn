"use client";

import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import maplibregl from "maplibre-gl";
import { REGOBS_CATEGORY_META, REGOBS_DEFAULT_DAYS } from "@/config/avalanche";
import {
  BASEMAP_LAYERS,
  BASEMAP_ORDER,
  OVERLAY_LAYERS,
  OVERLAY_ORDER,
  type BasemapId,
  type OverlayLayerId,
} from "@/config/map-layers";
import type { SkiSpot } from "@/config/ski-spots";
import { SOGNDAL_CENTER } from "@/config/sogndal";
import {
  DEFAULT_SNOW_OPACITY,
  SENORGE_PORTAL_URL,
} from "@/config/snow-layers";
import { VEGVESEN_TRAFIKK_URL } from "@/config/vegvesen";
import {
  REGOBS_CLUSTER_LAYER_ID,
  REGOBS_POINT_LAYER_ID,
  REGOBS_SOURCE_ID,
  bindRegobsMapInteractions,
  getFirstRegobsLayerId,
  syncRegobsMapLayer,
} from "@/lib/avalanche/regobs-map-layer";
import {
  addDays,
  getSkiSeasonStart,
  getSliderDatesForMode,
  getTodayEuropeOslo,
  validateSnowPeriod,
} from "@/lib/snow/dates";
import {
  SNOW_POINT_HALO_LAYER_ID,
  SNOW_RASTER_LAYER_ID,
  syncSnowPointMarker,
  syncSnowRasterLayer,
} from "@/lib/snow/snow-map-layer";
import {
  VEGVESEN_CAMERAS_CLUSTER_LAYER_ID,
  VEGVESEN_CAMERAS_ICON_LAYER_ID,
  VEGVESEN_CAMERAS_POINT_LAYER_ID,
  VEGVESEN_CAMERAS_SOURCE_ID,
  VEGVESEN_WEATHER_CLUSTER_LAYER_ID,
  VEGVESEN_WEATHER_POINT_LAYER_ID,
  VEGVESEN_WEATHER_SOURCE_ID,
  bindVegvesenCamerasInteractions,
  bindVegvesenWeatherInteractions,
  getFirstVegvesenLayerId,
  syncVegvesenCamerasLayer,
  syncVegvesenWeatherLayer,
} from "@/lib/vegvesen/vegvesen-map-layer";
import {
  DEFAULT_MAP_VIEW_STATE,
  FEATURE_LAYER_ORDER,
  parseMapStateFromSearchParams,
  serializeMapStateToSearchParams,
  type MapViewState,
} from "@/lib/map-url";
import { localCameraToFeature } from "@/lib/cameras/local-cameras";
import { AvalancheForecastCard } from "@/components/avalanche/AvalancheForecastCard";
import { RegobsDetailPanel } from "@/components/avalanche/RegobsDetailPanel";
import { RegobsLayerControls } from "@/components/avalanche/RegobsLayerControls";
import { LayerControlPanel } from "@/components/map/LayerControlPanel";
import { MapLegend } from "@/components/map/MapLegend";
import { SnowLayerControls } from "@/components/snow/SnowLayerControls";
import { SnowPointDetailPanel } from "@/components/snow/SnowPointDetailPanel";
import { SkiSpotBar } from "@/components/weather/SkiSpotBar";
import { WeatherDetailPanel } from "@/components/weather/WeatherDetailPanel";
import { CameraModal } from "@/components/vegvesen/CameraModal";
import { VegvesenLayerControls } from "@/components/vegvesen/VegvesenLayerControls";
import { VegvesenWeatherDetailPanel } from "@/components/vegvesen/VegvesenWeatherDetailPanel";
import type {
  RegobsCategoryFilter,
  RegobsObservationFeature,
  RegobsObservationsResponse,
} from "@/types/avalanche";
import type {
  CameraFeature,
  CameraSourceFilter,
  LocalCamerasResponse,
} from "@/types/cameras";
import type {
  SnowLayerTheme,
  SnowMapMode,
  SnowPointResponse,
  SnowPresetId,
} from "@/types/snow";
import type {
  PointWeatherForecast,
  StationsApiResponse,
  WeatherStationObservation,
} from "@/types/weather";
import type {
  VegvesenCamerasResponse,
  VegvesenWeatherFeature,
  VegvesenWeatherResponse,
  VegvesenWeatherStation,
} from "@/types/vegvesen";

const basemapLayerId = (id: BasemapId) => `basemap-${id}-layer`;
const basemapSourceId = (id: BasemapId) => `basemap-${id}-source`;
const overlayLayerId = (id: OverlayLayerId) => `overlay-${id}-layer`;
const overlaySourceId = (id: OverlayLayerId) => `overlay-${id}-source`;

const NEARBY_WEATHER_MAX_KM = 2.0;

const INTERACTIVE_MARKER_LAYER_IDS = [
  REGOBS_POINT_LAYER_ID,
  REGOBS_CLUSTER_LAYER_ID,
  VEGVESEN_CAMERAS_POINT_LAYER_ID,
  VEGVESEN_CAMERAS_ICON_LAYER_ID,
  VEGVESEN_CAMERAS_CLUSTER_LAYER_ID,
  VEGVESEN_WEATHER_POINT_LAYER_ID,
  VEGVESEN_WEATHER_CLUSTER_LAYER_ID,
] as const;

interface SogndalMapProps {
  readonly topLeftExtra?: ReactNode;
}

function getFirstPointOverlayLayerId(map: maplibregl.Map): string | undefined {
  return getFirstRegobsLayerId(map) ?? getFirstVegvesenLayerId(map);
}

function getFirstAboveSnowRasterLayerId(map: maplibregl.Map): string | undefined {
  return (
    OVERLAY_ORDER.map(overlayLayerId).find((id) => Boolean(map.getLayer(id))) ??
    (map.getLayer(SNOW_POINT_HALO_LAYER_ID) ? SNOW_POINT_HALO_LAYER_ID : undefined) ??
    getFirstPointOverlayLayerId(map)
  );
}

function getCameraSitePrefix(cameraId: string): string | null {
  const match = /^(\d+)_\d+$/.exec(cameraId);
  return match ? match[1] : null;
}

function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatShortObsTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("nb-NO", {
    timeZone: "Europe/Oslo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function syncUrlWithState(state: MapViewState) {
  if (typeof window === "undefined") return;
  const params = serializeMapStateToSearchParams(state);
  const query = params.toString();
  const nextUrl = query ? `${window.location.pathname}?${query}` : window.location.pathname;
  window.history.replaceState(null, "", nextUrl);
}

function ensureBasemapLayer(map: maplibregl.Map, basemap: BasemapId) {
  const sourceId = basemapSourceId(basemap);
  const layerId = basemapLayerId(basemap);

  if (!map.getSource(sourceId)) {
    const cfg = BASEMAP_LAYERS[basemap];
    map.addSource(sourceId, {
      type: "raster",
      tiles: [...cfg.tiles],
      tileSize: cfg.tileSize,
      minzoom: cfg.minzoom,
      maxzoom: cfg.maxzoom,
      attribution: cfg.attribution,
    });
  }

  if (!map.getLayer(layerId)) {
    const firstOverlay =
      (map.getLayer(SNOW_RASTER_LAYER_ID) ? SNOW_RASTER_LAYER_ID : undefined) ??
      getFirstAboveSnowRasterLayerId(map);
    map.addLayer(
      {
        id: layerId,
        type: "raster",
        source: sourceId,
        layout: { visibility: "visible" },
      },
      firstOverlay,
    );
  }

  for (const id of BASEMAP_ORDER) {
    const candidate = basemapLayerId(id);
    if (map.getLayer(candidate)) {
      map.setLayoutProperty(candidate, "visibility", id === basemap ? "visible" : "none");
    }
  }
}

function syncOverlayLayer(
  map: maplibregl.Map,
  id: OverlayLayerId,
  visible: boolean,
  opacityPercent: number,
) {
  const sourceId = overlaySourceId(id);
  const layerId = overlayLayerId(id);

  if (visible) {
    if (!map.getSource(sourceId)) {
      const cfg = OVERLAY_LAYERS[id];
      map.addSource(sourceId, {
        type: "raster",
        tiles: [...cfg.tiles],
        tileSize: cfg.tileSize,
        minzoom: cfg.minzoom,
        maxzoom: cfg.maxzoom,
        attribution: cfg.attribution,
      });
    }

    if (!map.getLayer(layerId)) {
      // Sørg for at utløpssoner ligger under bratthet, og at punktlag (Snøpunkt/Regobs/Vegvesen) alltid ligger øverst
      const firstPointLayer =
        (map.getLayer(SNOW_POINT_HALO_LAYER_ID) ? SNOW_POINT_HALO_LAYER_ID : undefined) ??
        getFirstPointOverlayLayerId(map);
      const beforeId =
        id === "runout"
          ? map.getLayer(overlayLayerId("steepness"))
            ? overlayLayerId("steepness")
            : firstPointLayer
          : firstPointLayer;
      map.addLayer(
        {
          id: layerId,
          type: "raster",
          source: sourceId,
          layout: { visibility: "visible" },
          paint: { "raster-opacity": opacityPercent / 100 },
        },
        beforeId,
      );
      return;
    }

    map.setLayoutProperty(layerId, "visibility", "visible");
    map.setPaintProperty(layerId, "raster-opacity", opacityPercent / 100);
    return;
  }

  if (map.getLayer(layerId)) {
    map.setLayoutProperty(layerId, "visibility", "none");
  }
}

export function SogndalMap({ topLeftExtra }: SogndalMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const styleLoadedRef = useRef(false);
  const filteredFeaturesRef = useRef<readonly RegobsObservationFeature[]>([]);
  const regobsEnabledRef = useRef(false);
  const filteredRegobsRef = useRef<RegobsObservationsResponse | null>(null);
  const selectedRegIdRef = useRef<number | null>(null);
  const weatherAbortRef = useRef<AbortController | null>(null);
  const pointMarkerRef = useRef<maplibregl.Marker | null>(null);
  const stationMarkersRef = useRef<maplibregl.Marker[]>([]);

  const camerasEnabledRef = useRef(false);
  const filteredCamerasRef = useRef<readonly CameraFeature[]>([]);
  const selectedCameraIdRef = useRef<string | null>(null);

  const weatherEnabledRef = useRef(false);
  const weatherFeaturesRef = useRef<readonly VegvesenWeatherFeature[]>([]);
  const weatherResponseRef = useRef<VegvesenWeatherResponse | null>(null);
  const selectedWeatherStationIdRef = useRef<string | null>(null);

  const snowEnabledRef = useRef(false);
  const snowThemeRef = useRef<SnowLayerTheme>("sd");
  const snowTileDateRef = useRef("");
  const snowOpacityRef = useRef(DEFAULT_SNOW_OPACITY);
  const selectedSnowCoordsRef = useRef<{ readonly lat: number; readonly lng: number } | null>(
    null,
  );

  const [viewState, setViewState] = useState<MapViewState>(DEFAULT_MAP_VIEW_STATE);
  const [panelOpen, setPanelOpen] = useState(false);
  const [tileWarning, setTileWarning] = useState<string | null>(null);
  const stateRef = useRef<MapViewState>(DEFAULT_MAP_VIEW_STATE);

  // Regobs-lag starter avslått (lazy loading — ingen unødvendige kall ved første last)
  const [regobsEnabled, setRegobsEnabled] = useState(false);
  const [regobsDays, setRegobsDays] = useState<number>(REGOBS_DEFAULT_DAYS);
  const [regobsCategory, setRegobsCategory] = useState<RegobsCategoryFilter>("all");
  const [regobsData, setRegobsData] = useState<RegobsObservationsResponse | null>(null);
  const [regobsLoading, setRegobsLoading] = useState(false);
  const [regobsError, setRegobsError] = useState<string | null>(null);
  const [selectedObservation, setSelectedObservation] =
    useState<RegobsObservationFeature | null>(null);
  const [obsListOpen, setObsListOpen] = useState(false);

  // Værvarsel (MET) og målestasjoner (Frost)
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [weatherForecast, setWeatherForecast] = useState<PointWeatherForecast | null>(null);
  const [forecastLoading, setForecastLoading] = useState(false);
  const [forecastError, setForecastError] = useState<string | null>(null);
  const [selectedStation, setSelectedStation] =
    useState<WeatherStationObservation | null>(null);
  const [stationsData, setStationsData] = useState<StationsApiResponse | null>(null);
  const [stationsLoading, setStationsLoading] = useState(false);
  const [stationsError, setStationsError] = useState<string | null>(null);

  const stationsEnabled = viewState.featureLayers.includes("stations");

  // Kamera- og vegværlag starter avslått (lazy loading — ingen kall før brukeren slår dem på)
  const [camerasEnabled, setCamerasEnabled] = useState(false);
  const [cameraSourceFilter, setCameraSourceFilter] =
    useState<CameraSourceFilter>("all");
  const [camerasAvailableOnly, setCamerasAvailableOnly] = useState(false);
  const [camerasData, setCamerasData] = useState<VegvesenCamerasResponse | null>(null);
  const [localCameras, setLocalCameras] = useState<readonly CameraFeature[]>([]);
  const [camerasLoading, setCamerasLoading] = useState(false);
  const [camerasError, setCamerasError] = useState<string | null>(null);
  const [localCamerasError, setLocalCamerasError] = useState<string | null>(null);
  const [camerasRefreshTick, setCamerasRefreshTick] = useState(0);
  const [selectedCamera, setSelectedCamera] = useState<CameraFeature | null>(null);

  const [weatherEnabled, setWeatherEnabled] = useState(false);
  const [weatherData, setWeatherData] = useState<VegvesenWeatherResponse | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [weatherRefreshTick, setWeatherRefreshTick] = useState(0);
  const [selectedWeatherStation, setSelectedWeatherStation] =
    useState<VegvesenWeatherFeature | null>(null);

  // NVE seNorge snøkartlag starter avslått (lazy loading — ingen flis- eller GTS-kall før aktivering)
  const [todayOslo] = useState<string>(() => getTodayEuropeOslo());
  const [snowEnabled, setSnowEnabled] = useState(false);
  const [snowMode, setSnowMode] = useState<SnowMapMode>("aggregated");
  const [snowTheme, setSnowTheme] = useState<SnowLayerTheme>("sd");
  const [snowOpacity, setSnowOpacity] = useState(DEFAULT_SNOW_OPACITY);
  const [snowPeriodFrom, setSnowPeriodFrom] = useState<string>(() =>
    addDays(getTodayEuropeOslo(), -9),
  );
  const [snowPeriodTo, setSnowPeriodTo] = useState<string>(() => getTodayEuropeOslo());
  const [snowSelectedDate, setSnowSelectedDate] = useState<string>(() =>
    getTodayEuropeOslo(),
  );
  const [snowTileDate, setSnowTileDate] = useState<string>(() => getTodayEuropeOslo());
  const [snowPlaying, setSnowPlaying] = useState(false);
  const [selectedSnowCoords, setSelectedSnowCoords] = useState<{
    readonly lat: number;
    readonly lng: number;
  } | null>(null);
  const [snowPointData, setSnowPointData] = useState<SnowPointResponse | null>(null);
  const [snowPointLoading, setSnowPointLoading] = useState(false);
  const [snowPointError, setSnowPointError] = useState<string | null>(null);
  const [snowPointRetryable, setSnowPointRetryable] = useState(false);
  const [snowRefreshTick, setSnowRefreshTick] = useState(0);

  const filteredRegobsData = useMemo<RegobsObservationsResponse | null>(() => {
    if (!regobsData) return null;
    const features =
      regobsCategory === "all"
        ? regobsData.features
        : regobsData.features.filter((feature) =>
            feature.properties.categories.includes(regobsCategory),
          );
    return {
      ...regobsData,
      features,
      meta: {
        ...regobsData.meta,
        category: regobsCategory,
        filteredCount: features.length,
      },
    };
  }, [regobsData, regobsCategory]);

  const allCameras = useMemo<readonly CameraFeature[]>(() => {
    return [...localCameras, ...(camerasData?.features ?? [])];
  }, [localCameras, camerasData]);

  const sourceFilteredCameras = useMemo<readonly CameraFeature[]>(() => {
    if (cameraSourceFilter === "all") return allCameras;
    return allCameras.filter(
      (feature) => feature.properties.provider === cameraSourceFilter,
    );
  }, [allCameras, cameraSourceFilter]);

  const filteredCameras = useMemo<readonly CameraFeature[]>(() => {
    if (!camerasAvailableOnly) return sourceFilteredCameras;
    return sourceFilteredCameras.filter(
      (feature) => feature.properties.status === "available",
    );
  }, [sourceFilteredCameras, camerasAvailableOnly]);

  const siblingCameras = useMemo<readonly CameraFeature[]>(() => {
    if (!selectedCamera) return [];
    const targetProvider = selectedCamera.properties.provider;
    const targetPrefix =
      targetProvider === "vegvesen" ? getCameraSitePrefix(selectedCamera.id) : null;
    const targetLat = selectedCamera.properties.lat.toFixed(4);
    const targetLon = selectedCamera.properties.lon.toFixed(4);

    return allCameras.filter((feature) => {
      if (feature.properties.provider !== targetProvider) return false;
      const sameSpot =
        feature.properties.lat.toFixed(4) === targetLat &&
        feature.properties.lon.toFixed(4) === targetLon;
      if (sameSpot) return true;
      if (!targetPrefix) return false;
      return getCameraSitePrefix(feature.id) === targetPrefix;
    });
  }, [selectedCamera, allCameras]);

  const nearbyWeather = useMemo<VegvesenWeatherStation | null>(() => {
    if (!selectedCamera || !weatherData || weatherData.features.length === 0) {
      return null;
    }
    let closest: VegvesenWeatherStation | null = null;
    let minDistance = Number.POSITIVE_INFINITY;
    for (const feature of weatherData.features) {
      const d = distanceKm(
        selectedCamera.properties.lat,
        selectedCamera.properties.lon,
        feature.properties.lat,
        feature.properties.lon,
      );
      if (d <= NEARBY_WEATHER_MAX_KM && d < minDistance) {
        minDistance = d;
        closest = feature.properties;
      }
    }
    return closest;
  }, [selectedCamera, weatherData]);

  const snowSliderDates = useMemo(
    () => getSliderDatesForMode(snowMode, snowPeriodTo, todayOslo),
    [snowMode, snowPeriodTo, todayOslo],
  );

  const snowPeriodValidation = useMemo(
    () => validateSnowPeriod(snowPeriodFrom, snowPeriodTo, todayOslo),
    [snowPeriodFrom, snowPeriodTo, todayOslo],
  );

  const snowActivePreset = useMemo<SnowPresetId | null>(() => {
    if (snowPeriodFrom === addDays(todayOslo, -9) && snowPeriodTo === todayOslo) {
      return "10d";
    }
    if (snowPeriodFrom === addDays(todayOslo, -29) && snowPeriodTo === todayOslo) {
      return "30d";
    }
    if (snowPeriodFrom === getSkiSeasonStart(todayOslo) && snowPeriodTo === todayOslo) {
      return "season";
    }
    if (snowPeriodFrom === todayOslo && snowPeriodTo === addDays(todayOslo, 9)) {
      return "forecast10d";
    }
    return null;
  }, [snowPeriodFrom, snowPeriodTo, todayOslo]);

  useEffect(() => {
    stateRef.current = viewState;
  }, [viewState]);

  useEffect(() => {
    regobsEnabledRef.current = regobsEnabled;
    filteredRegobsRef.current = filteredRegobsData;
    filteredFeaturesRef.current = filteredRegobsData?.features ?? [];
    selectedRegIdRef.current = selectedObservation?.properties.regId ?? null;
  }, [regobsEnabled, filteredRegobsData, selectedObservation]);

  useEffect(() => {
    camerasEnabledRef.current = camerasEnabled;
    filteredCamerasRef.current = filteredCameras;
    selectedCameraIdRef.current = selectedCamera?.id ?? null;
  }, [camerasEnabled, filteredCameras, selectedCamera]);

  useEffect(() => {
    weatherEnabledRef.current = weatherEnabled;
    weatherResponseRef.current = weatherData;
    weatherFeaturesRef.current = weatherData?.features ?? [];
    selectedWeatherStationIdRef.current = selectedWeatherStation?.id ?? null;
  }, [weatherEnabled, weatherData, selectedWeatherStation]);

  useEffect(() => {
    snowEnabledRef.current = snowEnabled;
    snowThemeRef.current = snowTheme;
    snowTileDateRef.current = snowTileDate;
    snowOpacityRef.current = snowOpacity;
    selectedSnowCoordsRef.current = selectedSnowCoords;
  }, [snowEnabled, snowTheme, snowTileDate, snowOpacity, selectedSnowCoords]);

  const clearPointMarker = useCallback(() => {
    if (pointMarkerRef.current) {
      pointMarkerRef.current.remove();
      pointMarkerRef.current = null;
    }
  }, []);

  const clearWeatherSelection = useCallback(() => {
    weatherAbortRef.current?.abort();
    weatherAbortRef.current = null;
    setSelectedSpotId(null);
    setSelectedStation(null);
    setWeatherForecast(null);
    setForecastLoading(false);
    setForecastError(null);
    clearPointMarker();
  }, [clearPointMarker]);

  const placePointMarker = useCallback(
    (lat: number, lon: number) => {
      const map = mapRef.current;
      if (!map) return;
      clearPointMarker();
      const el = document.createElement("div");
      el.setAttribute("data-testid", "selected-weather-point");
      el.className =
        "h-4 w-4 rounded-full border-2 border-white bg-sky-500 shadow-lg ring-4 ring-sky-400/35";
      pointMarkerRef.current = new maplibregl.Marker({ element: el })
        .setLngLat([lon, lat])
        .addTo(map);
    },
    [clearPointMarker],
  );

  const fetchWeatherForPoint = useCallback(
    (options: {
      readonly lat: number;
      readonly lon: number;
      readonly altitude?: number;
      readonly label?: string;
      readonly spotId?: string | null;
    }) => {
      weatherAbortRef.current?.abort();
      const controller = new AbortController();
      weatherAbortRef.current = controller;

      setSelectedObservation(null);
      setSelectedCamera(null);
      setSelectedWeatherStation(null);
      setSelectedSnowCoords(null);
      setSelectedStation(null);
      setSelectedSpotId(options.spotId ?? null);
      setForecastLoading(true);
      setForecastError(null);
      setWeatherForecast(null);
      placePointMarker(options.lat, options.lon);

      const query = new URLSearchParams({
        lat: options.lat.toFixed(4),
        lon: options.lon.toFixed(4),
      });
      if (options.altitude !== undefined) {
        query.set("altitude", String(Math.round(options.altitude)));
      }
      if (options.label) {
        query.set("label", options.label);
      }

      fetch(`/api/weather?${query.toString()}`, { signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }
          const json = (await response.json()) as PointWeatherForecast;
          setWeatherForecast(json);
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === "AbortError") {
            return;
          }
          setForecastError("Kunne ikke hente værvarsel fra MET akkurat nå.");
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setForecastLoading(false);
          }
        });
    },
    [placePointMarker],
  );

  const fetchWeatherForPointRef = useRef(fetchWeatherForPoint);
  useEffect(() => {
    fetchWeatherForPointRef.current = fetchWeatherForPoint;
  }, [fetchWeatherForPoint]);

  const handleSelectSnowPoint = useCallback(
    (lat: number, lng: number) => {
      clearWeatherSelection();
      setSelectedObservation(null);
      setSelectedCamera(null);
      setSelectedWeatherStation(null);
      setSelectedSnowCoords({ lat, lng });
      setSnowPointData(null);
      setSnowPointError(null);
      setSnowPointRetryable(false);
    },
    [clearWeatherSelection],
  );

  const handleSelectObservation = useCallback(
    (feature: RegobsObservationFeature) => {
      clearWeatherSelection();
      setSelectedCamera(null);
      setSelectedWeatherStation(null);
      setSelectedSnowCoords(null);
      setSelectedObservation(feature);
      const map = mapRef.current;
      if (map) {
        const [lng, lat] = feature.geometry.coordinates;
        map.easeTo({
          center: [lng, lat],
          zoom: Math.max(map.getZoom(), 11.5),
          duration: 450,
        });
      }
    },
    [clearWeatherSelection],
  );

  const handleSelectCamera = useCallback(
    (feature: CameraFeature) => {
      clearWeatherSelection();
      setSelectedObservation(null);
      setSelectedWeatherStation(null);
      setSelectedSnowCoords(null);
      setSelectedCamera(feature);
      const map = mapRef.current;
      if (map) {
        const [lng, lat] = feature.geometry.coordinates;
        map.easeTo({
          center: [lng, lat],
          zoom: Math.max(map.getZoom(), 11.5),
          duration: 450,
        });
      }
    },
    [clearWeatherSelection],
  );

  const handleSelectWeatherStation = useCallback(
    (feature: VegvesenWeatherFeature) => {
      clearWeatherSelection();
      setSelectedObservation(null);
      setSelectedCamera(null);
      setSelectedSnowCoords(null);
      setSelectedWeatherStation(feature);
      const map = mapRef.current;
      if (map) {
        const [lng, lat] = feature.geometry.coordinates;
        map.easeTo({
          center: [lng, lat],
          zoom: Math.max(map.getZoom(), 11.5),
          duration: 450,
        });
      }
    },
    [clearWeatherSelection],
  );

  const handleSelectSkiSpot = useCallback(
    (spot: SkiSpot) => {
      const map = mapRef.current;
      if (map) {
        map.flyTo({
          center: [spot.lon, spot.lat],
          zoom: Math.max(map.getZoom(), 12),
          duration: 600,
        });
      }
      fetchWeatherForPoint({
        lat: spot.lat,
        lon: spot.lon,
        altitude: spot.elevationM,
        label: spot.name,
        spotId: spot.id,
      });
    },
    [fetchWeatherForPoint],
  );

  const handleSelectStation = useCallback(
    (station: WeatherStationObservation) => {
      weatherAbortRef.current?.abort();
      weatherAbortRef.current = null;
      setSelectedObservation(null);
      setSelectedCamera(null);
      setSelectedWeatherStation(null);
      setSelectedSnowCoords(null);
      setSelectedSpotId(null);
      setWeatherForecast(null);
      setForecastLoading(false);
      setForecastError(null);
      clearPointMarker();
      setSelectedStation(station);
    },
    [clearPointMarker],
  );

  const handleRequestStationForecast = useCallback(
    (station: WeatherStationObservation) => {
      fetchWeatherForPoint({
        lat: station.lat,
        lon: station.lon,
        altitude: station.elevationM ?? undefined,
        label: station.name,
        spotId: null,
      });
    },
    [fetchWeatherForPoint],
  );

  useEffect(() => {
    const initial = parseMapStateFromSearchParams(window.location.search);
    setViewState(initial);
    stateRef.current = initial;

    if (window.matchMedia("(min-width: 768px)").matches) {
      setPanelOpen(true);
    }

    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {},
        layers: [],
      },
      center: [initial.lng, initial.lat],
      zoom: initial.zoom,
      minZoom: 3,
      maxZoom: 18,
      attributionControl: false,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), "bottom-right");
    map.addControl(
      new maplibregl.ScaleControl({ maxWidth: 100, unit: "metric" }),
      "bottom-right",
    );

    let unbindRegobs: (() => void) | null = null;
    let unbindVegvesenCameras: (() => void) | null = null;
    let unbindVegvesenWeather: (() => void) | null = null;

    const handleMapClick = (event: maplibregl.MapMouseEvent) => {
      const target = event.originalEvent?.target;
      if (target instanceof Element && target !== map.getCanvas()) {
        return;
      }

      const activeLayers = INTERACTIVE_MARKER_LAYER_IDS.filter((id) =>
        Boolean(map.getLayer(id)),
      );
      if (activeLayers.length > 0) {
        const hits = map.queryRenderedFeatures(event.point, { layers: activeLayers });
        if (hits.length > 0) {
          return;
        }
      }

      if (snowEnabledRef.current) {
        handleSelectSnowPoint(event.lngLat.lat, event.lngLat.lng);
        return;
      }

      fetchWeatherForPointRef.current({
        lat: event.lngLat.lat,
        lon: event.lngLat.lng,
      });
    };

    map.on("load", () => {
      styleLoadedRef.current = true;
      const current = stateRef.current;
      ensureBasemapLayer(map, current.basemap);
      syncOverlayLayer(
        map,
        "steepness",
        current.layers.includes("steepness"),
        current.steepnessOpacity,
      );
      syncOverlayLayer(
        map,
        "runout",
        current.layers.includes("runout"),
        current.runoutOpacity,
      );
      if (snowEnabledRef.current) {
        syncSnowRasterLayer(map, {
          enabled: true,
          theme: snowThemeRef.current,
          date: snowTileDateRef.current,
          opacityPercent: snowOpacityRef.current,
          beforeLayerId: getFirstAboveSnowRasterLayerId(map),
        });
        syncSnowPointMarker(
          map,
          selectedSnowCoordsRef.current,
          true,
          getFirstPointOverlayLayerId(map),
        );
      }
      if (regobsEnabledRef.current) {
        syncRegobsMapLayer(
          map,
          filteredRegobsRef.current,
          true,
          selectedRegIdRef.current,
        );
      }
      if (weatherEnabledRef.current) {
        syncVegvesenWeatherLayer(
          map,
          weatherResponseRef.current,
          true,
          selectedWeatherStationIdRef.current,
        );
      }
      if (camerasEnabledRef.current) {
        syncVegvesenCamerasLayer(
          map,
          filteredCamerasRef.current,
          true,
          selectedCameraIdRef.current,
        );
      }
      unbindRegobs = bindRegobsMapInteractions(
        map,
        () => filteredFeaturesRef.current,
        handleSelectObservation,
      );
      unbindVegvesenWeather = bindVegvesenWeatherInteractions(
        map,
        () => weatherFeaturesRef.current,
        handleSelectWeatherStation,
      );
      unbindVegvesenCameras = bindVegvesenCamerasInteractions(
        map,
        () => filteredCamerasRef.current,
        handleSelectCamera,
      );
    });

    map.on("click", handleMapClick);

    map.on("moveend", () => {
      const center = map.getCenter();
      const zoom = map.getZoom();
      const next: MapViewState = {
        ...stateRef.current,
        lat: center.lat,
        lng: center.lng,
        zoom,
      };
      stateRef.current = next;
      setViewState(next);
      syncUrlWithState(next);
    });

    map.on("error", () => {
      setTileWarning(
        "Noen kartfliser kunne ikke lastes akkurat nå. Prøv igjen eller sjekk nettforbindelsen.",
      );
    });

    mapRef.current = map;

    return () => {
      map.off("click", handleMapClick);
      unbindRegobs?.();
      unbindVegvesenCameras?.();
      unbindVegvesenWeather?.();
      weatherAbortRef.current?.abort();
      weatherAbortRef.current = null;
      if (pointMarkerRef.current) {
        pointMarkerRef.current.remove();
        pointMarkerRef.current = null;
      }
      for (const marker of stationMarkersRef.current) {
        marker.remove();
      }
      stationMarkersRef.current = [];
      styleLoadedRef.current = false;
      map.remove();
      mapRef.current = null;
    };
  }, [
    handleSelectObservation,
    handleSelectCamera,
    handleSelectWeatherStation,
    handleSelectSnowPoint,
  ]);

  useEffect(() => {
    if (!stationsEnabled) {
      return;
    }

    const controller = new AbortController();
    setStationsLoading(true);
    setStationsError(null);

    fetch("/api/stations", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const json = (await response.json()) as StationsApiResponse;
        setStationsData(json);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setStationsError("Kunne ikke hente målestasjoner fra Frost akkurat nå.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setStationsLoading(false);
        }
      });

    return () => controller.abort();
  }, [stationsEnabled]);

  useEffect(() => {
    for (const marker of stationMarkersRef.current) {
      marker.remove();
    }
    stationMarkersRef.current = [];

    const map = mapRef.current;
    if (!map || !stationsEnabled || !stationsData || !stationsData.configured) {
      return;
    }

    const nextMarkers: maplibregl.Marker[] = [];

    for (const station of stationsData.stations) {
      const wrapper = document.createElement("div");
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("data-testid", `station-marker-${station.id}`);

      const tempText =
        station.temperatureC !== null
          ? `${station.temperatureC.toFixed(1)} °C`
          : "ingen temperatur";
      const badgeText =
        station.temperatureC !== null
          ? `${Math.round(station.temperatureC * 10) / 10}°`
          : "•";

      button.setAttribute(
        "aria-label",
        `Værstasjon ${station.name}: ${tempText}`,
      );

      const isCold = station.temperatureC !== null && station.temperatureC <= 0;
      const isSelected = selectedStation?.id === station.id;

      button.className = [
        "block cursor-pointer rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold shadow-lg transition hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300",
        isCold
          ? "border-sky-300 bg-sky-600/95 text-white"
          : station.temperatureC !== null
            ? "border-amber-400/90 bg-slate-900/95 text-amber-200"
            : "border-slate-500 bg-slate-800/95 text-slate-200",
        isSelected ? "ring-2 ring-white" : "",
      ]
        .filter(Boolean)
        .join(" ");

      button.textContent = badgeText;
      button.addEventListener("pointerdown", (event) => {
        event.stopPropagation();
      });
      button.addEventListener("mousedown", (event) => {
        event.stopPropagation();
      });
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        handleSelectStation(station);
      });

      wrapper.appendChild(button);
      const marker = new maplibregl.Marker({ element: wrapper })
        .setLngLat([station.lon, station.lat])
        .addTo(map);
      nextMarkers.push(marker);
    }

    stationMarkersRef.current = nextMarkers;

    return () => {
      for (const marker of nextMarkers) {
        marker.remove();
      }
      if (stationMarkersRef.current === nextMarkers) {
        stationMarkersRef.current = [];
      }
    };
  }, [stationsEnabled, stationsData, selectedStation, handleSelectStation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;

    ensureBasemapLayer(map, viewState.basemap);
    syncOverlayLayer(
      map,
      "steepness",
      viewState.layers.includes("steepness"),
      viewState.steepnessOpacity,
    );
    syncOverlayLayer(
      map,
      "runout",
      viewState.layers.includes("runout"),
      viewState.runoutOpacity,
    );
  }, [
    viewState.basemap,
    viewState.layers,
    viewState.steepnessOpacity,
    viewState.runoutOpacity,
  ]);

  useEffect(() => {
    if (!regobsEnabled) {
      return;
    }

    const controller = new AbortController();
    setRegobsLoading(true);
    setRegobsError(null);

    fetch(`/api/avalanche/observations?days=${regobsDays}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const json = (await response.json()) as RegobsObservationsResponse;
        setRegobsData(json);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setRegobsError("Kunne ikke hente observasjoner fra Regobs akkurat nå.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setRegobsLoading(false);
        }
      });

    return () => controller.abort();
  }, [regobsEnabled, regobsDays]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;
    if (!regobsEnabled && !map.getSource(REGOBS_SOURCE_ID)) return;

    syncRegobsMapLayer(
      map,
      filteredRegobsData,
      regobsEnabled,
      selectedObservation?.properties.regId ?? null,
    );
  }, [filteredRegobsData, regobsEnabled, selectedObservation]);

  useEffect(() => {
    if (!camerasEnabled) {
      return;
    }

    const controller = new AbortController();
    const fetchCache: RequestCache = camerasRefreshTick > 0 ? "no-store" : "default";
    setCamerasLoading(true);
    setCamerasError(null);
    setLocalCamerasError(null);

    Promise.allSettled([
      fetch("/api/vegvesen/cameras", {
        signal: controller.signal,
        cache: fetchCache,
      }).then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return (await response.json()) as VegvesenCamerasResponse;
      }),
      fetch("/api/cameras/local", {
        signal: controller.signal,
        cache: fetchCache,
      }).then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return (await response.json()) as LocalCamerasResponse;
      }),
    ])
      .then(([vegvesenResult, localResult]) => {
        if (controller.signal.aborted) return;

        let latestVegvesen: readonly CameraFeature[] = [];
        let latestLocal: readonly CameraFeature[] = [];

        if (vegvesenResult.status === "fulfilled") {
          setCamerasData(vegvesenResult.value);
          latestVegvesen = vegvesenResult.value.features;
        } else {
          const reason: unknown = vegvesenResult.reason;
          if (!(reason instanceof DOMException && reason.name === "AbortError")) {
            setCamerasError(
              "Kunne ikke hente vegkameraer fra Statens vegvesen akkurat nå.",
            );
          }
        }

        if (localResult.status === "fulfilled") {
          latestLocal = localResult.value.cameras.map(localCameraToFeature);
          setLocalCameras(latestLocal);
        } else {
          const reason: unknown = localResult.reason;
          if (!(reason instanceof DOMException && reason.name === "AbortError")) {
            setLocalCamerasError("Kunne ikke hente lokale webkameraer akkurat nå.");
          }
        }

        const updatedCombined = [...latestLocal, ...latestVegvesen];
        if (updatedCombined.length > 0) {
          setSelectedCamera((current) =>
            current
              ? (updatedCombined.find((item) => item.id === current.id) ?? current)
              : null,
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCamerasLoading(false);
        }
      });

    return () => controller.abort();
  }, [camerasEnabled, camerasRefreshTick]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;
    if (!camerasEnabled && !map.getSource(VEGVESEN_CAMERAS_SOURCE_ID)) return;

    syncVegvesenCamerasLayer(
      map,
      filteredCameras,
      camerasEnabled,
      selectedCamera?.id ?? null,
    );
  }, [filteredCameras, camerasEnabled, selectedCamera]);

  useEffect(() => {
    if (!weatherEnabled) {
      return;
    }

    const controller = new AbortController();
    setWeatherLoading(true);
    setWeatherError(null);

    fetch("/api/vegvesen/weather", {
      signal: controller.signal,
      cache: weatherRefreshTick > 0 ? "no-store" : "default",
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const json = (await response.json()) as VegvesenWeatherResponse;
        setWeatherData(json);
        setSelectedWeatherStation((current) =>
          current ? (json.features.find((item) => item.id === current.id) ?? current) : null,
        );
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setWeatherError(
          "Kunne ikke hente vegværstasjoner fra Statens vegvesen akkurat nå.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setWeatherLoading(false);
        }
      });

    return () => controller.abort();
  }, [weatherEnabled, weatherRefreshTick]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;
    if (!weatherEnabled && !map.getSource(VEGVESEN_WEATHER_SOURCE_ID)) return;

    syncVegvesenWeatherLayer(
      map,
      weatherData,
      weatherEnabled,
      selectedWeatherStation?.id ?? null,
    );
  }, [weatherData, weatherEnabled, selectedWeatherStation]);

  const updateState = useCallback((updater: (prev: MapViewState) => MapViewState) => {
    setViewState((prev) => {
      const next = updater(prev);
      stateRef.current = next;
      syncUrlWithState(next);
      return next;
    });
  }, []);

  const handleChangeBasemap = useCallback(
    (basemap: BasemapId) => {
      setTileWarning(null);
      updateState((prev) => ({ ...prev, basemap }));
    },
    [updateState],
  );

  const handleToggleLayer = useCallback(
    (layerId: OverlayLayerId) => {
      setTileWarning(null);
      updateState((prev) => {
        const exists = prev.layers.includes(layerId);
        const layers = exists
          ? prev.layers.filter((id) => id !== layerId)
          : OVERLAY_ORDER.filter((id) => id === layerId || prev.layers.includes(id));
        return { ...prev, layers };
      });
    },
    [updateState],
  );

  const handleToggleStations = useCallback(() => {
    const wasEnabled = stateRef.current.featureLayers.includes("stations");
    if (wasEnabled) {
      setSelectedStation(null);
    }
    updateState((prev) => {
      const exists = prev.featureLayers.includes("stations");
      const featureLayers = exists
        ? prev.featureLayers.filter((id) => id !== "stations")
        : FEATURE_LAYER_ORDER.filter(
            (id) => id === "stations" || prev.featureLayers.includes(id),
          );
      return { ...prev, featureLayers };
    });
  }, [updateState]);

  const handleChangeOpacity = useCallback(
    (layerId: OverlayLayerId, opacity: number) => {
      updateState((prev) =>
        layerId === "steepness"
          ? { ...prev, steepnessOpacity: opacity }
          : { ...prev, runoutOpacity: opacity },
      );
    },
    [updateState],
  );

  const handleResetView = useCallback(() => {
    const map = mapRef.current;
    if (map) {
      map.flyTo({
        center: [SOGNDAL_CENTER.lng, SOGNDAL_CENTER.lat],
        zoom: SOGNDAL_CENTER.zoom,
        duration: 600,
      });
    }
    updateState((prev) => ({
      ...prev,
      lat: SOGNDAL_CENTER.lat,
      lng: SOGNDAL_CENTER.lng,
      zoom: SOGNDAL_CENTER.zoom,
    }));
  }, [updateState]);

  const handleToggleRegobs = useCallback(() => {
    setRegobsEnabled((prev) => {
      const next = !prev;
      if (!next) {
        setSelectedObservation(null);
        setObsListOpen(false);
      }
      return next;
    });
  }, []);

  const handleChangeRegobsDays = useCallback((days: number) => {
    setRegobsDays(days);
    setSelectedObservation(null);
  }, []);

  const handleToggleCameras = useCallback(() => {
    setCamerasEnabled((prev) => {
      const next = !prev;
      if (!next) {
        setSelectedCamera(null);
      }
      return next;
    });
  }, []);

  const handleToggleWeather = useCallback(() => {
    setWeatherEnabled((prev) => {
      const next = !prev;
      if (!next) {
        setSelectedWeatherStation(null);
      }
      return next;
    });
  }, []);

  const handleRefreshCameras = useCallback(() => {
    setCamerasRefreshTick((prev) => prev + 1);
  }, []);

  const handleRefreshWeather = useCallback(() => {
    setWeatherRefreshTick((prev) => prev + 1);
  }, []);

  // Debounce flis-dato ved draing på tidsslider for å unngå storm av WMS-forespørsler
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSnowTileDate(snowSelectedDate);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [snowSelectedDate]);

  // Avspilling av 10-dagers tidsslider (stopper når laget slås av)
  useEffect(() => {
    if (!snowEnabled || !snowPlaying || snowSliderDates.length === 0) {
      return;
    }
    const interval = window.setInterval(() => {
      setSnowSelectedDate((current) => {
        const idx = snowSliderDates.indexOf(current);
        if (idx < 0 || idx >= snowSliderDates.length - 1) {
          return snowSliderDates[0];
        }
        return snowSliderDates[idx + 1];
      });
    }, 900);
    return () => window.clearInterval(interval);
  }, [snowEnabled, snowPlaying, snowSliderDates]);

  // Synkroniser NVE seNorge WMS rasterlag
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;
    if (!snowEnabled && !map.getLayer(SNOW_RASTER_LAYER_ID)) return;

    syncSnowRasterLayer(map, {
      enabled: snowEnabled,
      theme: snowTheme,
      date: snowTileDate,
      opacityPercent: snowOpacity,
      beforeLayerId: getFirstAboveSnowRasterLayerId(map),
    });
  }, [snowEnabled, snowTheme, snowTileDate, snowOpacity]);

  // Synkroniser valgt snødybdepunkt-markør
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;
    if (!snowEnabled && !map.getLayer(SNOW_POINT_HALO_LAYER_ID)) return;

    syncSnowPointMarker(
      map,
      selectedSnowCoords,
      snowEnabled,
      getFirstPointOverlayLayerId(map),
    );
  }, [snowEnabled, selectedSnowCoords]);

  // Hent punkt-tidsserie fra NVE GTS når snølaget er aktivt og punkt er valgt
  useEffect(() => {
    if (!snowEnabled || !selectedSnowCoords || !snowPeriodValidation.ok) {
      return;
    }

    const controller = new AbortController();
    setSnowPointLoading(true);
    setSnowPointError(null);
    setSnowPointRetryable(false);

    const params = new URLSearchParams({
      lat: selectedSnowCoords.lat.toFixed(5),
      lon: selectedSnowCoords.lng.toFixed(5),
      from: snowPeriodValidation.from,
      to: snowPeriodValidation.to,
    });

    fetch(`/api/snow/point?${params.toString()}`, {
      signal: controller.signal,
      cache: snowRefreshTick > 0 ? "no-store" : "default",
    })
      .then(async (response) => {
        if (response.status === 404) {
          let message =
            "Ingen snødata for dette punktet (vann eller utenfor NVE-rutenettet). Klikk på land.";
          try {
            const payload = (await response.json()) as { error?: string };
            if (typeof payload.error === "string" && payload.error.trim() !== "") {
              message = payload.error;
            }
          } catch {
            // Bruk standardmelding
          }
          setSnowPointData(null);
          setSnowPointError(message);
          setSnowPointRetryable(false);
          return;
        }
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const json = (await response.json()) as SnowPointResponse;
        setSnowPointData(json);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setSnowPointError("Kunne ikke hente snødata fra NVE seNorge akkurat nå.");
        setSnowPointRetryable(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setSnowPointLoading(false);
        }
      });

    return () => controller.abort();
  }, [snowEnabled, selectedSnowCoords, snowPeriodValidation, snowRefreshTick]);

  const handleToggleSnow = useCallback(() => {
    setSnowEnabled((prev) => {
      const next = !prev;
      if (!next) {
        setSnowPlaying(false);
        setSelectedSnowCoords(null);
        setSnowPointData(null);
        setSnowPointError(null);
      }
      return next;
    });
  }, []);

  const handleChangeSnowMode = useCallback(
    (nextMode: SnowMapMode) => {
      setSnowPlaying(false);
      setSnowMode(nextMode);
      if (nextMode === "forecast") {
        setSnowTheme("sdfsw");
        setSnowPeriodFrom(todayOslo);
        setSnowPeriodTo(addDays(todayOslo, 9));
        setSnowSelectedDate(todayOslo);
      } else {
        setSnowTheme("sd");
        setSnowPeriodFrom(addDays(todayOslo, -9));
        setSnowPeriodTo(todayOslo);
        setSnowSelectedDate(todayOslo);
      }
    },
    [todayOslo],
  );

  const handleChangeSnowTheme = useCallback((nextTheme: SnowLayerTheme) => {
    setSnowTheme(nextTheme);
  }, []);

  const handleSelectSnowDate = useCallback((date: string) => {
    setSnowPlaying(false);
    setSnowSelectedDate(date);
  }, []);

  const handleToggleSnowPlaying = useCallback(() => {
    setSnowPlaying((prev) => !prev);
  }, []);

  const handleChangeSnowPeriodFrom = useCallback((nextFrom: string) => {
    setSnowPeriodFrom(nextFrom);
  }, []);

  const handleChangeSnowPeriodTo = useCallback(
    (nextTo: string) => {
      setSnowPeriodTo(nextTo);
      if (snowMode === "aggregated" && nextTo) {
        const nextSliderDates = getSliderDatesForMode("aggregated", nextTo, todayOslo);
        if (nextSliderDates.length > 0 && !nextSliderDates.includes(snowSelectedDate)) {
          setSnowSelectedDate(nextSliderDates[nextSliderDates.length - 1]);
        }
      }
    },
    [snowMode, todayOslo, snowSelectedDate],
  );

  const handleApplySnowPreset = useCallback(
    (preset: SnowPresetId) => {
      setSnowPlaying(false);
      if (preset === "10d") {
        setSnowMode("aggregated");
        setSnowPeriodFrom(addDays(todayOslo, -9));
        setSnowPeriodTo(todayOslo);
        setSnowSelectedDate(todayOslo);
      } else if (preset === "30d") {
        setSnowMode("aggregated");
        setSnowPeriodFrom(addDays(todayOslo, -29));
        setSnowPeriodTo(todayOslo);
        setSnowSelectedDate(todayOslo);
      } else if (preset === "season") {
        setSnowMode("aggregated");
        setSnowPeriodFrom(getSkiSeasonStart(todayOslo));
        setSnowPeriodTo(todayOslo);
        setSnowSelectedDate(todayOslo);
      } else if (preset === "forecast10d") {
        setSnowMode("forecast");
        setSnowPeriodFrom(todayOslo);
        setSnowPeriodTo(addDays(todayOslo, 9));
        setSnowSelectedDate(todayOslo);
      }
    },
    [todayOslo],
  );

  const handleRetrySnowPoint = useCallback(() => {
    setSnowRefreshTick((prev) => prev + 1);
  }, []);

  const handleCloseSnowPanel = useCallback(() => {
    setSelectedSnowCoords(null);
    setSnowPointData(null);
    setSnowPointError(null);
    setSnowPointRetryable(false);
  }, []);

  const totalRegobsCount = regobsData?.meta.totalCount ?? 0;
  const filteredRegobsCount = filteredRegobsData?.features.length ?? 0;
  const hasWeatherPanel = Boolean(
    selectedStation || weatherForecast || forecastLoading || forecastError,
  );
  const visibleCameras = filteredCameras;
  const totalCameraCount = sourceFilteredCameras.length;
  const staleCameraCount = sourceFilteredCameras.filter(
    (feature) =>
      feature.properties.provider === "vegvesen" &&
      feature.properties.freshness === "stale",
  ).length;
  const unavailableCameraCount = sourceFilteredCameras.filter(
    (feature) =>
      feature.properties.provider === "vegvesen" &&
      feature.properties.status === "unavailable",
  ).length;
  const weatherStations = weatherData?.features ?? [];

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-slate-950">
      <div
        ref={containerRef}
        data-testid="map-container"
        className={`h-full w-full ${snowEnabled ? "cursor-crosshair" : ""}`}
        aria-label="Interaktivt kart over Sogndal"
      />

      {/* Øvre overlay: venstre stabel (tittel, hurtigvalg skisteder, Varsom-varsel, AuthStatus) og høyre stabel (kartlag, snøkart, Regobs) */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 flex items-start justify-between gap-3 p-3 sm:p-4">
        <div className="pointer-events-none flex max-h-[calc(100dvh-2rem)] w-[min(21rem,calc(100vw-1.5rem))] flex-col gap-2 overflow-y-auto">
          <header className="pointer-events-auto w-fit rounded-xl border border-slate-700/80 bg-slate-900/90 px-3.5 py-2 shadow-lg backdrop-blur">
            <h1 className="text-base font-bold tracking-tight text-slate-100 sm:text-lg">
              Playground Sogn
            </h1>
            <p className="font-mono text-[11px] text-slate-400">
              Sogndal · {viewState.lat.toFixed(3)}°N, {viewState.lng.toFixed(3)}°E · z
              {viewState.zoom.toFixed(1)}
            </p>
          </header>

          <div className="pointer-events-auto">
            <SkiSpotBar
              selectedSpotId={selectedSpotId}
              onSelectSpot={handleSelectSkiSpot}
            />
          </div>

          <div className="pointer-events-auto">
            <AvalancheForecastCard compact />
          </div>

          {topLeftExtra && (
            <div className="pointer-events-auto shadow-lg backdrop-blur">
              {topLeftExtra}
            </div>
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
            onChangeOpacity={handleChangeOpacity}
            stationsEnabled={stationsEnabled}
            onToggleStations={handleToggleStations}
            stationsCount={stationsData?.stations.length ?? 0}
            stationsLoading={stationsLoading}
            stationsConfigured={stationsData ? stationsData.configured : null}
            stationsStale={stationsData?.stale ?? false}
            stationsError={stationsError}
            onResetView={handleResetView}
          />

          <div className="pointer-events-auto">
            <SnowLayerControls
              enabled={snowEnabled}
              onToggleEnabled={handleToggleSnow}
              mode={snowMode}
              onChangeMode={handleChangeSnowMode}
              theme={snowTheme}
              onChangeTheme={handleChangeSnowTheme}
              todayOslo={todayOslo}
              sliderDates={snowSliderDates}
              selectedDate={snowSelectedDate}
              onSelectDate={handleSelectSnowDate}
              playing={snowPlaying}
              onTogglePlaying={handleToggleSnowPlaying}
              periodFrom={snowPeriodFrom}
              periodTo={snowPeriodTo}
              periodError={snowPeriodValidation.ok ? null : snowPeriodValidation.error}
              activePreset={snowActivePreset}
              onChangePeriodFrom={handleChangeSnowPeriodFrom}
              onChangePeriodTo={handleChangeSnowPeriodTo}
              onApplyPreset={handleApplySnowPreset}
              opacity={snowOpacity}
              onChangeOpacity={setSnowOpacity}
            />
          </div>

          <div className="pointer-events-auto">
            <RegobsLayerControls
              enabled={regobsEnabled}
              onToggleEnabled={handleToggleRegobs}
              days={regobsDays}
              onChangeDays={handleChangeRegobsDays}
              category={regobsCategory}
              onChangeCategory={setRegobsCategory}
              filteredCount={filteredRegobsCount}
              totalCount={totalRegobsCount}
              loading={regobsLoading}
              stale={regobsData?.meta.stale ?? false}
              error={regobsError}
            />
          </div>

          {regobsEnabled && filteredRegobsCount > 0 && (
            <div className="pointer-events-auto flex flex-col items-end gap-2">
              <button
                type="button"
                onClick={() => setObsListOpen((prev) => !prev)}
                aria-expanded={obsListOpen}
                className="rounded-lg border border-slate-700/80 bg-slate-900/92 px-3 py-1.5 text-xs font-medium text-slate-100 shadow-lg backdrop-blur transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
              >
                {obsListOpen ? "Skjul liste" : `Vis liste (${filteredRegobsCount})`}
              </button>

              {obsListOpen && (
                <ul
                  aria-label="Liste over filtrerte Regobs-observasjoner"
                  className="max-h-[35dvh] w-[min(19rem,calc(100vw-1.5rem))] divide-y divide-slate-800 overflow-y-auto rounded-xl border border-slate-700/80 bg-slate-900/95 shadow-2xl backdrop-blur"
                >
                  {filteredRegobsData?.features.map((feature) => {
                    const meta = REGOBS_CATEGORY_META[feature.properties.primaryCategory];
                    const isSelected =
                      selectedObservation?.properties.regId === feature.properties.regId;
                    return (
                      <li key={feature.properties.regId}>
                        <button
                          type="button"
                          onClick={() => handleSelectObservation(feature)}
                          className={`flex w-full items-start gap-2.5 px-3 py-2 text-left text-xs transition hover:bg-slate-800/80 ${
                            isSelected ? "bg-sky-500/15" : ""
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: meta.colorHex }}
                          />
                          <span className="min-w-0 flex-1 space-y-0.5">
                            <span className="block truncate font-medium text-slate-100">
                              {feature.properties.locationName}
                            </span>
                            <span className="block truncate text-[11px] text-slate-400">
                              {feature.properties.headline}
                            </span>
                            <span className="block text-[10px] text-slate-500">
                              {formatShortObsTime(feature.properties.observedAt)} ·{" "}
                              {feature.properties.observerNickName}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          <div className="pointer-events-auto">
            <VegvesenLayerControls
              camerasEnabled={camerasEnabled}
              onToggleCameras={handleToggleCameras}
              cameraSourceFilter={cameraSourceFilter}
              onChangeCameraSourceFilter={setCameraSourceFilter}
              availableOnly={camerasAvailableOnly}
              onChangeAvailableOnly={setCamerasAvailableOnly}
              cameras={visibleCameras}
              totalCameraCount={totalCameraCount}
              staleCameraCount={staleCameraCount}
              unavailableCameraCount={unavailableCameraCount}
              camerasLoading={camerasLoading}
              camerasCacheStale={
                cameraSourceFilter !== "local" && (camerasData?.meta.stale ?? false)
              }
              camerasError={cameraSourceFilter === "local" ? null : camerasError}
              localCamerasError={
                cameraSourceFilter === "vegvesen" ? null : localCamerasError
              }
              selectedCameraId={selectedCamera?.id ?? null}
              onSelectCamera={handleSelectCamera}
              weatherEnabled={weatherEnabled}
              onToggleWeather={handleToggleWeather}
              weatherStations={weatherStations}
              weatherLoading={weatherLoading}
              weatherCacheStale={weatherData?.meta.stale ?? false}
              weatherError={weatherError}
              selectedWeatherStationId={selectedWeatherStation?.id ?? null}
              onSelectWeatherStation={handleSelectWeatherStation}
            />
          </div>
        </div>
      </div>

      {/* Diskret advarsel ved flisfeil */}
      {tileWarning && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto fixed left-1/2 top-20 z-20 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-lg border border-amber-500/40 bg-slate-900/95 px-3.5 py-2 text-xs text-amber-200 shadow-lg backdrop-blur"
        >
          <span>{tileWarning}</span>
          <button
            type="button"
            onClick={() => setTileWarning(null)}
            aria-label="Lukk advarsel"
            className="rounded px-1.5 py-0.5 text-amber-300 hover:bg-amber-500/20"
          >
            Lukk
          </button>
        </div>
      )}

      {/* Nedre venstre: tegnforklaring for aktive skred- og snølag */}
      <div className="pointer-events-none fixed bottom-3 left-3 z-10 sm:bottom-4 sm:left-4">
        <MapLegend
          activeLayers={viewState.layers}
          snowEnabled={snowEnabled}
          snowTheme={snowTheme}
        />
      </div>

      {/* Nedre midt: detaljpanel for valgt Regobs-observasjon, MET/Frost, vegværstasjon eller snøpunkt (kun ett om gangen) */}
      {selectedObservation ? (
        <div className="pointer-events-none fixed bottom-3 left-1/2 z-20 -translate-x-1/2 sm:bottom-4">
          <RegobsDetailPanel
            feature={selectedObservation}
            onClose={() => setSelectedObservation(null)}
          />
        </div>
      ) : hasWeatherPanel ? (
        <div className="pointer-events-none fixed bottom-3 left-1/2 z-20 -translate-x-1/2 sm:bottom-4">
          <WeatherDetailPanel
            forecast={weatherForecast}
            forecastLoading={forecastLoading}
            forecastError={forecastError}
            station={selectedStation}
            onRequestStationForecast={handleRequestStationForecast}
            onClose={clearWeatherSelection}
          />
        </div>
      ) : selectedWeatherStation ? (
        <div className="pointer-events-none fixed bottom-3 left-1/2 z-20 -translate-x-1/2 sm:bottom-4">
          <VegvesenWeatherDetailPanel
            station={selectedWeatherStation}
            refreshing={weatherLoading}
            onRefresh={handleRefreshWeather}
            onClose={() => setSelectedWeatherStation(null)}
          />
        </div>
      ) : snowEnabled && selectedSnowCoords ? (
        <div className="pointer-events-none fixed bottom-3 left-1/2 z-20 -translate-x-1/2 sm:bottom-4">
          <SnowPointDetailPanel
            coords={selectedSnowCoords}
            mode={snowMode}
            selectedDate={snowSelectedDate}
            data={snowPointData}
            loading={snowPointLoading}
            error={snowPointError}
            retryable={snowPointRetryable}
            onSelectDate={handleSelectSnowDate}
            onRetry={handleRetrySnowPoint}
            onClose={handleCloseSnowPanel}
          />
        </div>
      ) : null}

      <CameraModal
        camera={selectedCamera}
        siblingCameras={siblingCameras}
        nearbyWeather={nearbyWeather}
        refreshing={camerasLoading}
        onSelectCamera={handleSelectCamera}
        onRefresh={handleRefreshCameras}
        onClose={() => setSelectedCamera(null)}
      />

      {/* Nedre høyre: kildekreditering over/ved siden av MapLibre-kontroller */}
      <div
        aria-label="Kartkilder"
        className="pointer-events-auto fixed bottom-1 right-14 z-10 rounded bg-slate-900/75 px-2 py-0.5 text-[10px] text-slate-300 backdrop-blur"
      >
        Kart: ©{" "}
        <a
          href="https://www.kartverket.no"
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-slate-500 hover:text-sky-300"
        >
          Kartverket
        </a>
        {" · "}
        <a
          href="https://www.varsom.no"
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-slate-500 hover:text-sky-300"
        >
          NVE / Varsom
        </a>
        {" · "}
        <a
          href={SENORGE_PORTAL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-slate-500 hover:text-sky-300"
        >
          seNorge
        </a>
        {" · "}
        <a
          href="https://www.regobs.no"
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-slate-500 hover:text-sky-300"
        >
          Regobs
        </a>
        {" · "}
        <a
          href="https://www.met.no"
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-slate-500 hover:text-sky-300"
        >
          MET Norway
        </a>
        {" · "}
        <a
          href={VEGVESEN_TRAFIKK_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-slate-500 hover:text-sky-300"
        >
          Statens vegvesen
        </a>
      </div>
    </div>
  );
}
