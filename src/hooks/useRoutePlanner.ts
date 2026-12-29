"use client";

import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type maplibregl from "maplibre-gl";
import { useElevationProfile } from "@/hooks/useElevationProfile";
import { useFeature } from "@/hooks/useFeature";
import { useRouteDrawing } from "@/hooks/useRouteDrawing";
import { useRoutes } from "@/hooks/useRoutes";
import { useTerrainCheck } from "@/hooks/useTerrainCheck";
import {
  ROUTES_MAX_COUNT,
  ROUTE_MAX_POINTS,
  createRouteId,
  normalizeRouteName,
  type RoutePoint,
  type RoutesWriteResult,
  type SavedRoute,
} from "@/lib/preferences/routes";
import { GPX_MAX_BYTES, parseGpx, type RouteContent } from "@/lib/routes/gpx";
import type { RouteDrawMode } from "@/lib/routes/editor";
import { getFirstMarkerLayerId } from "@/lib/map/layer-order";
import { syncRouteHighlight, syncRouteTerrain } from "@/lib/routes/route-map-layer";
import { parseShareHash } from "@/lib/routes/share-link";

export const ROUTE_UNDO_DELETE_MS = 8000;
/** Panel (320 px), knapperad og luft rundt. */
const DESKTOP_PANEL_PADDING_PX = 440;

interface UseRoutePlannerParams {
  readonly mapRef: RefObject<maplibregl.Map | null>;
  readonly mapLoaded: boolean;
  readonly isDesktop: boolean;
  /** Kalles når panelet åpnes med listen, så skallet kan gi plass til det. */
  readonly onOpenList: () => void;
  /** Kalles når tegning starter eller et utkast hentes fram igjen. */
  readonly onOpenDrawing: () => void;
  /** Kalles når en delt rute åpnes og skal bestemme kartutsnittet. */
  readonly onSharedRouteOpened: () => void;
  /** Åpner dagens skredvarsel. */
  readonly onShowForecast: () => void;
}

function describeWriteError(result: RoutesWriteResult): string | null {
  if (result.ok) return null;
  return result.reason === "limit"
    ? `Ruta ble ikke lagret. Du kan ha ${ROUTES_MAX_COUNT} ruter. Slett en rute og prøv igjen.`
    : "Ruta ble ikke lagret. Nettleseren har ikke plass eller tillater ikke lagring.";
}

function createRoute({ name, points }: RouteContent): SavedRoute {
  const now = new Date().toISOString();
  return { id: createRouteId(), name, points, createdAt: now, updatedAt: now };
}

function describeImport(imported: number, simplified: number): string {
  const count = imported === 1 ? "1 rute er importert." : `${imported} ruter er importert.`;
  if (simplified === 0) return count;
  const which =
    imported === 1 ? "Den" : simplified === 1 ? "1 av dem" : `${simplified} av dem`;
  return `${count} ${which} hadde for mange punkter og er forenklet til ${ROUTE_MAX_POINTS}.`;
}

/** Fjerner bare en delt rute fra adressen, så den ikke åpnes på nytt ved oppfriskning. */
function clearShareHash(): void {
  if (!window.location.hash.startsWith("#rute=")) return;
  window.history.replaceState(
    window.history.state,
    "",
    `${window.location.pathname}${window.location.search}`,
  );
}

