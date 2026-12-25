/**
 * Ren høydevurdering og nøytral tekstvelger for å gjengi Varsoms skredproblemer
 * i punktkortet (Spec 14, `task-029`).
 *
 * Tekstene gjengir kun hva varselet oppgir og vurderer aldri terrenget i punktet.
 */

import type {
  AvalancheDayForecast,
  AvalancheProblem,
  ExposedHeightBand,
} from "@/types/avalanche";
import type { ElevationSource } from "@/types/weather";

export type ElevationMatch = "inside" | "outside" | "unknown";

/** Usikkerhetsmargin for omtrentlig høyde fra MET sin værmodell (meter). */
export const MET_MODEL_UNCERTAINTY_M = 100;

export const POINT_AVALANCHE_TEXT = {
  loading: "Henter skredvarsel fra Varsom…",
  error: "Skredvarsel er ikke tilgjengelig akkurat nå. Sjekk varsom.no.",
  noForecast: "Varsom varsler for i dag og to dager frem.",
  tendency: "Tendens, uten detaljer om skredproblemer.",
  notAssessed: "Varselet har ikke vurdert faregrad for denne dagen. Les hele varselet.",
  noProblems: "Ingen spesifikke skredproblemer er oppgitt. Les hele varselet.",
  allOutside:
    "Skredproblemene i varselet er oppgitt for andre høyder. Skred kan likevel løsne ovenfor deg.",
  unknownHeight: "Varselet oppgir ikke høyde for alle problemene. Les hele varselet.",
  additionalUnknown: "Høyde er ikke oppgitt for alle problemene. Les hele varselet.",
} as const;

export interface MatchProblemElevationOptions {
  readonly elevationSource?: ElevationSource | null;
}

