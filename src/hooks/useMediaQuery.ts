"use client";

import { useCallback, useSyncExternalStore } from "react";

export const DESKTOP_MEDIA_QUERY = "(min-width: 1024px)";

/**
 * Leser et CSS media query via `useSyncExternalStore` uten dobbel render eller
 * hydreringsmismatch. `serverDefault` brukes under SSR og ved første hydrering.
 */
export function useMediaQuery(query: string, serverDefault = false): boolean {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
        return () => {};
      }
      const mediaQueryList = window.matchMedia(query);
      if (typeof mediaQueryList.addEventListener === "function") {
        mediaQueryList.addEventListener("change", onStoreChange);
        return () => mediaQueryList.removeEventListener("change", onStoreChange);
      }
      mediaQueryList.addListener(onStoreChange);
      return () => mediaQueryList.removeListener(onStoreChange);
    },
    [query],
  );

  const getSnapshot = useCallback(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return serverDefault;
    }
    return window.matchMedia(query).matches;
  }, [query, serverDefault]);

  const getServerSnapshot = useCallback(() => serverDefault, [serverDefault]);

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export const COARSE_POINTER_MEDIA_QUERY = "(pointer: coarse)";

/**
 * Spec 12: Desktop-skall fra 1024 px. Serververdien er `true` (web).
 */
export function useIsDesktop(): boolean {
  return useMediaQuery(DESKTOP_MEDIA_QUERY, true);
}

/**
 * Spec 12 / task-026: Sant for berøringsskjermer (`(pointer: coarse)`).
 * Serververdien er `false` slik at web-kontroller er standard ved SSR.
 */
export function useIsCoarsePointer(): boolean {
  return useMediaQuery(COARSE_POINTER_MEDIA_QUERY, false);
}
