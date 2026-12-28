import type { TourSettings } from "@/lib/preferences/tour-settings";
import type { ElevationProfile } from "@/lib/routes/elevation";

/** Helningen måles over så lange stykker at støy i terrengmodellen ikke slår ut. */
const WINDOW_KM = 0.2;
/** Slakere enn dette regnes som flatt, og går med farten på flatmark. */
const DOWNHILL_GRADIENT = -0.03;
/** 100 høydemeter teller som 1 km (Munter). */
const METERS_PER_KM = 100;

export interface TimeEstimate {
  /** Oppover og flate partier. */
  readonly upHours: number;
  readonly downHours: number;
  readonly totalHours: number;
}

/** Hvor mye av ruta som går nedover. Resten er stigning eller flatt. */
export function downhillKm({ samples }: Pick<ElevationProfile, "samples">): number {
  let down = 0;
  let from = samples[0];
  for (const [i, sample] of samples.entries()) {
    const length = sample.distanceKm - from.distanceKm;
    // Litt slingring, så avrunding av avstandene ikke forskyver stykkene.
    if (length < WINDOW_KM - 1e-9 && i < samples.length - 1) continue;
    if (
      length > 0 &&
      (sample.elevationM - from.elevationM) / (length * 1000) < DOWNHILL_GRADIENT
    ) {
      down += length;
    }
    from = sample;
  }
  return down;
}

/** Tidsanslag etter Munter-metoden, uten pauser (Spec 23, del 8). */
export function estimateTime(
  profile: ElevationProfile,
  { upKmh, downKmh }: TourSettings,
): TimeEstimate {
  const totalKm = profile.samples.at(-1)?.distanceKm ?? 0;
  const downKm = downhillKm(profile);
  const upHours = (totalKm - downKm + profile.ascentM / METERS_PER_KM) / upKmh;
  const downHours = (downKm + profile.descentM / METERS_PER_KM) / downKmh;
  return { upHours, downHours, totalHours: upHours + downHours };
}

/** «ca. 3 t 30 min», avrundet til nærmeste 10 minutter. */
export function formatDuration(hours: number): string {
  const minutes = Math.round((hours * 60) / 10) * 10;
  if (minutes === 0) return hours > 0 ? "under 10 min" : "–";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `ca. ${[h > 0 ? `${h} t` : "", m > 0 ? `${m} min` : ""].filter(Boolean).join(" ")}`;
}
