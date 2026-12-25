import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  MET_MODEL_UNCERTAINTY_M,
  POINT_AVALANCHE_TEXT,
  matchProblemElevation,
  summarizeAvalancheForPoint,
} from "@/lib/avalanche/elevation-match";
import type {
  AvalancheDayForecast,
  AvalancheProblem,
  ExposedHeightBand,
} from "@/types/avalanche";

const ROOT = process.cwd();
const FORBIDDEN_REASSURANCE_RE = /\b(trygt|lav risiko|greit)\b/i;

function makeBand(
  fill: ExposedHeightBand["fill"],
  height1M: number | null,
  height2M: number | null,
  label: string,
): ExposedHeightBand {
  return { fill, height1M, height2M, label };
}

function makeProblem(overrides: Partial<AvalancheProblem> = {}): AvalancheProblem {
  return {
    id: 1,
    problemTypeId: 30,
    problemTypeName: "Vedvarende svakt lag",
    avalancheExtName: "Flakskred",
    causeName: "Kantkorn",
    probabilityName: null,
    triggerSensitivityName: "Lett å løse ut",
    destructiveSizeId: 3,
    destructiveSizeName: "3 - Stort",
    propagationName: "Noen bratte heng",
    validExpositions: ["NV", "N", "NØ"],
    exposedHeight: makeBand(1, 1100, null, "Over 1100 moh"),
    summaryText: null,
    dangerLevel: 3,
    ...overrides,
  };
}

function makeDay(overrides: Partial<AvalancheDayForecast> = {}): AvalancheDayForecast {
  return {
    regId: 1001,
    regionId: 3029,
    regionName: "Indre Sogn",
    dangerLevel: 2,
    dangerLevelName: "2 Moderat",
    mainText: "Det finnes vedvarende svake lag i snødekket.",
    avalancheDanger: null,
    emergencyWarning: null,
    snowSurface: null,
    currentWeakLayers: null,
    latestAvalancheActivity: null,
    latestObservations: null,
    validFrom: "2026-12-25T00:00:00",
    validTo: "2026-12-25T23:59:59",
    publishTime: "2026-12-25T06:00:00",
    nextWarningTime: "2026-12-26T16:00:00",
    isTendency: false,
    isExpired: false,
    isNotAssessed: false,
    problems: [makeProblem()],
    advices: [],
    varsomUrl: "https://www.varsom.no/snoskred/varsling/varsel/Indre%20Sogn/",
    ...overrides,
  };
}