function isFiniteElevation(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isWithinUncertaintyMargin(
  elevationM: number,
  boundM: number,
  marginM: number,
): boolean {
  return marginM > 0 && Math.abs(elevationM - boundM) < marginM;
}

/**
 * Vurderer om et punkts høyde ligger innenfor (`inside`), utenfor (`outside`),
 * eller ikke kan avgjøres (`unknown`) mot et skredproblems `ExposedHeightBand`.
 *
 * `fill`-koder følger `formatExposedHeight` i `src/lib/avalanche/varsom.ts`:
 * - 1: over `height1M` (eller alle høyder når `height1M` er `null`)
 * - 2: under `height1M`
 * - 3: over øvre og under nedre grense
 * - 4: mellom nedre og øvre grense
 * - 0 eller manglende påkrevde grenser: alltid `unknown`
 *
 * Ved `elevationSource === "met-model"` behandles høyden som omtrentlig, og
 * punkter nærmere enn 100 m fra en høydegrense gir `unknown`.
 */
export function matchProblemElevation(
  band: ExposedHeightBand,
  elevationM: number | null,
  options?: MatchProblemElevationOptions,
): ElevationMatch {
  if (!isFiniteElevation(elevationM)) {
    return "unknown";
  }

  const marginM =
    options?.elevationSource === "met-model" ? MET_MODEL_UNCERTAINTY_M : 0;
  const h1 = isFiniteElevation(band.height1M) ? band.height1M : null;
  const h2 = isFiniteElevation(band.height2M) ? band.height2M : null;

  switch (band.fill) {
    case 1: {
      if (h1 === null) {
        return "inside";
      }
      if (isWithinUncertaintyMargin(elevationM, h1, marginM)) {
        return "unknown";
      }
      return elevationM >= h1 ? "inside" : "outside";
    }
    case 2: {
      if (h1 === null) {
        return "unknown";
      }
      if (isWithinUncertaintyMargin(elevationM, h1, marginM)) {
        return "unknown";
      }
      return elevationM <= h1 ? "inside" : "outside";
    }
    case 3: {
      if (h1 === null || h2 === null) {
        return "unknown";
      }
      const lower = Math.min(h1, h2);
      const upper = Math.max(h1, h2);
      if (
        isWithinUncertaintyMargin(elevationM, lower, marginM) ||
        isWithinUncertaintyMargin(elevationM, upper, marginM)
      ) {
        return "unknown";
      }
      return elevationM >= upper || elevationM <= lower ? "inside" : "outside";
    }
    case 4: {
      if (h1 === null || h2 === null) {
        return "unknown";
      }
      const lower = Math.min(h1, h2);
      const upper = Math.max(h1, h2);
      if (
        isWithinUncertaintyMargin(elevationM, lower, marginM) ||
        isWithinUncertaintyMargin(elevationM, upper, marginM)
      ) {
        return "unknown";
      }
      return elevationM >= lower && elevationM <= upper ? "inside" : "outside";
    }
    case 0:
    default:
      return "unknown";
  }
}

function lowerFirst(value: string): string {
  if (!value) return value;
  return value.charAt(0).toLowerCase() + value.slice(1);
}

function formatHeightPhrase(band: ExposedHeightBand): string {
  const raw = band.label.trim();
  if (!raw || raw.toLowerCase() === "ikke oppgitt") {
    return "";
  }
  const normalized = lowerFirst(raw).replace(/\bmoh\.?$/i, "moh");
  return ` ${normalized}`;
}

function joinNorwegianList(items: readonly string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} og ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} og ${items[items.length - 1]}`;
}

function formatInsideProblemText(problem: AvalancheProblem): string {
  const name = lowerFirst(problem.problemTypeName.trim());
  const heightPhrase = formatHeightPhrase(problem.exposedHeight);
  return `${name}${heightPhrase}`;
}

export type PointAvalancheStatus =
  | "loading"
  | "error"
  | "no-forecast"
  | "tendency"
  | "not-assessed"
  | "no-problems"
  | "inside"
  | "outside"
  | "unknown";

export interface PointAvalancheSummaryInput {
  readonly day: AvalancheDayForecast | null;
  readonly elevationM: number | null;
  readonly elevationSource?: ElevationSource | null;
  readonly loading?: boolean;
  readonly hasError?: boolean;
}

export interface PointAvalancheSummary {
  readonly status: PointAvalancheStatus;
  readonly text: string;
  readonly secondaryText: string | null;
  readonly insideProblems: readonly AvalancheProblem[];
  readonly outsideCount: number;
  readonly unknownCount: number;
}

/**
 * Velger ordrett, nøktern tekst for skreddelen i punktkortet ut fra valgt dag
 * og punktets høyde (Spec 14).
 */
export function summarizeAvalancheForPoint({
  day,
  elevationM,
  elevationSource = null,
  loading = false,
  hasError = false,
}: PointAvalancheSummaryInput): PointAvalancheSummary {
  if (loading && !day) {
    return {
      status: "loading",
      text: POINT_AVALANCHE_TEXT.loading,
      secondaryText: null,
      insideProblems: [],
      outsideCount: 0,
      unknownCount: 0,
    };
  }

  if (hasError && !day) {
    return {
      status: "error",
      text: POINT_AVALANCHE_TEXT.error,
      secondaryText: null,
      insideProblems: [],
      outsideCount: 0,
      unknownCount: 0,
    };
  }

  if (!day) {
    return {
      status: "no-forecast",
      text: POINT_AVALANCHE_TEXT.noForecast,
      secondaryText: null,
      insideProblems: [],
      outsideCount: 0,
      unknownCount: 0,
    };
  }

  if (day.isTendency) {
    return {
      status: "tendency",
      text: POINT_AVALANCHE_TEXT.tendency,
      secondaryText: null,
      insideProblems: [],
      outsideCount: 0,
      unknownCount: 0,
    };
  }

  if (day.dangerLevel === 0 || day.isNotAssessed) {
    return {
      status: "not-assessed",
      text: POINT_AVALANCHE_TEXT.notAssessed,
      secondaryText: null,
      insideProblems: [],
      outsideCount: 0,
      unknownCount: 0,
    };
  }

  if (day.problems.length === 0) {
    return {
      status: "no-problems",
      text: POINT_AVALANCHE_TEXT.noProblems,
      secondaryText: null,
      insideProblems: [],
      outsideCount: 0,
      unknownCount: 0,
    };
  }

  const insideProblems: AvalancheProblem[] = [];
  let outsideCount = 0;
  let unknownCount = 0;

  for (const problem of day.problems) {
    const match = matchProblemElevation(problem.exposedHeight, elevationM, {
      elevationSource,
    });
    if (match === "inside") {
      insideProblems.push(problem);
    } else if (match === "outside") {
      outsideCount += 1;
    } else {
      unknownCount += 1;
    }
  }

  if (insideProblems.length > 0) {
    const phrases = insideProblems.map(formatInsideProblemText);
    return {
      status: "inside",
      text: `I høydelaget varselet gjelder: ${joinNorwegianList(phrases)}.`,
      secondaryText:
        unknownCount > 0 ? POINT_AVALANCHE_TEXT.additionalUnknown : null,
      insideProblems,
      outsideCount,
      unknownCount,
    };
  }

  if (unknownCount > 0) {
    return {
      status: "unknown",
      text: POINT_AVALANCHE_TEXT.unknownHeight,
      secondaryText: null,
      insideProblems: [],
      outsideCount,
      unknownCount,
    };
  }

  return {
    status: "outside",
    text: POINT_AVALANCHE_TEXT.allOutside,
    secondaryText: null,
    insideProblems: [],
    outsideCount,
    unknownCount,
  };
}
