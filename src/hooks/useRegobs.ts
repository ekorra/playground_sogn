"use client";

import {
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type maplibregl from "maplibre-gl";
import { REGOBS_DEFAULT_DAYS } from "@/config/avalanche";
import {
  REGOBS_SOURCE_ID,
  syncRegobsMapLayer,
} from "@/lib/avalanche/regobs-map-layer";
import type {
  RegobsCategoryFilter,
  RegobsObservationFeature,
  RegobsObservationsResponse,
} from "@/types/avalanche";
import { resolveSelectedEntity, type MapSelection } from "@/types/selection";

export interface RegobsMapRefs {
  readonly regobsEnabledRef: RefObject<boolean>;
  readonly filteredRegobsRef: RefObject<RegobsObservationsResponse | null>;
  readonly filteredFeaturesRef: RefObject<readonly RegobsObservationFeature[]>;
  readonly selectedRegIdRef: RefObject<number | null>;
}

interface UseRegobsParams {
  readonly mapRef: RefObject<maplibregl.Map | null>;
  readonly styleLoadedRef: RefObject<boolean>;
  readonly enabled: boolean;
  readonly onToggleEnabled: () => void;
  readonly selection: MapSelection;
  readonly onSelectObservationId: (regId: number) => void;
  readonly onClearObservationSelection: () => void;
}

const getObservationId = (feature: RegobsObservationFeature) => feature.properties.regId;

/**
 * Styrer lazy henting, filtrering, kartlagssynkronisering og valg av
 * Regobs-observasjoner.
 */
export function useRegobs({
  mapRef,
  styleLoadedRef,
  enabled,
  onToggleEnabled,
  selection,
  onSelectObservationId,
  onClearObservationSelection,
}: UseRegobsParams) {
  const filteredFeaturesRef = useRef<readonly RegobsObservationFeature[]>([]);
  const regobsEnabledRef = useRef(false);
  const filteredRegobsRef = useRef<RegobsObservationsResponse | null>(null);
  const selectedRegIdRef = useRef<number | null>(null);

  const [regobsDays, setRegobsDays] = useState<number>(REGOBS_DEFAULT_DAYS);
  const [regobsCategory, setRegobsCategory] = useState<RegobsCategoryFilter>("all");
  const [regobsData, setRegobsData] = useState<RegobsObservationsResponse | null>(null);
  const [regobsLoading, setRegobsLoading] = useState(false);
  const [regobsError, setRegobsError] = useState<string | null>(null);
  const [lastSelected, setLastSelected] = useState<RegobsObservationFeature | null>(null);

  const selectedRegId = selection.kind === "observation" ? selection.regId : null;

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

  const selectedObservation = useMemo(
    () =>
      resolveSelectedEntity(
        selectedRegId,
        regobsData?.features ?? [],
        getObservationId,
        lastSelected,
      ),
    [selectedRegId, regobsData, lastSelected],
  );

  useEffect(() => {
    if (selectedObservation) {
      setLastSelected((prev) =>
        prev === selectedObservation ? prev : selectedObservation,
      );
    } else if (selectedRegId === null) {
      setLastSelected((prev) => (prev === null ? prev : null));
    }
  }, [selectedObservation, selectedRegId]);

  useEffect(() => {
    regobsEnabledRef.current = enabled;
    filteredRegobsRef.current = filteredRegobsData;
    filteredFeaturesRef.current = filteredRegobsData?.features ?? [];
    selectedRegIdRef.current = selectedObservation?.properties.regId ?? null;
  }, [enabled, filteredRegobsData, selectedObservation]);

  useEffect(() => {
    if (!enabled) {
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
  }, [enabled, regobsDays]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;
    if (!enabled && !map.getSource(REGOBS_SOURCE_ID)) return;

    syncRegobsMapLayer(
      map,
      filteredRegobsData,
      enabled,
      selectedObservation?.properties.regId ?? null,
    );
  }, [mapRef, styleLoadedRef, filteredRegobsData, enabled, selectedObservation]);

  const handleSelectObservation = useCallback(
    (feature: RegobsObservationFeature) => {
      setLastSelected(feature);
      onSelectObservationId(feature.properties.regId);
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
    [mapRef, onSelectObservationId],
  );

  const handleToggleRegobs = useCallback(() => {
    if (enabled) {
      onClearObservationSelection();
    }
    onToggleEnabled();
  }, [enabled, onClearObservationSelection, onToggleEnabled]);

  const handleChangeRegobsDays = useCallback(
    (days: number) => {
      setRegobsDays(days);
      onClearObservationSelection();
    },
    [onClearObservationSelection],
  );

  /** Brukes ved oppstart for å hydrere lagrede preferanser. */
  const applyRegobsPreferences = useCallback(
    (prefs: { readonly days: number; readonly category: RegobsCategoryFilter }) => {
      setRegobsDays(prefs.days);
      setRegobsCategory(prefs.category);
    },
    [],
  );

  const regobsMapRefs = useMemo<RegobsMapRefs>(
    () => ({
      regobsEnabledRef,
      filteredRegobsRef,
      filteredFeaturesRef,
      selectedRegIdRef,
    }),
    [],
  );

  return {
    regobsDays,
    regobsCategory,
    setRegobsCategory,
    applyRegobsPreferences,
    regobsData,
    filteredRegobsData,
    regobsLoading,
    regobsError,
    selectedObservation,
    totalRegobsCount: regobsData?.meta.totalCount ?? 0,
    filteredRegobsCount: filteredRegobsData?.features.length ?? 0,
    regobsMapRefs,
    handleToggleRegobs,
    handleChangeRegobsDays,
    handleSelectObservation,
  };
}