/** Samler bryter, lagrede ruter og tegning til rutepanelet (Spec 23). */
export function useRoutePlanner({
  mapRef,
  mapLoaded,
  isDesktop,
  onOpenList,
  onOpenDrawing,
  onSharedRouteOpened,
  onShowForecast,
}: UseRoutePlannerParams) {
  const enabled = useFeature("ruter");
  const canSuggest = useFeature("ruteforslag");
  const { routes, saveRoute, addRoutes, removeRoute } = useRoutes();
  const [open, setOpen] = useState(false);
  const [shownRouteId, setShownRouteId] = useState<string | null>(null);
  const [deletedRoute, setDeletedRoute] = useState<SavedRoute | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sharedRoute, setSharedRoute] = useState<RouteContent | null>(null);
  // Adressen leses ved oppstart, før kartet rekker å skrive om URL-en og fjerne `#rute`.
  const pendingHashRef = useRef<string | null>(null);
  const [hashChecked, setHashChecked] = useState(false);
  const undoTimerRef = useRef<number | null>(null);

  const shownRoute = useMemo(
    () => (enabled ? (routes.find((route) => route.id === shownRouteId) ?? null) : null),
    [enabled, routes, shownRouteId],
  );

  const handleDraftRestored = useCallback(() => {
    setOpen(true);
    onOpenDrawing();
  }, [onOpenDrawing]);

  const {
    editor,
    dispatch,
    mode,
    setMode,
    suggestion,
    handleRouteClick,
    startDrawing,
    stopDrawing,
  } = useRouteDrawing({
    canRestoreDraft: enabled && hashChecked && sharedRoute === null,
    mapRef,
    mapLoaded,
    shownPoints: sharedRoute?.points ?? shownRoute?.points ?? null,
    onDraftRestored: handleDraftRestored,
  });

  const clearUndoTimer = useCallback(() => {
    if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
    undoTimerRef.current = null;
  }, []);
  useEffect(() => clearUndoTimer, [clearUndoTimer]);

  const drawing = editor.active;

  const panelOpen = enabled && open;
  const visiblePoints = drawing
    ? editor.points
    : (sharedRoute?.points ?? shownRoute?.points ?? null);
  const elevation = useElevationProfile(panelOpen ? visiblePoints : null);
  // Ruta vises i kartet også når panelet er lukket, og da skal markeringen være med.
  const terrain = useTerrainCheck(enabled ? visiblePoints : null);
  const terrainSections = terrain.result?.sections;
  useEffect(() => {
    const map = mapRef.current;
    if (map && mapLoaded) syncRouteTerrain(map, terrainSections ?? []);
  }, [mapRef, mapLoaded, terrainSections]);
  const handleHighlight = useCallback(
    (point: RoutePoint | null) => {
      const map = mapRef.current;
      if (map && mapLoaded) syncRouteHighlight(map, point, getFirstMarkerLayerId(map));
    },
    [mapRef, mapLoaded],
  );
  // Markeringen hører til profilen som vises, og skal ikke bli stående når den byttes ut.
  useEffect(() => () => handleHighlight(null), [elevation.result, handleHighlight]);

  const fitRoute = useCallback(
    (points: readonly RoutePoint[]) => {
      const lngs = points.map((point) => point.lng);
      const lats = points.map((point) => point.lat);
      mapRef.current?.fitBounds(
        [
          [Math.min(...lngs), Math.min(...lats)],
          [Math.max(...lngs), Math.max(...lats)],
        ],
        {
          // På PC dekker rutepanelet høyre side av kartet.
          padding: {
            top: 60,
            bottom: 60,
            left: 60,
            right: isDesktop ? DESKTOP_PANEL_PADDING_PX : 60,
          },
          maxZoom: 15,
          duration: 600,
        },
      );
    },
    [mapRef, isDesktop],
  );

  const openSharedHash = useCallback(
    (hash: string) => {
      const result = parseShareHash(hash);
      if (!result) return;
      setNotice(null);
      if (result.status === "ok") {
        setError(null);
        setSharedRoute(result.route);
        onSharedRouteOpened();
      } else {
        clearShareHash();
        setError(
          result.status === "newer-version"
            ? "Lenken er laget med en nyere versjon av appen. Last siden på nytt og prøv igjen."
            : "Lenken til ruta er ødelagt eller ufullstendig. Be om å få den tilsendt på nytt.",
        );
      }
      setOpen(true);
      if (!drawing) onOpenList();
    },
    [drawing, onOpenList, onSharedRouteOpened],
  );

  useEffect(() => {
    pendingHashRef.current ??= window.location.hash;
  }, []);
  useEffect(() => {
    if (!enabled || hashChecked) return;
    openSharedHash(pendingHashRef.current ?? "");
    setHashChecked(true);
  }, [enabled, hashChecked, openSharedHash]);
  useEffect(() => {
    if (!enabled) return;
    const handleHashChange = () => openSharedHash(window.location.hash);
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, [enabled, openSharedHash]);

  // Under tegning venter forhåndsvisningen til ruta er lagret eller avbrutt.
  useEffect(() => {
    if (sharedRoute && mapLoaded && !drawing) fitRoute(sharedRoute.points);
  }, [sharedRoute, mapLoaded, drawing, fitRoute]);

  const handleCloseShared = useCallback(() => {
    clearShareHash();
    setError(null);
    setSharedRoute(null);
  }, []);

  const handleSaveShared = useCallback(() => {
    if (!sharedRoute) return;
    const route = createRoute(sharedRoute);
    const message = describeWriteError(saveRoute(route));
    setError(message);
    if (message) return;
    clearShareHash();
    setSharedRoute(null);
    setShownRouteId(route.id);
    setNotice("Ruta er lagret i mine ruter.");
  }, [sharedRoute, saveRoute]);

  const handleImport = useCallback(
    async (file: File) => {
      setNotice(null);
      if (file.size > GPX_MAX_BYTES) {
        setError("Fila er for stor. En GPX-fil kan være på høyst 2 MB.");
        return;
      }
      const content = await file.text().catch(() => null);
      const imported =
        content === null
          ? null
          : parseGpx(content, file.name, (xml) =>
              new DOMParser().parseFromString(xml, "application/xml"),
            );
      if (!imported) {
        setError("Vi fant ingen ruter i fila. Kontroller at det er en gyldig GPX-fil.");
        return;
      }
      const added = imported.map(createRoute);
      const result = addRoutes(added);
      if (!result.ok) {
        setError(
          result.reason === "limit"
            ? `Ingenting ble importert. Du kan ha ${ROUTES_MAX_COUNT} ruter.`
            : "Ingenting ble importert. Nettleseren har ikke plass eller tillater ikke lagring.",
        );
        return;
      }
      setError(null);
      setNotice(
        describeImport(
          imported.length,
          imported.filter((route) => route.simplified).length,
        ),
      );
      setShownRouteId(added[0].id);
      fitRoute(added[0].points);
    },
    [addRoutes, fitRoute],
  );

  const handleToggle = useCallback(() => {
    // Under tegning må verktøylinjen være tilgjengelig.
    if (drawing) {
      onOpenDrawing();
      return;
    }
    setOpen(!open);
    if (!open) onOpenList();
  }, [drawing, open, onOpenList, onOpenDrawing]);

  const handleClose = useCallback(() => {
    if (!drawing) setOpen(false);
  }, [drawing]);

  const handleShowForecast = useCallback(() => {
    // På mobil deler rutepanelet og skredvarselet samme ark.
    if (!isDesktop) setOpen(false);
    onShowForecast();
  }, [isDesktop, onShowForecast]);

  const handleStart = useCallback(
    (route?: SavedRoute, initialMode?: RouteDrawMode) => {
      setError(null);
      setNotice(null);
      setOpen(true);
      startDrawing(route, initialMode);
      onOpenDrawing();
    },
    [startDrawing, onOpenDrawing],
  );

  const handleCancel = useCallback(() => {
    setError(null);
    setNotice(null);
    stopDrawing();
    onOpenList();
  }, [stopDrawing, onOpenList]);

  const handleSave = useCallback(
    (rawName: string): boolean => {
      const name = normalizeRouteName(rawName);
      if (!name || editor.points.length < 2) return false;
      const now = new Date().toISOString();
      const existing = routes.find((route) => route.id === editor.editingId);
      const route: SavedRoute = {
        id: editor.editingId ?? createRouteId(),
        name,
        points: editor.points,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      const message = describeWriteError(saveRoute(route));
      setError(message);
      if (message) return false;
      setShownRouteId(route.id);
      stopDrawing();
      onOpenList();
      return true;
    },
    [editor.points, editor.editingId, routes, saveRoute, stopDrawing, onOpenList],
  );

  const handleRename = useCallback(
    (route: SavedRoute, rawName: string): boolean => {
      const name = normalizeRouteName(rawName);
      if (!name) return false;
      const message = describeWriteError(
        saveRoute({ ...route, name, updatedAt: new Date().toISOString() }),
      );
      setError(message);
      return message === null;
    },
    [saveRoute],
  );

  const handleDelete = useCallback(
    (route: SavedRoute) => {
      if (!removeRoute(route.id).ok) {
        setError("Ruta ble ikke slettet. Nettleseren tillater ikke lagring.");
        return;
      }
      setError(null);
      setDeletedRoute(route);
      clearUndoTimer();
      undoTimerRef.current = window.setTimeout(
        () => setDeletedRoute(null),
        ROUTE_UNDO_DELETE_MS,
      );
    },
    [removeRoute, clearUndoTimer],
  );

  const handleUndoDelete = useCallback(() => {
    if (!deletedRoute) return;
    const message = describeWriteError(saveRoute(deletedRoute));
    setError(message);
    if (message) return;
    clearUndoTimer();
    setDeletedRoute(null);
  }, [deletedRoute, saveRoute, clearUndoTimer]);

  const handleShow = useCallback(
    (route: SavedRoute) => {
      if (route.id === shownRouteId) {
        setShownRouteId(null);
        return;
      }
      setShownRouteId(route.id);
      fitRoute(route.points);
    },
    [fitRoute, shownRouteId],
  );

  return {
    enabled,
    open: panelOpen,
    drawing,
    /** Høydedata for ruta er i bruk, så kilden skal krediteres. */
    usesElevation: elevation.status !== "idle",
    handleToggle,
    handleClose,
    handleRouteClick,
    panelProps: {
      routes,
      shownRouteId,
      deletedRoute,
      error,
      notice,
      sharedRoute,
      editor,
      dispatch,
      mode,
      onChangeMode: setMode,
      canSuggest,
      suggestion,
      onStart: handleStart,
      onCancel: handleCancel,
      onSave: handleSave,
      onRename: handleRename,
      onDelete: handleDelete,
      onUndoDelete: handleUndoDelete,
      onShow: handleShow,
      onClose: handleClose,
      onImport: handleImport,
      onSaveShared: handleSaveShared,
      onCloseShared: handleCloseShared,
      elevation,
      terrain,
      onShowForecast: handleShowForecast,
      onHighlight: handleHighlight,
    },
  };
}
