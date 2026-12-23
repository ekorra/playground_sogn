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
import { AvalancheForecastCard } from "@/components/avalanche/AvalancheForecastCard";
import { RegobsDetailPanel } from "@/components/avalanche/RegobsDetailPanel";
import { RegobsLayerControls } from "@/components/avalanche/RegobsLayerControls";
import { LayerControlPanel } from "@/components/map/LayerControlPanel";
import { MapLegend } from "@/components/map/MapLegend";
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
  PointWeatherForecast,
  StationsApiResponse,
  WeatherStationObservation,
} from "@/types/weather";
import type {
  VegvesenCameraFeature,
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

interface SogndalMapProps {
  readonly topLeftExtra?: ReactNode;
}

function getFirstPointOverlayLayerId(map: maplibregl.Map): string | undefined {
  return getFirstRegobsLayerId(map) ?? getFirstVegvesenLayerId(map);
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
      OVERLAY_ORDER.map(overlayLayerId).find((id) => map.getLayer(id)) ??
      getFirstPointOverlayLayerId(map);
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
      // Sørg for at utløpssoner ligger under bratthet, og at punktlag (Regobs/Vegvesen) alltid ligger øverst
      const firstPointLayer = getFirstPointOverlayLayerId(map);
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
  const filteredCamerasRef = useRef<readonly VegvesenCameraFeature[]>([]);
  const filteredCamerasResponseRef = useRef<VegvesenCamerasResponse | null>(null);
  const selectedCameraIdRef = useRef<string | null>(null);

  const weatherEnabledRef = useRef(false);
  const weatherFeaturesRef = useRef<readonly VegvesenWeatherFeature[]>([]);
  const weatherResponseRef = useRef<VegvesenWeatherResponse | null>(null);
  const selectedWeatherStationIdRef = useRef<string | null>(null);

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

  // Vegvesen-lag starter avslått (lazy loading — ingen kall før brukeren slår dem på)
  const [camerasEnabled, setCamerasEnabled] = useState(false);
  const [camerasAvailableOnly, setCamerasAvailableOnly] = useState(false);
  const [camerasData, setCamerasData] = useState<VegvesenCamerasResponse | null>(null);
  const [camerasLoading, setCamerasLoading] = useState(false);
  const [camerasError, setCamerasError] = useState<string | null>(null);
  const [camerasRefreshTick, setCamerasRefreshTick] = useState(0);
  const [selectedCamera, setSelectedCamera] = useState<VegvesenCameraFeature | null>(null);

  const [weatherEnabled, setWeatherEnabled] = useState(false);
  const [weatherData, setWeatherData] = useState<VegvesenWeatherResponse | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [weatherRefreshTick, setWeatherRefreshTick] = useState(0);
  const [selectedWeatherStation, setSelectedWeatherStation] =
    useState<VegvesenWeatherFeature | null>(null);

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

  const filteredCamerasData = useMemo<VegvesenCamerasResponse | null>(() => {
    if (!camerasData) return null;
    if (!camerasAvailableOnly) return camerasData;
    const features = camerasData.features.filter(
      (feature) => feature.properties.status === "available",
    );
    return {
      ...camerasData,
      features,
      meta: {
        ...camerasData.meta,
        availableOnly: true,
        totalCount: camerasData.meta.totalCount,
      },
    };
  }, [camerasData, camerasAvailableOnly]);

  const siblingCameras = useMemo<readonly VegvesenCameraFeature[]>(() => {
    if (!selectedCamera || !camerasData) return [];
    const targetPrefix = getCameraSitePrefix(selectedCamera.id);
    const targetLat = selectedCamera.properties.lat.toFixed(4);
    const targetLon = selectedCamera.properties.lon.toFixed(4);

    return camerasData.features.filter((feature) => {
      const sameSpot =
        feature.properties.lat.toFixed(4) === targetLat &&
        feature.properties.lon.toFixed(4) === targetLon;
      if (sameSpot) return true;
      if (!targetPrefix) return false;
      return getCameraSitePrefix(feature.id) === targetPrefix;
    });
  }, [selectedCamera, camerasData]);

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
    filteredCamerasResponseRef.current = filteredCamerasData;
    filteredCamerasRef.current = filteredCamerasData?.features ?? [];
    selectedCameraIdRef.current = selectedCamera?.id ?? null;
  }, [camerasEnabled, filteredCamerasData, selectedCamera]);

  useEffect(() => {
    weatherEnabledRef.current = weatherEnabled;
    weatherResponseRef.current = weatherData;
    weatherFeaturesRef.current = weatherData?.features ?? [];
    selectedWeatherStationIdRef.current = selectedWeatherStation?.id ?? null;
  }, [weatherEnabled, weatherData, selectedWeatherStation]);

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

  const handleSelectObservation = useCallback(
    (feature: RegobsObservationFeature) => {
      clearWeatherSelection();
      setSelectedCamera(null);
      setSelectedWeatherStation(null);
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
    (feature: VegvesenCameraFeature) => {
      clearWeatherSelection();
      setSelectedObservation(null);
      setSelectedWeatherStation(null);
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
          filteredCamerasResponseRef.current,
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

    const handleMapClick = (event: maplibregl.MapMouseEvent) => {
      const interactiveLayers = [
        REGOBS_POINT_LAYER_ID,
        REGOBS_CLUSTER_LAYER_ID,
        VEGVESEN_CAMERAS_POINT_LAYER_ID,
        VEGVESEN_CAMERAS_CLUSTER_LAYER_ID,
        VEGVESEN_CAMERAS_ICON_LAYER_ID,
        VEGVESEN_WEATHER_POINT_LAYER_ID,
        VEGVESEN_WEATHER_CLUSTER_LAYER_ID,
      ].filter((id) => Boolean(map.getLayer(id)));

      if (interactiveLayers.length > 0) {
        const hitFeatures = map.queryRenderedFeatures(event.point, {
          layers: interactiveLayers,
        });
        if (hitFeatures.length > 0) {
          return;
        }
      }

      fetchWeatherForPointRef.current({
        lat: event.lngLat.lat,
        lon: event.lngLat.lng,
      });
    };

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
  }, [handleSelectObservation, handleSelectCamera, handleSelectWeatherStation]);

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
        "cursor-pointer rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold shadow-lg transition hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300",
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
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        handleSelectStation(station);
      });

      const marker = new maplibregl.Marker({ element: button })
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
    setCamerasLoading(true);
    setCamerasError(null);

    fetch("/api/vegvesen/cameras", {
      signal: controller.signal,
      cache: camerasRefreshTick > 0 ? "no-store" : "default",
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const json = (await response.json()) as VegvesenCamerasResponse;
        setCamerasData(json);
        setSelectedCamera((current) =>
          current ? (json.features.find((item) => item.id === current.id) ?? current) : null,
        );
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setCamerasError("Kunne ikke hente vegkameraer fra Statens vegvesen akkurat nå.");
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
      filteredCamerasData,
      camerasEnabled,
      selectedCamera?.id ?? null,
    );
  }, [filteredCamerasData, camerasEnabled, selectedCamera]);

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

  const totalRegobsCount = regobsData?.meta.totalCount ?? 0;
  const filteredRegobsCount = filteredRegobsData?.features.length ?? 0;
  const hasWeatherPanel = Boolean(
    selectedStation || weatherForecast || forecastLoading || forecastError,
  );
  const visibleCameras = filteredCamerasData?.features ?? [];
  const totalCameraCount = camerasData?.meta.totalCount ?? 0;
  const staleCameraCount = camerasData?.meta.staleCount ?? 0;
  const unavailableCameraCount = camerasData?.meta.unavailableCount ?? 0;
  const weatherStations = weatherData?.features ?? [];

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-slate-950">
      <div
        ref={containerRef}
        data-testid="map-container"
        className="h-full w-full"
        aria-label="Interaktivt kart over Sogndal"
      />

      {/* Øvre overlay: venstre stabel (tittel, hurtigvalg skisteder, Varsom-varsel, AuthStatus) og høyre stabel (kartlag, Regobs) */}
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
              availableOnly={camerasAvailableOnly}
              onChangeAvailableOnly={setCamerasAvailableOnly}
              cameras={visibleCameras}
              totalCameraCount={totalCameraCount}
              staleCameraCount={staleCameraCount}
              unavailableCameraCount={unavailableCameraCount}
              camerasLoading={camerasLoading}
              camerasCacheStale={camerasData?.meta.stale ?? false}
              camerasError={camerasError}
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

      {/* Nedre venstre: tegnforklaring for aktive skredlag */}
      <div className="pointer-events-none fixed bottom-3 left-3 z-10 sm:bottom-4 sm:left-4">
        <MapLegend activeLayers={viewState.layers} />
      </div>

      {/* Nedre midt: detaljpanel for valgt Regobs-observasjon, MET/Frost eller vegværstasjon (kun ett om gangen) */}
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