describe("matchProblemElevation", () => {
  it("handles fill=0 and missing point elevation as unknown", () => {
    expect(
      matchProblemElevation(makeBand(0, null, null, "Ikke oppgitt"), 1000),
    ).toBe("unknown");
    expect(
      matchProblemElevation(makeBand(0, 1000, 1500, "Ikke oppgitt"), 1200),
    ).toBe("unknown");
    expect(
      matchProblemElevation(makeBand(1, 1100, null, "Over 1100 moh"), null),
    ).toBe("unknown");
    expect(
      matchProblemElevation(makeBand(1, 1100, null, "Over 1100 moh"), Number.NaN),
    ).toBe("unknown");
  });

  it("handles fill=1 (above height1M, or all elevations when height1M is null)", () => {
    const over1100 = makeBand(1, 1100, null, "Over 1100 moh");
    expect(matchProblemElevation(over1100, 1099)).toBe("outside");
    expect(matchProblemElevation(over1100, 1100)).toBe("inside");
    expect(matchProblemElevation(over1100, 1400)).toBe("inside");

    const allElevations = makeBand(1, null, null, "Alle høyder");
    expect(matchProblemElevation(allElevations, 200)).toBe("inside");
    expect(matchProblemElevation(allElevations, 200, { elevationSource: "met-model" })).toBe(
      "inside",
    );
    expect(matchProblemElevation(allElevations, null)).toBe("unknown");
  });

  it("handles fill=2 (below height1M) and missing bound", () => {
    const under900 = makeBand(2, 900, null, "Under 900 moh");
    expect(matchProblemElevation(under900, 899)).toBe("inside");
    expect(matchProblemElevation(under900, 900)).toBe("inside");
    expect(matchProblemElevation(under900, 901)).toBe("outside");

    expect(
      matchProblemElevation(makeBand(2, null, null, "Ikke oppgitt"), 500),
    ).toBe("unknown");
  });

  it("handles fill=3 (above max and below min), including swapped bounds", () => {
    const band = makeBand(3, 1200, 800, "Over 1200 moh og under 800 moh");
    expect(matchProblemElevation(band, 799)).toBe("inside");
    expect(matchProblemElevation(band, 800)).toBe("inside");
    expect(matchProblemElevation(band, 801)).toBe("outside");
    expect(matchProblemElevation(band, 1000)).toBe("outside");
    expect(matchProblemElevation(band, 1199)).toBe("outside");
    expect(matchProblemElevation(band, 1200)).toBe("inside");
    expect(matchProblemElevation(band, 1500)).toBe("inside");

    const missingSecond = makeBand(3, 1200, null, "Ikke oppgitt");
    expect(matchProblemElevation(missingSecond, 1300)).toBe("unknown");
  });

  it("handles fill=4 (between min and max), including swapped bounds", () => {
    const band = makeBand(4, 1300, 700, "700–1300 moh");
    expect(matchProblemElevation(band, 699)).toBe("outside");
    expect(matchProblemElevation(band, 700)).toBe("inside");
    expect(matchProblemElevation(band, 1000)).toBe("inside");
    expect(matchProblemElevation(band, 1300)).toBe("inside");
    expect(matchProblemElevation(band, 1301)).toBe("outside");

    const missingFirst = makeBand(4, null, 1300, "Ikke oppgitt");
    expect(matchProblemElevation(missingFirst, 1000)).toBe("unknown");
  });

  it("applies 100m uncertainty margin when elevationSource is met-model", () => {
    expect(MET_MODEL_UNCERTAINTY_M).toBe(100);

    const over1100 = makeBand(1, 1100, null, "Over 1100 moh");
    expect(matchProblemElevation(over1100, 1000, { elevationSource: "met-model" })).toBe(
      "outside",
    );
    expect(matchProblemElevation(over1100, 1001, { elevationSource: "met-model" })).toBe(
      "unknown",
    );
    expect(matchProblemElevation(over1100, 1100, { elevationSource: "met-model" })).toBe(
      "unknown",
    );
    expect(matchProblemElevation(over1100, 1199, { elevationSource: "met-model" })).toBe(
      "unknown",
    );
    expect(matchProblemElevation(over1100, 1200, { elevationSource: "met-model" })).toBe(
      "inside",
    );

    const between = makeBand(4, 700, 1300, "700–1300 moh");
    expect(matchProblemElevation(between, 600, { elevationSource: "met-model" })).toBe(
      "outside",
    );
    expect(matchProblemElevation(between, 650, { elevationSource: "met-model" })).toBe(
      "unknown",
    );
    expect(matchProblemElevation(between, 1000, { elevationSource: "met-model" })).toBe(
      "inside",
    );
    expect(matchProblemElevation(between, 1250, { elevationSource: "met-model" })).toBe(
      "unknown",
    );
    expect(matchProblemElevation(between, 1400, { elevationSource: "met-model" })).toBe(
      "outside",
    );

    // Exact sources (kartverket / provided) never trigger uncertainty margin
    expect(matchProblemElevation(over1100, 1100, { elevationSource: "kartverket" })).toBe(
      "inside",
    );
    expect(matchProblemElevation(over1100, 1099, { elevationSource: "provided" })).toBe(
      "outside",
    );
  });
});

