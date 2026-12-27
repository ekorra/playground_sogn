"use client";

import { setGpsGrantedFlag } from "@/lib/preferences/last-position";
import {
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import maplibregl from "maplibre-gl";
import type { SelectPointOptions } from "@/hooks/usePointDetails";
import {
  GEOLOCATION_DEFAULT_ZOOM,
  GEOLOCATION_STALE_CHECK_INTERVAL_MS,
  GEOLOCATION_WATCH_OPTIONS,
  INITIAL_LOCATION_STATE,
  buildAccuracyCircleGeoJson,
  getLocationButtonMeta,
  getLocationStatusNotice,
  isGeolocationSecureContext,
  locationTrackerReducer,
  mapGeolocationErrorCode,
  normalizeGeolocationFix,
  shouldPauseUrlSync,
  type LocationTrackerAction,
  type LocationTrackerState,
} from "@/lib/geolocation/tracker";
import { getFirstPointOverlayLayerId } from "@/lib/map/layer-order";

const ACCURACY_SOURCE_ID = "my-location-accuracy-source";
const ACCURACY_FILL_LAYER_ID = "my-location-accuracy-fill";
const ACCURACY_LINE_LAYER_ID = "my-location-accuracy-line";

const EMPTY_SUBSCRIBE = () => () => {};

function getGeolocationSupportedSnapshot(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  if (typeof navigator.geolocation?.watchPosition !== "function") {
    return false;
  }
  return isGeolocationSecureContext({
    isSecureContext: window.isSecureContext,
    hostname: window.location.hostname,
  });
}

function getServerSupportedSnapshot(): boolean {
  return false;
}

/**
 * Skjuler posisjonsknappen dersom nettleseren mangler geolokasjon eller ikke
 * kjører i sikker kontekst (HTTPS / localhost).
 */
export function useGeolocationSupported(): boolean {
  return useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    getGeolocationSupportedSnapshot,
    getServerSupportedSnapshot,
  );
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function createLocationMarkerElements(): {
  readonly wrapper: HTMLDivElement;
  readonly button: HTMLButtonElement;
  readonly halo: HTMLSpanElement;
  readonly headingWrap: HTMLSpanElement;
  readonly dot: HTMLSpanElement;
} {
  // Ren ytre wrapper uten Tailwind v4 transform-klasser eller aria-label (AGENTS.md §8)
  const wrapper = document.createElement("div");

  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("data-testid", "my-location-marker");
  button.className =
    "ui-focus-ring relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-transparent";

  const halo = document.createElement("span");
  halo.setAttribute("aria-hidden", "true");
  halo.className =
    "pointer-events-none absolute h-9 w-9 rounded-full border border-ink/30 bg-ink/15 transition-opacity motion-reduce:transition-none";

  const headingWrap = document.createElement("span");
  headingWrap.setAttribute("aria-hidden", "true");
  headingWrap.setAttribute("data-testid", "my-location-heading");
  headingWrap.className =
    "pointer-events-none absolute inset-0 hidden items-center justify-center";
  const svgNs = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNs, "svg");
  svg.setAttribute("viewBox", "0 0 44 44");
  svg.setAttribute("width", "44");
  svg.setAttribute("height", "44");
  const arrow = document.createElementNS(svgNs, "path");
  arrow.setAttribute("d", "M22 3l5 9h-10z");
  arrow.setAttribute("fill", "#12242b");
  arrow.setAttribute("stroke", "#ffffff");
  arrow.setAttribute("stroke-width", "1.5");
  arrow.setAttribute("stroke-linejoin", "round");
  svg.appendChild(arrow);
  headingWrap.appendChild(svg);

  const dot = document.createElement("span");
  dot.setAttribute("aria-hidden", "true");
  dot.className =
    "pointer-events-none relative h-4 w-4 rounded-full border-[3px] border-surface bg-ink shadow-[0_1px_6px_rgba(18,36,43,0.45)] transition-opacity motion-reduce:transition-none";

  button.appendChild(halo);
  button.appendChild(headingWrap);
  button.appendChild(dot);
  wrapper.appendChild(button);

  return { wrapper, button, halo, headingWrap, dot };
}

