const HOUR_MS = 60 * 60 * 1000;

/**
 * Dekkevne etter observasjonens alder. Mellom punktene avtar den lineært, og
 * raskest de første tre døgnene. Alderen er absolutt, så en observasjon ser lik
 * ut uansett hvilket tidsrom (24t / 3 dager / 7 dager) som er valgt.
 */
export const OBSERVATION_AGE_OPACITY_STOPS = [
  { ageHours: 0, opacity: 1 },
  { ageHours: 72, opacity: 0.55 },
  { ageHours: 168, opacity: 0.25 },
] as const;

/** Laveste dekkevne: gamle observasjoner skal fortsatt kunne ses og trykkes på. */
export const OBSERVATION_MIN_OPACITY = 0.25;

/**
 * Regner ut dekkevnen (0.25–1) for en Regobs-observasjon. Tidspunkt frem i tid gir
 * full dekkevne, mens ugyldige tidspunkter behandles som gamle.
 */
export function getObservationOpacity(observedAt: string, nowMs: number): number {
  const observedMs = Date.parse(observedAt);
  if (!Number.isFinite(observedMs)) return OBSERVATION_MIN_OPACITY;

  const ageHours = Math.max(0, (nowMs - observedMs) / HOUR_MS);
  for (let i = 1; i < OBSERVATION_AGE_OPACITY_STOPS.length; i += 1) {
    const from = OBSERVATION_AGE_OPACITY_STOPS[i - 1];
    const to = OBSERVATION_AGE_OPACITY_STOPS[i];
    if (ageHours <= to.ageHours) {
      const progress = (ageHours - from.ageHours) / (to.ageHours - from.ageHours);
      return from.opacity + (to.opacity - from.opacity) * progress;
    }
  }
  return OBSERVATION_MIN_OPACITY;
}
