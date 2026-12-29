export const TOUR_SETTINGS_STORAGE_KEY = "playground_sogn:tour-settings:v1";

export interface TourSettings {
  /** Fart på flatmark. Brukes også oppover, der metoden selv legger til for stigningen. */
  readonly upKmh: number;
  readonly downKmh: number;
}

export const DEFAULT_TOUR_SETTINGS: TourSettings = { upKmh: 4, downKmh: 10 };
export const TOUR_SPEED_LIMITS: Record<
  keyof TourSettings,
  { readonly min: number; readonly max: number }
> = {
  upKmh: { min: 1, max: 10 },
  downKmh: { min: 1, max: 30 },
};

export function isValidSpeed(key: keyof TourSettings, value: unknown): value is number {
  const { min, max } = TOUR_SPEED_LIMITS[key];
  return typeof value === "number" && value >= min && value <= max;
}

/** Ugyldige eller manglende verdier får standardfarten hver for seg. */
export function loadTourSettings(storage: Pick<Storage, "getItem">): TourSettings {
  try {
    const raw: unknown = JSON.parse(storage.getItem(TOUR_SETTINGS_STORAGE_KEY) ?? "null");
    if (typeof raw !== "object" || raw === null) return DEFAULT_TOUR_SETTINGS;
    const { version, upKmh, downKmh } = raw as Record<string, unknown>;
    if (version !== 1) return DEFAULT_TOUR_SETTINGS;
    return {
      upKmh: isValidSpeed("upKmh", upKmh) ? upKmh : DEFAULT_TOUR_SETTINGS.upKmh,
      downKmh: isValidSpeed("downKmh", downKmh) ? downKmh : DEFAULT_TOUR_SETTINGS.downKmh,
    };
  } catch {
    return DEFAULT_TOUR_SETTINGS;
  }
}

/** `false` når nettleseren ikke tillater lagring. */
export function saveTourSettings(
  storage: Pick<Storage, "setItem">,
  settings: TourSettings,
): boolean {
  try {
    storage.setItem(TOUR_SETTINGS_STORAGE_KEY, JSON.stringify({ version: 1, ...settings }));
    return true;
  } catch {
    return false;
  }
}
