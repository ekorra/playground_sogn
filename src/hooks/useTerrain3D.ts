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
import type { BasemapId } from "@/config/map-layers";
import {
  TERRAIN_DEFAULT_EXAGGERATION,
  TERRAIN_HILLSHADE_LAYER_ID,
  TERRAIN_ORBIT_DEGREES_PER_SECOND,
  type NavigationDragMode,
  type TerrainExaggeration,
} from "@/config/terrain";
import { useIsCoarsePointer } from "@/hooks/useMediaQuery";
import { mapKeyEventToCameraAction } from "@/lib/map/keyboard-3d";
import { getFirstAboveHillshadeLayerId } from "@/lib/map/layer-order";
import { bindOrbitDrag } from "@/lib/map/orbit-drag";
import {
  clampPitch,
  computeNext3DEntryPitch,
  normalizeBearing,
  syncTerrain3D,
} from "@/lib/map/terrain-3d";
import type { MapViewState } from "@/lib/map-url";

export interface TerrainMapRefs {
  readonly hillshadeEnabledRef: RefObject<boolean>;
  readonly highResTerrainRef: RefObject<boolean>;
  readonly terrainExaggerationRef: RefObject<TerrainExaggeration>;
  readonly orbitPlayingRef: RefObject<boolean>;
  readonly isContinuousCameraMotionRef: RefObject<boolean>;
  readonly suppressNextMapClickRef: RefObject<boolean>;
  readonly orbitSuppressTimerRef: RefObject<number | null>;
  readonly stopOrbitSweepRef: RefObject<(commit: boolean) => void>;
}

interface UseTerrain3DParams {
  readonly mapRef: RefObject<maplibregl.Map | null>;
  readonly styleLoadedRef: RefObject<boolean>;
  readonly stateRef: RefObject<MapViewState>;
  readonly terrain3d: boolean;
  readonly hillshadeEnabled: boolean;
  /** Skarpere terreng og himmel (Spec 27). */
  readonly highResTerrain: boolean;
  readonly onToggleHillshade: () => void;
  readonly basemap: BasemapId;
  readonly updateState: (updater: (prev: MapViewState) => MapViewState) => void;
  readonly commitCameraRef: RefObject<(map: maplibregl.Map) => void>;
}

/**
 * Styrer 3D-terreng, terrengskygge, dra-modus (Panorer / Roter & vipp),
 * 360°-sveip, vinkel/kompass og tastaturnavigasjon.
 */
