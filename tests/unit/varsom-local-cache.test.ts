import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  type VarsomLocalCacheEntry,
  getVarsomCacheKey,
  loadVarsomCache,
  saveVarsomCache,
  shouldRefetchVarsomCache,
} from "@/lib/avalanche/varsom-local-cache";
import type { AvalancheForecastResponse } from "@/types/avalanche";

function makeStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => Array.from(map.keys())[i] ?? null,
    removeItem: (k) => void map.delete(k),
    setItem: (k, v) => void map.set(k, v),
  };
}

// Vinter: Europe/Oslo = UTC+1
const at = (time: string) => new Date(`2026-12-27T${time}+01:00`);

function day(date: string, extra: Record<string, unknown> = {}) {
  return {
    validFrom: `${date}T00:00:00`,
    validTo: `${date}T23:59:59`,
    nextWarningTime: null,
    isTendency: false,
    ...extra,
  };
}

function makeData(days: ReturnType<typeof day>[]): AvalancheForecastResponse {
  return { days } as unknown as AvalancheForecastResponse;
}

function makeEntry(
  fetchedAtTime: string,
  days: ReturnType<typeof day>[],
  overrides: Partial<VarsomLocalCacheEntry> = {},
): VarsomLocalCacheEntry {
  return {
    version: 1,
    regionId: 3029,
    fetchedAt: at(fetchedAtTime).toISOString(),
    forecastDateOslo: "2026-12-27",
    data: makeData(days),
    ...overrides,
  };
}

const withNext = [
  day("2026-12-27", { nextWarningTime: "2026-12-27T16:00:00" }),
  day("2026-12-28", { isTendency: true }),
];

describe("loadVarsomCache / saveVarsomCache", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { localStorage: makeStorage() });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("lagrer og leser gyldig oppføring", () => {
    const data = makeData([day("2026-12-27")]);
    expect(saveVarsomCache(3029, data, at("09:00:00"))).toBe(true);
    const loaded = loadVarsomCache(3029);
    expect(loaded?.forecastDateOslo).toBe("2026-12-27");
    expect(loaded?.fetchedAt).toBe(at("09:00:00").toISOString());
    expect(loaded?.data.days).toHaveLength(1);
  });

  it("returnerer null for feil regionId", () => {
    saveVarsomCache(3029, makeData([]), at("09:00:00"));
    expect(loadVarsomCache(3030)).toBeNull();
  });

  it("returnerer null for feil version", () => {
    const entry = { ...makeEntry("09:00:00", []), version: 2 };
    window.localStorage.setItem(getVarsomCacheKey(3029), JSON.stringify(entry));
    expect(loadVarsomCache(3029)).toBeNull();
  });

  it("returnerer null for korrupt JSON og ugyldige felt", () => {
    const key = getVarsomCacheKey(3029);
    window.localStorage.setItem(key, "{ikke json");
    expect(loadVarsomCache(3029)).toBeNull();
    window.localStorage.setItem(
      key,
      JSON.stringify(makeEntry("09:00:00", [], { fetchedAt: "xx" })),
    );
    expect(loadVarsomCache(3029)).toBeNull();
    window.localStorage.setItem(
      key,
      JSON.stringify(makeEntry("09:00:00", [], { forecastDateOslo: "i dag" })),
    );
    expect(loadVarsomCache(3029)).toBeNull();
    window.localStorage.setItem(
      key,
      JSON.stringify({ ...makeEntry("09:00:00", []), data: { days: null } }),
    );
    expect(loadVarsomCache(3029)).toBeNull();
  });

  it("tåler utilgjengelig localStorage", () => {
    vi.stubGlobal("window", {
      get localStorage(): Storage {
        throw new Error("denied");
      },
    });
    expect(loadVarsomCache(3029)).toBeNull();
    expect(saveVarsomCache(3029, makeData([]))).toBe(false);
  });

  it("tåler setItem som kaster (kvote)", () => {
    const storage = makeStorage();
    storage.setItem = () => {
      throw new Error("quota");
    };
    vi.stubGlobal("window", { localStorage: storage });
    expect(saveVarsomCache(3029, makeData([]))).toBe(false);
  });

  it("tåler SSR (ingen window)", () => {
    vi.unstubAllGlobals();
    expect(loadVarsomCache(3029)).toBeNull();
    expect(saveVarsomCache(3029, makeData([]))).toBe(false);
  });
});