function updateMarkerVisuals(
  elements: ReturnType<typeof createLocationMarkerElements>,
  state: LocationTrackerState,
  mapBearing: number,
): void {
  const isStale = state.status === "stale";
  const label = isStale
    ? `Min posisjon (${state.updatedLabel ?? "gammel posisjon"}) — trykk for vær, snø og skredvarsel`
    : "Min posisjon — trykk for vær, snø og skredvarsel";

  elements.button.setAttribute("aria-label", label);
  elements.button.setAttribute("data-location-stale", isStale ? "true" : "false");

  elements.halo.className = isStale
    ? "pointer-events-none absolute h-9 w-9 rounded-full border border-dashed border-ink/40 bg-ink/5 opacity-60 transition-opacity motion-reduce:transition-none"
    : "pointer-events-none absolute h-9 w-9 rounded-full border border-ink/30 bg-ink/15 transition-opacity motion-reduce:transition-none";

  elements.dot.className = isStale
    ? "pointer-events-none relative h-4 w-4 rounded-full border-[3px] border-surface bg-muted opacity-70 shadow-[0_1px_4px_rgba(18,36,43,0.3)] transition-opacity motion-reduce:transition-none"
    : "pointer-events-none relative h-4 w-4 rounded-full border-[3px] border-surface bg-ink shadow-[0_1px_6px_rgba(18,36,43,0.45)] transition-opacity motion-reduce:transition-none";

  if (state.showHeading && state.position?.headingDeg !== null && state.position) {
    const relativeDeg = ((state.position.headingDeg - mapBearing) % 360 + 360) % 360;
    elements.headingWrap.className =
      "pointer-events-none absolute inset-0 flex items-center justify-center";
    elements.headingWrap.style.transform = `rotate(${relativeDeg}deg)`;
    elements.button.setAttribute("data-location-heading", String(Math.round(state.position.headingDeg)));
  } else {
    elements.headingWrap.className =
      "pointer-events-none absolute inset-0 hidden items-center justify-center";
    elements.headingWrap.style.transform = "";
    elements.button.removeAttribute("data-location-heading");
  }
}

function removeAccuracyLayers(map: maplibregl.Map): void {
  if (map.getLayer(ACCURACY_LINE_LAYER_ID)) {
    map.removeLayer(ACCURACY_LINE_LAYER_ID);
  }
  if (map.getLayer(ACCURACY_FILL_LAYER_ID)) {
    map.removeLayer(ACCURACY_FILL_LAYER_ID);
  }
  if (map.getSource(ACCURACY_SOURCE_ID)) {
    map.removeSource(ACCURACY_SOURCE_ID);
  }
}

interface UseMyLocationParams {
  readonly mapRef: RefObject<maplibregl.Map | null>;
  readonly mapLoaded: boolean;
  readonly layerStackKey?: string;
  readonly onSelectPoint: (options: SelectPointOptions) => void;
  readonly onStopOrbitSweep: (commit: boolean) => void;
  readonly onUrlSyncPauseChange?: (paused: boolean) => void;
}

/**
 * Styrer «Min posisjon» (Spec 15, del B):
 * - Starter `watchPosition` først etter brukerklikk (aldri ved sidelasting).
 * - Stopper sporing når fanen skjules eller komponenten avmonteres.
 * - Stanser URL-oppdatering via `onUrlSyncPauseChange` mens kartet følger brukeren.
 * - Avbryter følging ved brukerdrevet draing (`event.originalEvent`), ikke ved `easeTo`.
 * - Tegner nøyaktighetssirkel og klikkbar posisjonsmarkør som åpner `PointCard`.
 */
