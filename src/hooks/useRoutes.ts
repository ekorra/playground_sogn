"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  ROUTES_STORAGE_KEY,
  loadRoutes,
  sortRoutes,
  updateRoutes,
  upsertRoute,
  type RoutesWriteResult,
  type SavedRoute,
} from "@/lib/preferences/routes";

const EMPTY: readonly SavedRoute[] = [];
let snapshot: readonly SavedRoute[] | null = null;
const listeners = new Set<() => void>();

function readSnapshot(): readonly SavedRoute[] {
  if (snapshot === null) {
    try {
      snapshot = loadRoutes(window.localStorage).items;
    } catch {
      snapshot = EMPTY;
    }
  }
  return snapshot;
}

function emit(): void {
  for (const listener of listeners) listener();
}

function handleStorageEvent(event: StorageEvent): void {
  if (event.key !== null && event.key !== ROUTES_STORAGE_KEY) return;
  snapshot = null;
  emit();
}

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener("storage", handleStorageEvent);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", handleStorageEvent);
  };
}

function write(
  update: (items: readonly SavedRoute[]) => readonly SavedRoute[],
): RoutesWriteResult {
  let result: RoutesWriteResult;
  try {
    result = updateRoutes(window.localStorage, update);
  } catch {
    result = { ok: false, reason: "storage" };
  }
  if (result.ok) {
    snapshot = result.items;
    emit();
  }
  return result;
}

/** Delt rutelager i `localStorage` (Spec 23), synkronisert mellom faner. */
export function useRoutes() {
  const items = useSyncExternalStore(subscribe, readSnapshot, () => EMPTY);
  const routes = useMemo(() => sortRoutes(items), [items]);
  const saveRoute = useCallback(
    (route: SavedRoute) => write((current) => upsertRoute(current, route)),
    [],
  );
  const addRoutes = useCallback(
    (added: readonly SavedRoute[]) => write((current) => [...current, ...added]),
    [],
  );
  const removeRoute = useCallback(
    (id: string) => write((current) => current.filter((item) => item.id !== id)),
    [],
  );
  return { routes, saveRoute, addRoutes, removeRoute };
}