describe("shouldRefetchVarsomCache", () => {
  it("null → missing", () => {
    expect(shouldRefetchVarsomCache(null, at("12:00:00"))).toEqual({
      shouldRefetch: true,
      reason: "missing",
    });
  });

  it("ugyldig fetchedAt → missing", () => {
    const entry = makeEntry("09:00:00", withNext, { fetchedAt: "xx" });
    expect(shouldRefetchVarsomCache(entry, at("12:00:00")).reason).toBe("missing");
  });

  it("gårsdagens forecastDateOslo → date-rollover", () => {
    const entry = makeEntry("23:50:00", withNext, { forecastDateOslo: "2026-12-26" });
    expect(shouldRefetchVarsomCache(entry, at("00:05:00")).reason).toBe("date-rollover");
  });

  it("08:40 etter henting 08:00 → morning-window; 08:20 → false", () => {
    const entry = makeEntry("08:00:00", withNext);
    expect(shouldRefetchVarsomCache(entry, at("08:40:00")).reason).toBe("morning-window");
    expect(shouldRefetchVarsomCache(entry, at("08:20:00")).shouldRefetch).toBe(false);
  });

  it("10:05 etter henting 09:50 → missed-morning-update", () => {
    const entry = makeEntry("09:50:00", withNext);
    expect(shouldRefetchVarsomCache(entry, at("10:05:00")).reason).toBe(
      "missed-morning-update",
    );
  });

  it("12:00 etter henting 10:15 → false", () => {
    const entry = makeEntry("10:15:00", withNext);
    expect(shouldRefetchVarsomCache(entry, at("12:00:00"))).toEqual({
      shouldRefetch: false,
      reason: null,
    });
  });

  it("16:05 etter henting 14:00 → next-warning-passed (med nextWarningTime)", () => {
    const entry = makeEntry("14:00:00", withNext);
    expect(shouldRefetchVarsomCache(entry, at("16:05:00")).reason).toBe(
      "next-warning-passed",
    );
  });

  it("16:05 etter henting 14:00 uten nextWarningTime → afternoon-window", () => {
    const entry = makeEntry("14:00:00", [day("2026-12-27")]);
    expect(shouldRefetchVarsomCache(entry, at("16:05:00")).reason).toBe(
      "afternoon-window",
    );
  });

  it("16:25 etter henting 16:05 med tendens i morgen → tendency-pending", () => {
    const entry = makeEntry("16:05:00", withNext);
    expect(shouldRefetchVarsomCache(entry, at("16:25:00")).reason).toBe(
      "tendency-pending",
    );
    expect(shouldRefetchVarsomCache(entry, at("16:15:00")).shouldRefetch).toBe(false);
  });

  it("16:25 etter henting 16:05 uten morgendagsvarsel → tendency-pending", () => {
    const entry = makeEntry("16:05:00", [day("2026-12-27")]);
    expect(shouldRefetchVarsomCache(entry, at("16:25:00")).reason).toBe(
      "tendency-pending",
    );
  });

  it("16:25 etter henting 16:05 med fullt varsel i morgen → false", () => {
    const entry = makeEntry("16:05:00", [
      day("2026-12-27", { nextWarningTime: "2026-12-27T16:00:00" }),
      day("2026-12-28", { isTendency: false }),
    ]);
    expect(shouldRefetchVarsomCache(entry, at("16:25:00")).shouldRefetch).toBe(false);
  });

  it("14:30 etter henting 10:15 (> 3 t) → max-age", () => {
    const entry = makeEntry("10:15:00", [day("2026-12-27")]);
    expect(shouldRefetchVarsomCache(entry, at("14:30:00")).reason).toBe("max-age");
  });
});
