"use client";

import { useCallback, useSyncExternalStore } from "react";
import { FEATURES, type FeatureId } from "@/config/features";
import { applyLabsParam, isFeatureVisible } from "@/lib/preferences/features";

const NONE: readonly FeatureId[] = [];
let enabled: readonly FeatureId[] | null = null;

/** Leses i effektfasen ved oppstart, før kartet rekker å skrive om URL-en og fjerne `labs`. */
function subscribe(listener: () => void): () => void {
  if (enabled === null) {
    try {
      enabled = applyLabsParam(window.location.search, window.localStorage);
    } catch {
      enabled = NONE;
    }
    listener();
  }
  return () => {};
}

/** `true` når funksjonen er sluppet eller slått på i denne nettleseren. */
export function useFeature(id: FeatureId): boolean {
  const getSnapshot = useCallback(() => isFeatureVisible(id, enabled ?? NONE), [id]);
  const getServerSnapshot = useCallback(() => FEATURES[id].released, [id]);
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
