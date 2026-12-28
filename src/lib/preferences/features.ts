import { FEATURES, isFeatureId, type FeatureId } from "@/config/features";

export const FEATURES_STORAGE_KEY = "playground_sogn:features:v1";
export const LABS_PARAM = "labs";

export interface LabsChanges {
  readonly enable: readonly FeatureId[];
  readonly disable: readonly FeatureId[];
}

/** Leser `?labs=ruter` (på) og `?labs=-ruter` (av). Ukjente ID-er ignoreres. */
export function parseLabsParam(search: string): LabsChanges {
  const enable: FeatureId[] = [];
  const disable: FeatureId[] = [];
  for (const part of (new URLSearchParams(search).get(LABS_PARAM) ?? "").split(",")) {
    const token = part.trim();
    const off = token.startsWith("-");
    const id = off ? token.slice(1) : token;
    if (!isFeatureId(id)) continue;
    (off ? disable : enable).push(id);
  }
  return { enable, disable };
}

export function loadEnabledFeatures(storage: Pick<Storage, "getItem">): readonly FeatureId[] {
  try {
    const raw: unknown = JSON.parse(storage.getItem(FEATURES_STORAGE_KEY) ?? "null");
    if (typeof raw !== "object" || raw === null) return [];
    const { version, enabled } = raw as { version?: unknown; enabled?: unknown };
    if (version !== 1 || !Array.isArray(enabled)) return [];
    return [...new Set(enabled.filter(isFeatureId))];
  } catch {
    return [];
  }
}

/**
 * Slår sammen lagret valg med `labs` i URL-en og lagrer endringen.
 * Kan ikke valget lagres, er bryteren av.
 */
export function applyLabsParam(
  search: string,
  storage: Pick<Storage, "getItem" | "setItem">,
): readonly FeatureId[] {
  const current = loadEnabledFeatures(storage);
  const { enable, disable } = parseLabsParam(search);
  if (enable.length === 0 && disable.length === 0) return current;
  const next = [...new Set([...current, ...enable])].filter((id) => !disable.includes(id));
  try {
    storage.setItem(FEATURES_STORAGE_KEY, JSON.stringify({ version: 1, enabled: next }));
    return next;
  } catch {
    return current.filter((id) => !disable.includes(id));
  }
}

export function isFeatureVisible(
  id: FeatureId,
  enabled: readonly FeatureId[],
  released: boolean = FEATURES[id].released,
): boolean {
  return released || enabled.includes(id);
}
