import { describe, expect, it } from "vitest";
import {
  DEFAULT_TOUR_SETTINGS,
  TOUR_SETTINGS_STORAGE_KEY,
  isValidSpeed,
  loadTourSettings,
  saveTourSettings,
} from "@/lib/preferences/tour-settings";
import { sumAscent, type ElevationProfile } from "@/lib/routes/elevation";
import { downhillKm, estimateTime, formatDuration } from "@/lib/routes/time-estimate";

/** Profil med prøver hver 20. meter mellom oppgitte [km, moh.]. */
function profile(...corners: [number, number][]): ElevationProfile {
  const totalKm = corners[corners.length - 1][0];
  const samples = Array.from({ length: Math.round(totalKm / 0.02) + 1 }, (_, i) => {
    const km = i * 0.02;
    const next = Math.max(
      1,
      corners.findIndex(([at]) => at >= km - 1e-9),
    );
    const [aKm, aM] = corners[next - 1];
    const [bKm, bM] = corners[next];
    return {
      lat: 61,
      lng: 7,
      distanceKm: km,
      elevationM: aM + ((bM - aM) * (km - aKm)) / (bKm - aKm),
    };
  });
  const elevations = samples.map(({ elevationM }) => elevationM);
  return {
    samples,
    ...sumAscent(elevations),
    highestM: Math.max(...elevations),
    lowestM: Math.min(...elevations),
  };
}

function memoryStorage(initial?: string) {
  const data = new Map(initial ? [[TOUR_SETTINGS_STORAGE_KEY, initial]] : []);
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

describe("tidsanslag (Spec 23, del 8)", () => {
  it("gir eksempelet i spesifikasjonen", () => {
    const time = estimateTime(
      profile([0, 100], [6, 900], [12, 100]),
      DEFAULT_TOUR_SETTINGS,
    );
    expect(time.upHours).toBeCloseTo(3.5, 5);
    expect(time.downHours).toBeCloseTo(1.4, 5);
    expect(formatDuration(time.totalHours)).toBe("ca. 4 t 50 min");
  });

  it("regner bare opp og bare ned", () => {
    const up = estimateTime(profile([0, 0], [4, 400]), DEFAULT_TOUR_SETTINGS);
    expect(up.upHours).toBeCloseTo(2, 5);
    expect(up.downHours).toBe(0);
    const down = estimateTime(profile([0, 400], [4, 0]), DEFAULT_TOUR_SETTINGS);
    expect(down.upHours).toBeCloseTo(0, 5);
    expect(down.downHours).toBeCloseTo(0.8, 5);
  });

  it("regner flatt og småkupert terreng med farten på flatmark", () => {
    // 5 km flatt vann etter en nedkjøring skal ikke gå i nedkjøringsfart.
    expect(downhillKm(profile([0, 300], [2, 0], [7, 0]))).toBeCloseTo(2, 5);
    expect(downhillKm(profile([0, 100], [5, 40]))).toBe(0);
  });

  it("følger brukerens fart", () => {
    const route = profile([0, 100], [6, 900], [12, 100]);
    const time = estimateTime(route, { upKmh: 2, downKmh: 5 });
    expect(time.totalHours).toBeCloseTo(7 + 2.8, 5);
  });

  it("runder av til nærmeste 10 minutter", () => {
    expect(formatDuration(3.5)).toBe("ca. 3 t 30 min");
    expect(formatDuration(1.99)).toBe("ca. 2 t");
    expect(formatDuration(0.5)).toBe("ca. 30 min");
    expect(formatDuration(0.05)).toBe("under 10 min");
    expect(formatDuration(0)).toBe("–");
  });

  it("holder farten innenfor grensene og husker den", () => {
    expect(isValidSpeed("upKmh", 0.5)).toBe(false);
    expect(isValidSpeed("upKmh", 10.5)).toBe(false);
    expect(isValidSpeed("downKmh", 30)).toBe(true);
    expect(isValidSpeed("downKmh", NaN)).toBe(false);
    const storage = memoryStorage();
    expect(saveTourSettings(storage, { upKmh: 3.5, downKmh: 12 })).toBe(true);
    expect(loadTourSettings(storage)).toEqual({ upKmh: 3.5, downKmh: 12 });
  });

  it("bruker standardfart når lageret er skadet eller verdien ugyldig", () => {
    expect(loadTourSettings(memoryStorage("{"))).toEqual(DEFAULT_TOUR_SETTINGS);
    expect(loadTourSettings(memoryStorage('{"version":2,"upKmh":3}'))).toEqual(
      DEFAULT_TOUR_SETTINGS,
    );
    expect(loadTourSettings(memoryStorage('{"version":1,"upKmh":99,"downKmh":6}'))).toEqual(
      { upKmh: DEFAULT_TOUR_SETTINGS.upKmh, downKmh: 6 },
    );
  });
});
