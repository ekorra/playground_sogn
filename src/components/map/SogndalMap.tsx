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
import { SOGNDAL_CENTER } from "@/config/sogndal";
import {
  REGOBS_SOURCE_ID,
  bindRegobsMapInteractions,
  getFirstRegobsLayerId,
  syncRegobsMapLayer,
} from "@/lib/avalanche/regobs-map-layer";
import {
  DEFAULT_MAP_VIEW_STATE,
  parseMapStateFromSearchParams,
  serializeMapStateToSearchParams,
  type MapViewState,
} from "@/lib/map-url";
import { AvalancheForecastCard } from "@/components/avalanche/AvalancheForecastCard";
import { RegobsDetailPanel } from "@/components/avalanche/RegobsDetailPanel";
import { RegobsLayerControls } from "@/components/avalanche/RegobsLayerControls";
import { LayerControlPanel } from "@/components/map/LayerControlPanel";
import { MapLegend } from "@/components/map/MapLegend";
import type {
  RegobsCategoryFilter,
  RegobsObservationFeature,
  RegobsObservationsResponse,
} from "@/types/avalanche";

const basemapLayerId = (id: BasemapId) => `basemap-${id}-layer`;
const basemapSourceId = (id: BasemapId) => `basemap-${id}-source`;
const overlayLayerId = (id: OverlayLayerId) => `overlay-${id}-layer`;
const overlaySourceId = (id: OverlayLayerId) => `overlay-${id}-source`;

interface SogndalMapProps {
  readonly topLeftExtra?: ReactNode;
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
      getFirstRegobsLayerId(map);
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
      // Sørg for at utløpssoner ligger under bratthet, og at Regobs-punkter alltid ligger øverst
      const firstRegobsLayer = getFirstRegobsLayerId(map);
      const beforeId =
        id === "runout"
          ? map.getLayer(overlayLayerId("steepness"))
            ? overlayLayerId("steepness")
            : firstRegobsLayer
          : firstRegobsLayer;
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

  useEffect(() => {
    stateRef.current = viewState;
  }, [viewState]);

  useEffect(() => {
    regobsEnabledRef.current = regobsEnabled;
    filteredRegobsRef.current = filteredRegobsData;
    filteredFeaturesRef.current = filteredRegobsData?.features ?? [];
    selectedRegIdRef.current = selectedObservation?.properties.regId ?? null;
  }, [regobsEnabled, filteredRegobsData, selectedObservation]);

  const handleSelectObservation = useCallback((feature: RegobsObservationFeature) => {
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
  }, []);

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
      unbindRegobs = bindRegobsMapInteractions(
        map,
        () => filteredFeaturesRef.current,
        handleSelectObservation,
      );
    });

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
      unbindRegobs?.();
      styleLoadedRef.current = false;
      map.remove();
      mapRef.current = null;
    };
  }, [handleSelectObservation]);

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

  const totalRegobsCount = regobsData?.meta.totalCount ?? 0;
  const filteredRegobsCount = filteredRegobsData?.features.length ?? 0;

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-slate-950">
      <div
        ref={containerRef}
        data-testid="map-container"
        className="h-full w-full"
        aria-label="Interaktivt kart over Sogndal"
      />

      {/* Øvre overlay: venstre stabel (tittel, Varsom-varsel, AuthStatus) og høyre stabel (kartlag, Regobs) */}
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

      {/* Nedre midt: detaljpanel for valgt Regobs-observasjon */}
      {selectedObservation && (
        <div className="pointer-events-none fixed bottom-3 left-1/2 z-20 -translate-x-1/2 sm:bottom-4">
          <RegobsDetailPanel
            feature={selectedObservation}
            onClose={() => setSelectedObservation(null)}
          />
        </div>
      )}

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
      </div>
    </div>
  );
}
