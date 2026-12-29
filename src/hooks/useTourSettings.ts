"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  DEFAULT_TOUR_SETTINGS,
  TOUR_SETTINGS_STORAGE_KEY,
  loadTourSettings,
  saveTourSettings,
  type TourSettings,
} from "@/lib/preferences/tour-settings";

let snapshot: TourSettings | null = null;
const listeners = new Set<() => void>();

function readSnapshot(): TourSettings {
  if (snapshot === null) {
    try {
      snapshot = loadTourSettings(window.localStorage);
    } catch {
      snapshot = DEFAULT_TOUR_SETTINGS;
    }
  }
  return snapshot;
}

function emit(): void {
  for (const listener of listeners) listener();
}

function handleStorageEvent(event: StorageEvent): void {
  if (event.key !== null && event.key !== TOUR_SETTINGS_STORAGE_KEY) return;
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

/** Brukerens fart, felles for alle ruter. Uten lagring gjelder den til siden lukkes. */
export function useTourSettings() {
  const settings = useSyncExternalStore(
    subscribe,
    readSnapshot,
    () => DEFAULT_TOUR_SETTINGS,
  );
  const updateSettings = useCallback((change: Partial<TourSettings>) => {
    snapshot = { ...readSnapshot(), ...change };
    try {
      saveTourSettings(window.localStorage, snapshot);
    } catch {
      // Farten gjelder fortsatt i denne fanen.
    }
    emit();
  }, []);
  return { settings, updateSettings };
}