describe("summarizeAvalancheForPoint text selection and safety guardrails", () => {
  it("returns verbatim Spec 14 Norwegian texts for every state", () => {
    const inside = summarizeAvalancheForPoint({
      day: makeDay(),
      elevationM: 1258,
      elevationSource: "kartverket",
    });
    expect(inside.status).toBe("inside");
    expect(inside.text).toBe(
      "I høydelaget varselet gjelder: vedvarende svakt lag over 1100 moh.",
    );
    expect(inside.secondaryText).toBeNull();

    const outside = summarizeAvalancheForPoint({
      day: makeDay(),
      elevationM: 500,
      elevationSource: "kartverket",
    });
    expect(outside.status).toBe("outside");
    expect(outside.text).toBe(
      "Skredproblemene i varselet er oppgitt for andre høyder. Skred kan likevel løsne ovenfor deg.",
    );

    const unknown = summarizeAvalancheForPoint({
      day: makeDay({
        problems: [
          makeProblem({
            id: 1,
            exposedHeight: makeBand(1, 1100, null, "Over 1100 moh"),
          }),
          makeProblem({
            id: 2,
            problemTypeName: "Fokksnø",
            exposedHeight: makeBand(0, null, null, "Ikke oppgitt"),
          }),
        ],
      }),
      elevationM: 600,
      elevationSource: "kartverket",
    });
    expect(unknown.status).toBe("unknown");
    expect(unknown.text).toBe(
      "Varselet oppgir ikke høyde for alle problemene. Les hele varselet.",
    );

    const metUncertain = summarizeAvalancheForPoint({
      day: makeDay(),
      elevationM: 1050,
      elevationSource: "met-model",
    });
    expect(metUncertain.status).toBe("unknown");
    expect(metUncertain.text).toBe(
      "Varselet oppgir ikke høyde for alle problemene. Les hele varselet.",
    );

    const noForecast = summarizeAvalancheForPoint({
      day: null,
      elevationM: 900,
    });
    expect(noForecast.status).toBe("no-forecast");
    expect(noForecast.text).toBe("Varsom varsler for i dag og to dager frem.");

    const tendency = summarizeAvalancheForPoint({
      day: makeDay({ isTendency: true, problems: [] }),
      elevationM: 900,
    });
    expect(tendency.status).toBe("tendency");
    expect(tendency.text).toBe("Tendens, uten detaljer om skredproblemer.");

    const loading = summarizeAvalancheForPoint({
      day: null,
      elevationM: 900,
      loading: true,
    });
    expect(loading.status).toBe("loading");

    const error = summarizeAvalancheForPoint({
      day: null,
      elevationM: 900,
      hasError: true,
    });
    expect(error.status).toBe("error");
  });

  it("includes secondary note when one problem matches and another has unknown height", () => {
    const mixed = summarizeAvalancheForPoint({
      day: makeDay({
        problems: [
          makeProblem({ id: 1, exposedHeight: makeBand(1, 1000, null, "Over 1000 moh") }),
          makeProblem({
            id: 2,
            problemTypeName: "Våt løssnø",
            exposedHeight: makeBand(0, null, null, "Ikke oppgitt"),
          }),
        ],
      }),
      elevationM: 1200,
    });
    expect(mixed.status).toBe("inside");
    expect(mixed.text).toBe(
      "I høydelaget varselet gjelder: vedvarende svakt lag over 1000 moh.",
    );
    expect(mixed.secondaryText).toBe(POINT_AVALANCHE_TEXT.additionalUnknown);
  });

  it("never contains forbidden reassuring wording in constants, outputs, or PointCard sources", () => {
    for (const text of Object.values(POINT_AVALANCHE_TEXT)) {
      expect(text).not.toMatch(FORBIDDEN_REASSURANCE_RE);
    }

    const scenarios = [
      summarizeAvalancheForPoint({ day: makeDay(), elevationM: 1300 }),
      summarizeAvalancheForPoint({ day: makeDay(), elevationM: 400 }),
      summarizeAvalancheForPoint({ day: makeDay(), elevationM: null }),
      summarizeAvalancheForPoint({ day: null, elevationM: 800 }),
      summarizeAvalancheForPoint({ day: makeDay({ isTendency: true }), elevationM: 800 }),
      summarizeAvalancheForPoint({
        day: makeDay({ dangerLevel: 0, isNotAssessed: true }),
        elevationM: 800,
      }),
      summarizeAvalancheForPoint({ day: makeDay({ problems: [] }), elevationM: 800 }),
      summarizeAvalancheForPoint({ day: null, elevationM: 800, loading: true }),
      summarizeAvalancheForPoint({ day: null, elevationM: 800, hasError: true }),
    ];

    for (const scenario of scenarios) {
      expect(scenario.text).not.toMatch(FORBIDDEN_REASSURANCE_RE);
      if (scenario.secondaryText) {
        expect(scenario.secondaryText).not.toMatch(FORBIDDEN_REASSURANCE_RE);
      }
    }

    const sourceFiles = [
      "src/lib/avalanche/elevation-match.ts",
      "src/lib/point-card.ts",
      "src/components/point/PointCard.tsx",
      "src/components/point/PointWeather.tsx",
      "src/components/point/PointSnow.tsx",
      "src/components/point/PointAvalanche.tsx",
    ];

    for (const relPath of sourceFiles) {
      const content = fs.readFileSync(path.join(ROOT, relPath), "utf8");
      expect(content, `${relPath} contains forbidden reassuring text`).not.toMatch(
        FORBIDDEN_REASSURANCE_RE,
      );
    }
  });
});