export function useMyLocation({
  mapRef,
  mapLoaded,
  layerStackKey = "",
  onSelectPoint,
  onStopOrbitSweep,
  onUrlSyncPauseChange,
}: UseMyLocationParams) {
  const supported = useGeolocationSupported();
  const [state, setState] = useState<LocationTrackerState>(INITIAL_LOCATION_STATE);

  const stateRef = useRef<LocationTrackerState>(INITIAL_LOCATION_STATE);
  const watchIdRef = useRef<number | null>(null);
  const shouldZoomOnNextFixRef = useRef(false);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const markerElementsRef = useRef<ReturnType<typeof createLocationMarkerElements> | null>(null);
  const onSelectPointRef = useRef(onSelectPoint);
  const onStopOrbitSweepRef = useRef(onStopOrbitSweep);
  const onUrlSyncPauseChangeRef = useRef(onUrlSyncPauseChange);

  useEffect(() => {
    onSelectPointRef.current = onSelectPoint;
    onStopOrbitSweepRef.current = onStopOrbitSweep;
    onUrlSyncPauseChangeRef.current = onUrlSyncPauseChange;
  }, [onSelectPoint, onStopOrbitSweep, onUrlSyncPauseChange]);

  const stopWatch = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== "undefined") {
      navigator.geolocation?.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const clearMarker = useCallback(() => {
    if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
    markerElementsRef.current = null;
  }, []);

  const centerOnPosition = useCallback(
    (lat: number, lon: number, ensureZoom: boolean) => {
      const map = mapRef.current;
      if (!map) return;
      onStopOrbitSweepRef.current(false);
      map.easeTo({
        center: [lon, lat],
        ...(ensureZoom ? { zoom: Math.max(map.getZoom(), GEOLOCATION_DEFAULT_ZOOM) } : {}),
        duration: prefersReducedMotion() ? 0 : ensureZoom ? 450 : 300,
      });
    },
    [mapRef],
  );

  const dispatchAction = useCallback(
    (action: LocationTrackerAction): { prev: LocationTrackerState; next: LocationTrackerState } => {
      const prev = stateRef.current;
      const next = locationTrackerReducer(prev, action);
      if (next !== prev) {
        stateRef.current = next;
        onUrlSyncPauseChangeRef.current?.(shouldPauseUrlSync(next));
        setState(next);
      }
      return { prev, next };
    },
    [],
  );

  const startWatch = useCallback(() => {
    if (watchIdRef.current !== null) return;
    if (typeof document !== "undefined" && document.visibilityState === "hidden") {
      return;
    }
    if (
      typeof window === "undefined" ||
      typeof navigator === "undefined" ||
      typeof navigator.geolocation?.watchPosition !== "function"
    ) {
      dispatchAction({ type: "ERROR", code: "unsupported" });
      return;
    }
    if (
      !isGeolocationSecureContext({
        isSecureContext: window.isSecureContext,
        hostname: window.location.hostname,
      })
    ) {
      dispatchAction({ type: "ERROR", code: "insecure" });
      return;
    }

    const id = navigator.geolocation.watchPosition(
      (position) => {
        const now = Date.now();
        const fix = normalizeGeolocationFix(position.coords, position.timestamp, now);
        if (!fix) {
          dispatchAction({ type: "ERROR", code: "unavailable" });
          return;
        }
        setGpsGrantedFlag(true);
        const { next } = dispatchAction({ type: "POSITION", fix, now });
        if (
          next.followIntent &&
          (next.status === "following" ||
            (next.status === "stale" && shouldZoomOnNextFixRef.current))
        ) {
          const ensureZoom = shouldZoomOnNextFixRef.current;
          shouldZoomOnNextFixRef.current = false;
          centerOnPosition(fix.lat, fix.lon, ensureZoom);
        }
      },
      (error) => {
        const code = mapGeolocationErrorCode(error.code);
        if (error.code === 1) {
          setGpsGrantedFlag(false);
        }
        const { next } = dispatchAction({ type: "ERROR", code });
        if (!next.shouldWatch) {
          stopWatch();
        }
      },
      GEOLOCATION_WATCH_OPTIONS,
    );
    watchIdRef.current = id;
  }, [centerOnPosition, dispatchAction, stopWatch]);

  const handleToggle = useCallback(() => {
    const { prev, next } = dispatchAction({ type: "TOGGLE_BUTTON" });
    if (!next.shouldWatch) {
      shouldZoomOnNextFixRef.current = false;
      stopWatch();
      return;
    }
    if (prev.status === "off" || prev.status === "error") {
      shouldZoomOnNextFixRef.current = true;
    }
    if (
      next.followIntent &&
      next.position &&
      (prev.status === "visible" || (prev.status === "stale" && !prev.followIntent))
    ) {
      shouldZoomOnNextFixRef.current = false;
      centerOnPosition(next.position.lat, next.position.lon, true);
    }
    startWatch();
  }, [centerOnPosition, dispatchAction, startWatch, stopWatch]);

  const handleDismissNotice = useCallback(() => {
    stopWatch();
    shouldZoomOnNextFixRef.current = false;
    dispatchAction({ type: "TURN_OFF" });
  }, [dispatchAction, stopWatch]);

  const stopFollowing = useCallback(() => {
    if (!stateRef.current.followIntent) return;
    shouldZoomOnNextFixRef.current = false;
    dispatchAction({ type: "USER_DRAGGED" });
  }, [dispatchAction]);

  // Stopp watchPosition når fanen skjules; gjenoppta når den blir synlig.
  useEffect(() => {
    if (typeof document === "undefined") return;
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        stopWatch();
        return;
      }
      if (stateRef.current.shouldWatch) {
        dispatchAction({ type: "TICK", now: Date.now() });
        startWatch();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [dispatchAction, startWatch, stopWatch]);

  // Sjekk foreldelse (> 30 s) kun mens en fersk posisjon er aktiv.
  useEffect(() => {
    if (
      !state.position ||
      state.status === "off" ||
      state.status === "error" ||
      state.status === "stale"
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      dispatchAction({ type: "TICK", now: Date.now() });
    }, GEOLOCATION_STALE_CHECK_INTERVAL_MS);
    return () => {
      window.clearInterval(timer);
    };
  }, [dispatchAction, state.position, state.status]);

  // Skille brukerdrevet draing fra programmatisk easeTo/flyTo via event.originalEvent.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;

    const handleUserInteraction = (event: maplibregl.MapLibreEvent) => {
      const originalEvent = (
        event as maplibregl.MapLibreEvent & { originalEvent?: unknown }
      ).originalEvent;
      if (!originalEvent) return;
      if (typeof WheelEvent !== "undefined" && originalEvent instanceof WheelEvent) {
        return;
      }
      if (!stateRef.current.followIntent) return;
      shouldZoomOnNextFixRef.current = false;
      dispatchAction({ type: "USER_DRAGGED" });
    };

    const handleRotate = () => {
      if (markerElementsRef.current) {
        updateMarkerVisuals(markerElementsRef.current, stateRef.current, map.getBearing());
      }
    };

    map.on("movestart", handleUserInteraction);
    map.on("dragstart", handleUserInteraction);
    map.on("rotate", handleRotate);

    return () => {
      map.off("movestart", handleUserInteraction);
      map.off("dragstart", handleUserInteraction);
      map.off("rotate", handleRotate);
    };
  }, [dispatchAction, mapLoaded, mapRef]);

  // Synkroniser nøyaktighetssirkel (GeoJSON) og DOM-markør med MapLibre.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;

    const isStale = state.status === "stale";
    const geoJson = buildAccuracyCircleGeoJson(state.position, isStale);
    const data: Parameters<maplibregl.GeoJSONSource["setData"]>[0] = geoJson;

    const existingSource = map.getSource(ACCURACY_SOURCE_ID) as
      | maplibregl.GeoJSONSource
      | undefined;

    if (state.position) {
      if (!existingSource) {
        map.addSource(ACCURACY_SOURCE_ID, { type: "geojson", data });
      } else {
        existingSource.setData(data);
      }

      const beforeId = getFirstPointOverlayLayerId(map);
      if (!map.getLayer(ACCURACY_FILL_LAYER_ID)) {
        map.addLayer(
          {
            id: ACCURACY_FILL_LAYER_ID,
            type: "fill",
            source: ACCURACY_SOURCE_ID,
            paint: {
              "fill-color": "#12242b",
              "fill-opacity": isStale ? 0.06 : 0.14,
            },
          },
          beforeId,
        );
      } else {
        map.setPaintProperty(
          ACCURACY_FILL_LAYER_ID,
          "fill-opacity",
          isStale ? 0.06 : 0.14,
        );
        map.moveLayer(ACCURACY_FILL_LAYER_ID, beforeId);
      }

      if (!map.getLayer(ACCURACY_LINE_LAYER_ID)) {
        map.addLayer(
          {
            id: ACCURACY_LINE_LAYER_ID,
            type: "line",
            source: ACCURACY_SOURCE_ID,
            paint: {
              "line-color": "#12242b",
              "line-width": 1.5,
              "line-opacity": isStale ? 0.25 : 0.45,
            },
          },
          beforeId,
        );
      } else {
        map.setPaintProperty(
          ACCURACY_LINE_LAYER_ID,
          "line-opacity",
          isStale ? 0.25 : 0.45,
        );
        map.moveLayer(ACCURACY_LINE_LAYER_ID, beforeId);
      }

      if (!markerRef.current || !markerElementsRef.current) {
        const elements = createLocationMarkerElements();
        const stopProp = (event: Event) => {
          event.stopPropagation();
        };
        elements.button.addEventListener("pointerdown", stopProp);
        elements.button.addEventListener("mousedown", stopProp);
        elements.button.addEventListener("touchstart", stopProp, { passive: true });
        elements.button.addEventListener("click", (event) => {
          event.stopPropagation();
          const currentPos = stateRef.current.position;
          if (!currentPos) return;
          onSelectPointRef.current({
            lat: currentPos.lat,
            lon: currentPos.lon,
            label: "Min posisjon",
            altitude: null,
            spotId: null,
            flyTo: false,
          });
        });

        markerElementsRef.current = elements;
        markerRef.current = new maplibregl.Marker({ element: elements.wrapper })
          .setLngLat([state.position.lon, state.position.lat])
          .addTo(map);
      } else {
        markerRef.current.setLngLat([state.position.lon, state.position.lat]);
      }

      updateMarkerVisuals(markerElementsRef.current, state, map.getBearing());
    } else {
      if (existingSource) {
        existingSource.setData(data);
      }
      clearMarker();
    }
  }, [clearMarker, layerStackKey, mapLoaded, mapRef, state]);

  // Opprydding ved avmontering.
  useEffect(() => {
    const mapInstanceRef = mapRef;
    return () => {
      stopWatch();
      onUrlSyncPauseChangeRef.current?.(false);
      clearMarker();
      const map = mapInstanceRef.current;
      if (map) {
        try {
          removeAccuracyLayers(map);
        } catch {
          // Kartinstansen kan allerede være fjernet under unmount.
        }
      }
    };
  }, [clearMarker, mapRef, stopWatch]);

  const buttonMeta = useMemo(() => getLocationButtonMeta(state), [state]);
  const statusNotice = useMemo(() => getLocationStatusNotice(state), [state]);

  return {
    supported,
    status: state.status,
    followIntent: state.followIntent,
    position: state.position,
    buttonMeta,
    statusNotice,
    handleToggle,
    handleDismissNotice,
    stopFollowing,
  };
}
