"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  FAVORITES_STORAGE_KEY,
  type AddFavoriteResult,
  type FavoriteInput,
  type FavoritePlace,
  type ToggleFavoriteOutcome,
  addToFavorites,
  findMatchingFavorite,
  getDefaultFavorites,
  hasMissingDefaultFavorites,
  isCustomizedFavorites,
  loadFavorites,
  removeFromFavorites,
  restoreDefaultFavorites,
  saveFavorites,
} from "@/lib/preferences/favorites";

const SERVER_SNAPSHOT: readonly FavoritePlace[] = getDefaultFavorites();

let snapshot: readonly FavoritePlace[] | null = null;
const listeners = new Set<() => void>();
let storageListenerAttached = false;

function readSnapshot(): readonly FavoritePlace[] {
  if (snapshot === null) {
    snapshot = loadFavorites();
  }
  return snapshot;
}

function emit(): void {
  for (const listener of listeners) listener();
}

function commit(items: readonly FavoritePlace[]): void {
  snapshot = items;
  saveFavorites(items);
  emit();
}

function handleStorageEvent(event: StorageEvent): void {
  if (event.key !== null && event.key !== FAVORITES_STORAGE_KEY) return;
  snapshot = loadFavorites();
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!storageListenerAttached && typeof window !== "undefined") {
    window.addEventListener("storage", handleStorageEvent);
    storageListenerAttached = true;
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && storageListenerAttached && typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorageEvent);
      storageListenerAttached = false;
    }
  };
}

function getServerSnapshot(): readonly FavoritePlace[] {
  return SERVER_SNAPSHOT;
}

/** Kun for tester: nullstiller modulens bufrede tilstand. */
export function __resetFavoritesStoreForTests(): void {
  snapshot = null;
  emit();
}

/**
 * Delt favoritt-lager (`localStorage`, Spec 21). Alle komponenter som bruker hooken
 * holdes synkronisert (også mellom faner via `storage`-event).
 */
export function useFavorites() {
  const favorites = useSyncExternalStore(subscribe, readSnapshot, getServerSnapshot);

  const findFavorite = useCallback(
    (candidate: { id?: string | null; lat: number; lng: number }) =>
      findMatchingFavorite(readSnapshot(), candidate),
    [],
  );

  const addFavorite = useCallback((input: FavoriteInput): AddFavoriteResult => {
    const result = addToFavorites(readSnapshot(), input);
    if (result.ok) commit(result.items);
    return result;
  }, []);

  const removeFavorite = useCallback((id: string): void => {
    commit(removeFromFavorites(readSnapshot(), id));
  }, []);

  const toggleFavorite = useCallback((input: FavoriteInput): ToggleFavoriteOutcome => {
    const current = readSnapshot();
    const existing = findMatchingFavorite(current, input);
    if (existing) {
      commit(removeFromFavorites(current, existing.id));
      return "removed";
    }
    const result = addToFavorites(current, input);
    if (result.ok) {
      commit(result.items);
      return "added";
    }
    return result.reason === "limit" ? "limit" : "invalid_name";
  }, []);

  const resetDefaultFavorites = useCallback((): void => {
    commit(restoreDefaultFavorites(readSnapshot()));
  }, []);

  const isCustomized = useMemo(() => isCustomizedFavorites(favorites), [favorites]);
  const canRestoreDefaults = useMemo(() => hasMissingDefaultFavorites(favorites), [favorites]);

  return {
    favorites,
    isCustomized,
    canRestoreDefaults,
    findFavorite,
    addFavorite,
    removeFavorite,
    toggleFavorite,
    resetDefaultFavorites,
  };
}
