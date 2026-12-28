"use client";

import { type RefObject, useCallback, useEffect, useRef } from "react";
import {
  DEFAULT_MAP_THEME,
  FEATURE_LAYER_ORDER,
  resolveMapTheme,
  type MapThemeId,
  type MapViewState,
} from "@/lib/map-url";
import { evaluateSnowAutoEnable } from "@/lib/snow/snow-ui";

interface UseSnowAutoEnableParams {
  readonly snowEnabled: boolean;
  readonly stateRef: RefObject<MapViewState>;
  readonly updateState: (updater: (prev: MapViewState) => MapViewState) => void;
  readonly setTheme: (theme: MapThemeId) => void;
}

/**
 * Slår på snølaget ved første besøk i temaet «Snø», med unntak av når URL-en
 * eksplisitt åpnet `tema=sno` uten `snow` i `layers`. Slår brukeren laget av,
 * blir det aldri slått på igjen ved senere temabytter i økten.
 */
export function useSnowAutoEnable({
  snowEnabled,
  stateRef,
  updateState,
  setTheme,
}: UseSnowAutoEnableParams) {
  const handledRef = useRef(false);
  const prevSnowEnabledRef = useRef(false);

  useEffect(() => {
    if (prevSnowEnabledRef.current && !snowEnabled) {
      handledRef.current = true;
    }
    prevSnowEnabledRef.current = snowEnabled;
  }, [snowEnabled]);

  const recordInitialUrl = useCallback((initial: MapViewState, themeFromUrl: boolean) => {
    const decision = evaluateSnowAutoEnable({
      event: "initial-url",
      // Et lagret Snø-tema er ikke et valg om å ha laget av, så kun URL-ens tema teller.
      nextTheme: themeFromUrl ? resolveMapTheme(initial) : DEFAULT_MAP_THEME,
      snowEnabled: initial.featureLayers.includes("snow"),
      alreadyHandled: handledRef.current,
    });
    handledRef.current = decision.nextHandled;
  }, []);

  const handleSetTheme = useCallback(
    (nextTheme: MapThemeId) => {
      const decision = evaluateSnowAutoEnable({
        event: "theme-change",
        nextTheme,
        snowEnabled: stateRef.current.featureLayers.includes("snow"),
        alreadyHandled: handledRef.current,
      });
      handledRef.current = decision.nextHandled;
      if (decision.shouldEnable) {
        updateState((prev) => ({
          ...prev,
          theme: nextTheme === "avalanche" ? undefined : nextTheme,
          featureLayers: FEATURE_LAYER_ORDER.filter(
            (id) => id === "snow" || prev.featureLayers.includes(id),
          ),
        }));
        return;
      }
      setTheme(nextTheme);
    },
    [stateRef, updateState, setTheme],
  );

  const markSnowToggledOff = useCallback(() => {
    handledRef.current = true;
  }, []);

  return { recordInitialUrl, handleSetTheme, markSnowToggledOff };
}
