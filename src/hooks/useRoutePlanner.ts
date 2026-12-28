"use client";

import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type maplibregl from "maplibre-gl";
import { useFeature } from "@/hooks/useFeature";
import { useRouteDrawing } from "@/hooks/useRouteDrawing";
import { useRoutes } from "@/hooks/useRoutes";
import {
  ROUTES_MAX_COUNT,
  createRouteId,
  normalizeRouteName,
  type RoutesWriteResult,
  type SavedRoute,
} from "@/lib/preferences/routes";

export const ROUTE_UNDO_DELETE_MS = 8000;

interface UseRoutePlannerParams {
  readonly mapRef: RefObject<maplibregl.Map | null>;
  readonly mapLoaded: boolean;
  /** Kalles når panelet åpnes med listen, så skallet kan gi plass til det. */
  readonly onOpenList: () => void;
  /** Kalles når tegning starter eller et utkast hentes fram igjen. */
  readonly onOpenDrawing: () => void;
}

function describeWriteError(result: RoutesWriteResult): string | null {
  if (result.ok) return null;
  return result.reason === "limit"
    ? `Ruta ble ikke lagret. Du kan ha ${ROUTES_MAX_COUNT} ruter. Slett en rute og prøv igjen.`
    : "Ruta ble ikke lagret. Nettleseren har ikke plass eller tillater ikke lagring.";
}

/** Samler bryter, lagrede ruter og tegning til rutepanelet (Spec 23). */
export function useRoutePlanner({
  mapRef,
  mapLoaded,
  onOpenList,
  onOpenDrawing,
}: UseRoutePlannerParams) {
  const enabled = useFeature("ruter");
  const { routes, saveRoute, removeRoute } = useRoutes();
  const [open, setOpen] = useState(false);
  const [shownRouteId, setShownRouteId] = useState<string | null>(null);
  const [deletedRoute, setDeletedRoute] = useState<SavedRoute | null>(null);
  const [error, setError] = useState<string | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  const shownRoute = useMemo(
    () => (enabled ? (routes.find((route) => route.id === shownRouteId) ?? null) : null),
    [enabled, routes, shownRouteId],
  );

  const handleDraftRestored = useCallback(() => {
    setOpen(true);
    onOpenDrawing();
  }, [onOpenDrawing]);

  const { editor, dispatch, handleRouteClick, startDrawing, stopDrawing } = useRouteDrawing({
    enabled,
    mapRef,
    mapLoaded,
    shownRoute,
    onDraftRestored: handleDraftRestored,
  });

  const clearUndoTimer = useCallback(() => {
    if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
    undoTimerRef.current = null;
  }, []);
  useEffect(() => clearUndoTimer, [clearUndoTimer]);

  const drawing = editor.active;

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

  const handleStart = useCallback(
    (route?: SavedRoute) => {
      setError(null);
      setOpen(true);
      startDrawing(route);
      onOpenDrawing();
    },
    [startDrawing, onOpenDrawing],
  );

  const handleCancel = useCallback(() => {
    setError(null);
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
      const lngs = route.points.map((point) => point.lng);
      const lats = route.points.map((point) => point.lat);
      mapRef.current?.fitBounds(
        [
          [Math.min(...lngs), Math.min(...lats)],
          [Math.max(...lngs), Math.max(...lats)],
        ],
        { padding: 60, maxZoom: 15, duration: 600 },
      );
    },
    [mapRef, shownRouteId],
  );

  return {
    enabled,
    open: enabled && open,
    drawing,
    handleToggle,
    handleClose,
    handleRouteClick,
    panelProps: {
      routes,
      shownRouteId,
      deletedRoute,
      error,
      editor,
      dispatch,
      onStart: handleStart,
      onCancel: handleCancel,
      onSave: handleSave,
      onRename: handleRename,
      onDelete: handleDelete,
      onUndoDelete: handleUndoDelete,
      onShow: handleShow,
      onClose: handleClose,
    },
  };
}
