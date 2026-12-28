/**
 * Feature switches (Spec 23 `task-047`, Spec 26 `task-062`). En funksjon er synlig
 * når den er sluppet (`released: true`) eller slått på i denne nettleseren med `?labs=<id>`.
 * Dette er skjuling, ikke tilgangskontroll: repoet er offentlig.
 */
export type FeatureId = "ruter" | "konto";

export interface FeatureConfig {
  readonly id: FeatureId;
  readonly released: boolean;
}

export const FEATURES: Readonly<Record<FeatureId, FeatureConfig>> = {
  ruter: { id: "ruter", released: false },
  konto: { id: "konto", released: false },
};

export function isFeatureId(value: unknown): value is FeatureId {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(FEATURES, value);
}