export function useTerrain3D({
  mapRef,
  styleLoadedRef,
  stateRef,
  terrain3d,
  hillshadeEnabled,
  highResTerrain,
  onToggleHillshade,
  basemap,
  updateState,
  commitCameraRef,
}: UseTerrain3DParams) {
  const isCoarsePointer = useIsCoarsePointer();
  const [terrainExaggeration, setTerrainExaggeration] = useState<TerrainExaggeration>(
    TERRAIN_DEFAULT_EXAGGERATION,
  );
  const [dragMode, setDragMode] = useState<NavigationDragMode>("pan");
  const [isOrbitDragging, setIsOrbitDragging] = useState(false);
  const [orbitPlaying, setOrbitPlaying] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [livePitch, setLivePitch] = useState(0);
  const [liveBearing, setLiveBearing] = useState(0);

  const hillshadeEnabledRef = useRef(hillshadeEnabled);
  const highResTerrainRef = useRef(highResTerrain);
  const terrainExaggerationRef = useRef<TerrainExaggeration>(
    TERRAIN_DEFAULT_EXAGGERATION,
  );
  const dragModeRef = useRef<NavigationDragMode>("pan");
  const isCoarsePointerRef = useRef(isCoarsePointer);
  const orbitPlayingRef = useRef(false);
  const orbitRafRef = useRef<number | null>(null);
  const orbitLastTimestampRef = useRef<number | null>(null);
  const isContinuousCameraMotionRef = useRef(false);
  const suppressNextMapClickRef = useRef(false);
  const orbitSuppressTimerRef = useRef<number | null>(null);
  const livePitchRef = useRef(0);
  const liveBearingRef = useRef(0);

  useEffect(() => {
    hillshadeEnabledRef.current = hillshadeEnabled;
    highResTerrainRef.current = highResTerrain;
    terrainExaggerationRef.current = terrainExaggeration;
    dragModeRef.current = dragMode;
    isCoarsePointerRef.current = isCoarsePointer;
  }, [hillshadeEnabled, highResTerrain, terrainExaggeration, dragMode, isCoarsePointer]);

  /** Brukes ved oppstart for å hydrere lagrede preferanser (oppdaterer state og ref). */
  const applyTerrainPreferences = useCallback(
    (prefs: { readonly exaggeration: TerrainExaggeration }) => {
      terrainExaggerationRef.current = prefs.exaggeration;
      setTerrainExaggeration(prefs.exaggeration);
    },
    [],
  );

  const updateLiveAngles = useCallback((pitch: number, bearing: number) => {
    const roundedPitch = Math.round(clampPitch(pitch));
    const roundedBearing = normalizeBearing(Math.round(normalizeBearing(bearing)));
    if (livePitchRef.current !== roundedPitch) {
      livePitchRef.current = roundedPitch;
      setLivePitch(roundedPitch);
    }
    if (liveBearingRef.current !== roundedBearing) {
      liveBearingRef.current = roundedBearing;
      setLiveBearing(roundedBearing);
    }
  }, []);

  const stopOrbitSweep = useCallback(
    (commit: boolean) => {
      const wasPlaying = orbitPlayingRef.current;
      if (orbitRafRef.current !== null) {
        window.cancelAnimationFrame(orbitRafRef.current);
        orbitRafRef.current = null;
      }
      orbitLastTimestampRef.current = null;
      if (!wasPlaying) return;
      orbitPlayingRef.current = false;
      isContinuousCameraMotionRef.current = false;
      setOrbitPlaying(false);
      if (commit && mapRef.current) {
        commitCameraRef.current(mapRef.current);
      }
    },
    [mapRef, commitCameraRef],
  );

  const stopOrbitSweepRef = useRef(stopOrbitSweep);
  useEffect(() => {
    stopOrbitSweepRef.current = stopOrbitSweep;
  }, [stopOrbitSweep]);

  useEffect(() => {
    return () => {
      stopOrbitSweepRef.current(false);
      if (orbitSuppressTimerRef.current !== null) {
        window.clearTimeout(orbitSuppressTimerRef.current);
        orbitSuppressTimerRef.current = null;
      }
    };
  }, []);

  const handleToggleTerrain3D = useCallback(() => {
    stopOrbitSweep(false);
    const map = mapRef.current;

    if (stateRef.current.terrain3d) {
      setDragMode("pan");
      setHelpOpen(false);
      updateState((prev) => ({
        ...prev,
        terrain3d: false,
        pitch: 0,
        bearing: 0,
      }));
      if (map && styleLoadedRef.current) {
        syncTerrain3D(map, {
          enabled: false,
          exaggeration: terrainExaggerationRef.current,
          hillshadeEnabled: hillshadeEnabledRef.current,
          highRes: highResTerrainRef.current,
          beforeHillshadeLayerId: getFirstAboveHillshadeLayerId(map),
        });
      }
      map?.easeTo({ pitch: 0, bearing: 0, duration: 400 });
      return;
    }

    const targetPitch = computeNext3DEntryPitch(
      map ? map.getPitch() : stateRef.current.pitch,
    );
    updateState((prev) => ({
      ...prev,
      terrain3d: true,
      pitch: targetPitch,
    }));
    if (map && styleLoadedRef.current) {
      syncTerrain3D(map, {
        enabled: true,
        exaggeration: terrainExaggerationRef.current,
        hillshadeEnabled: hillshadeEnabledRef.current,
          highRes: highResTerrainRef.current,
        beforeHillshadeLayerId: getFirstAboveHillshadeLayerId(map),
      });
    }
    map?.easeTo({ pitch: targetPitch, duration: 500 });
  }, [mapRef, styleLoadedRef, stateRef, stopOrbitSweep, updateState]);

  const handleToggleHillshade = useCallback(() => {
    onToggleHillshade();
  }, [onToggleHillshade]);

  const handleChangeDragMode = useCallback(
    (mode: NavigationDragMode) => {
      if (isCoarsePointer && mode === "orbit") {
        setDragMode("pan");
        return;
      }
      setDragMode(mode);
    },
    [isCoarsePointer],
  );

  const handleChangePitch = useCallback(
    (nextPitch: number) => {
      stopOrbitSweep(false);
      const clamped = clampPitch(nextPitch);
      const rounded = Math.round(clamped);
      if (livePitchRef.current !== rounded) {
        livePitchRef.current = rounded;
        setLivePitch(rounded);
      }
      mapRef.current?.easeTo({ pitch: clamped, duration: 150 });
    },
    [mapRef, stopOrbitSweep],
  );

  const handleSelectPitchPreset = useCallback(
    (presetPitch: number) => {
      stopOrbitSweep(false);
      const clamped = clampPitch(presetPitch);
      mapRef.current?.easeTo({ pitch: clamped, duration: 350 });
    },
    [mapRef, stopOrbitSweep],
  );

  const handleRotateBy = useCallback(
    (deltaDeg: number) => {
      stopOrbitSweep(false);
      const map = mapRef.current;
      if (!map) return;
      map.easeTo({
        bearing: normalizeBearing(map.getBearing() + deltaDeg),
        duration: 250,
      });
    },
    [mapRef, stopOrbitSweep],
  );

  const handleResetNorth = useCallback(() => {
    stopOrbitSweep(false);
    mapRef.current?.easeTo({ bearing: 0, duration: 300 });
  }, [mapRef, stopOrbitSweep]);

  const handleToggleOrbitPlaying = useCallback(() => {
    if (orbitPlayingRef.current) {
      stopOrbitSweep(true);
      return;
    }
    if (!stateRef.current.terrain3d) return;
    orbitPlayingRef.current = true;
    setOrbitPlaying(true);
  }, [stateRef, stopOrbitSweep]);

  const handleToggleHelp = useCallback(() => {
    setHelpOpen((prev) => !prev);
  }, []);

  const handleCloseHelp = useCallback(() => {
    setHelpOpen(false);
  }, []);

  // Synkroniser 3D-terreng og valgfri terrengskygge (lazy-lasting i 2D)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;
    if (
      !terrain3d &&
      !hillshadeEnabled &&
      !map.getTerrain?.() &&
      !map.getLayer(TERRAIN_HILLSHADE_LAYER_ID)
    ) {
      return;
    }

    syncTerrain3D(map, {
      enabled: terrain3d,
      exaggeration: terrainExaggeration,
      hillshadeEnabled,
      highRes: highResTerrain,
      beforeHillshadeLayerId: getFirstAboveHillshadeLayerId(map),
    });
  }, [mapRef, styleLoadedRef, terrain3d, basemap, terrainExaggeration, hillshadeEnabled, highResTerrain]);

  // 360°-sveip rundt dagens kartsentrum i 3D-modus (uten URL-spam per frame)
  useEffect(() => {
    if (!orbitPlaying || !terrain3d) {
      return;
    }
    const map = mapRef.current;
    if (!map) {
      orbitPlayingRef.current = false;
      setOrbitPlaying(false);
      return;
    }

    orbitPlayingRef.current = true;
    isContinuousCameraMotionRef.current = true;
    orbitLastTimestampRef.current = null;
    const commitCamera = commitCameraRef.current;

    const step = (timestamp: number) => {
      if (!orbitPlayingRef.current) return;
      const previous = orbitLastTimestampRef.current;
      orbitLastTimestampRef.current = timestamp;
      if (previous !== null) {
        const dtSec = Math.min(0.1, Math.max(0, (timestamp - previous) / 1000));
        const nextBearing = normalizeBearing(
          map.getBearing() + dtSec * TERRAIN_ORBIT_DEGREES_PER_SECOND,
        );
        map.jumpTo({ bearing: nextBearing });
      }
      orbitRafRef.current = window.requestAnimationFrame(step);
    };

    orbitRafRef.current = window.requestAnimationFrame(step);

    return () => {
      if (orbitRafRef.current !== null) {
        window.cancelAnimationFrame(orbitRafRef.current);
        orbitRafRef.current = null;
      }
      orbitLastTimestampRef.current = null;
      if (orbitPlayingRef.current) {
        orbitPlayingRef.current = false;
        isContinuousCameraMotionRef.current = false;
        commitCamera(map);
      }
    };
  }, [mapRef, orbitPlaying, terrain3d, commitCameraRef]);

  // Venstreklikk-modus: «Roter & vipp» (Orbit) for laptop-trackpad og mus
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const orbitActive = terrain3d && dragMode === "orbit" && !isCoarsePointer;
    if (!orbitActive) {
      map.dragPan.enable();
      setIsOrbitDragging(false);
      return;
    }

    return bindOrbitDrag(map, {
      onDragStateChange: setIsOrbitDragging,
      onContinuousMotionChange: (active) => {
        isContinuousCameraMotionRef.current = active;
      },
      onSuppressNextClick: () => {
        suppressNextMapClickRef.current = true;
        if (orbitSuppressTimerRef.current !== null) {
          window.clearTimeout(orbitSuppressTimerRef.current);
        }
        orbitSuppressTimerRef.current = window.setTimeout(() => {
          suppressNextMapClickRef.current = false;
          orbitSuppressTimerRef.current = null;
        }, 0);
      },
      onCommitCamera: () => {
        commitCameraRef.current(map);
      },
    });
  }, [mapRef, terrain3d, dragMode, isCoarsePointer, commitCameraRef]);

  // Tastaturnavigasjon på PC (ignoreres i inputfelter; Escape propagerer alltid videre)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;

      const isModifierOnly =
        event.key === "Shift" ||
        event.key === "Control" ||
        event.key === "Meta" ||
        event.key === "Alt";

      if (orbitPlayingRef.current && !isModifierOnly) {
        stopOrbitSweepRef.current(true);
      }

      const action = mapKeyEventToCameraAction(event);
      if (!action) return;

      const map = mapRef.current;
      if (!map) return;

      switch (action.type) {
        case "pan":
          event.preventDefault();
          map.panBy([action.dx, action.dy], { duration: 150 });
          break;
        case "rotate":
          event.preventDefault();
          map.easeTo({
            bearing: normalizeBearing(map.getBearing() + action.deltaDeg),
            duration: 180,
          });
          break;
        case "pitch":
          event.preventDefault();
          map.easeTo({
            pitch: clampPitch(map.getPitch() + action.deltaDeg),
            duration: 180,
          });
          break;
        case "zoom":
          event.preventDefault();
          map.zoomTo(Math.min(18, Math.max(3, map.getZoom() + action.delta)), {
            duration: 180,
          });
          break;
        case "reset-north":
          event.preventDefault();
          map.easeTo({ bearing: 0, duration: 300 });
          break;
        case "toggle-3d":
          event.preventDefault();
          handleToggleTerrain3D();
          break;
        case "toggle-drag-mode":
          if (stateRef.current.terrain3d && !isCoarsePointerRef.current) {
            event.preventDefault();
            setDragMode((prev) => (prev === "pan" ? "orbit" : "pan"));
          }
          break;
        case "toggle-help":
          if (stateRef.current.terrain3d) {
            event.preventDefault();
            setHelpOpen((prev) => !prev);
          }
          break;
        case "escape":
          // Ikke bruk preventDefault/stopPropagation så CameraModal fortsatt lukkes på Escape
          setHelpOpen(false);
          if (dragModeRef.current === "orbit") {
            setDragMode("pan");
          }
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mapRef, stateRef, handleToggleTerrain3D]);

  const terrainMapRefs = useMemo<TerrainMapRefs>(
    () => ({
      hillshadeEnabledRef,
      highResTerrainRef,
      terrainExaggerationRef,
      orbitPlayingRef,
      isContinuousCameraMotionRef,
      suppressNextMapClickRef,
      orbitSuppressTimerRef,
      stopOrbitSweepRef,
    }),
    [],
  );

  return {
    hillshadeEnabled,
    terrainExaggeration,
    setTerrainExaggeration,
    applyTerrainPreferences,
    dragMode,
    isOrbitDragging,
    orbitPlaying,
    helpOpen,
    livePitch,
    liveBearing,
    terrainMapRefs,
    updateLiveAngles,
    stopOrbitSweep,
    handleToggleTerrain3D,
    handleToggleHillshade,
    handleChangeDragMode,
    handleChangePitch,
    handleSelectPitchPreset,
    handleRotateBy,
    handleResetNorth,
    handleToggleOrbitPlaying,
    handleToggleHelp,
    handleCloseHelp,
  };
}
