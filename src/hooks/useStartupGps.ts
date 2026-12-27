"use client";

import { type RefObject, useEffect } from "react";
import type maplibregl from "maplibre-gl";
import {
  STARTUP_GPS_MAX_AGE_MS,
  STARTUP_GPS_MIN_ZOOM,
  STARTUP_GPS_TIMEOUT_MS,
  isGpsPermissionAlreadyGranted,
  loadLastMapPosition,
  shouldApplyStartupGpsFix,
} from "@/lib/preferences/last-position";

interface UseStartupGpsParams {
  readonly mapRef: RefObject<maplibregl.Map | null>;
  /** `true` når kartet er lastet og klart for kamerabevegelse. */
  readonly mapLoaded: boolean;
  /** `true` når URL-en hadde eksplisitt `lat`/`lng`/`z` ved oppstart. */
  readonly urlHadPositionRef: RefObject<boolean>;
  /** Settes til `true` når brukeren selv har panorert/zoomet kartet. */
  readonly userInteractedRef: RefObject<boolean>;
  readonly onUrlSyncPauseChange: (paused: boolean) => void;
}

/**
 * Mobil (`(pointer: coarse)`): én stille `getCurrentPosition` ved oppstart, kun når
 * GPS-tillatelse allerede er gitt (aldri uoppfordret popup, `AGENTS.md §6`).
 * Flytter kartet bare hvis GPS avviker > 500 m fra sist viste posisjon og brukeren
 * ikke allerede har flyttet kartet. Skriver aldri posisjon til URL.
 */
export function useStartupGps({
  mapRef,
  mapLoaded,
  urlHadPositionRef,
  userInteractedRef,
  onUrlSyncPauseChange,
}: UseStartupGpsParams): void {
  useEffect(() => {
    if (!mapLoaded) return;
    if (typeof window === "undefined" || typeof navigator === "undefined") return;
    if (!window.matchMedia("(pointer: coarse)").matches) return;
    if (urlHadPositionRef.current) return;
    if (typeof navigator.geolocation?.getCurrentPosition !== "function") return;

    let cancelled = false;
    const lastPosition = loadLastMapPosition();

    void isGpsPermissionAlreadyGranted().then((granted) => {
      if (!granted || cancelled || userInteractedRef.current) return;
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const map = mapRef.current;
          if (!map) return;
          const gpsLat = position.coords.latitude;
          const gpsLng = position.coords.longitude;
          if (
            !shouldApplyStartupGpsFix({
              cancelled,
              userInteracted: userInteractedRef.current,
              lastPosition,
              gpsLat,
              gpsLng,
            })
          ) {
            return;
          }
          const zoom = Math.max(map.getZoom(), STARTUP_GPS_MIN_ZOOM);
          const reduceMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
          ).matches;
          // Pauser URL-synk slik at brukerposisjon ikke skrives til URL.
          onUrlSyncPauseChange(true);
          map.once("moveend", () => onUrlSyncPauseChange(false));
          if (reduceMotion) {
            map.jumpTo({ center: [gpsLng, gpsLat], zoom });
          } else {
            map.flyTo({ center: [gpsLng, gpsLat], zoom, essential: false });
          }
        },
        () => {
          // Stille feil: ingen UI, ingen popup.
        },
        {
          enableHighAccuracy: false,
          timeout: STARTUP_GPS_TIMEOUT_MS,
          maximumAge: STARTUP_GPS_MAX_AGE_MS,
        },
      );
    });

    return () => {
      cancelled = true;
    };
  }, [mapLoaded, mapRef, urlHadPositionRef, userInteractedRef, onUrlSyncPauseChange]);
}
