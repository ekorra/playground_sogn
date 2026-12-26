import { describe, expect, it } from "vitest";
import { DAY_STRIP_REFERENCE_SPOT_ID, getDayStripReferenceSpot } from "@/config/ski-spots";
import {
  DAY_STRIP_DAYS,
  DAY_STRIP_SNOW_DAY_NOTE,
  buildDayStrip,
  buildDayStripCaption,
  doesSnowDataCoverStrip,
  findAvalancheDayForDate,
  formatFreshSnowCompact,
  formatHistoricBannerText,
  getDayOffsetFromToday,
  getNextDayStripIndex,
  isDayInStrip,
  isHistoricDay,
  rolloverSelectedDay,
} from "@/lib/day-strip";
import type { AvalancheDayForecast, AvalancheForecastResponse } from "@/types/avalanche";
import type { SnowDailyPoint } from "@/types/snow";

const TODAY = "2026-12-25";

function makeAvalancheDay(
  overrides: Partial<AvalancheDayForecast> & Pick<AvalancheDayForecast, "validFrom">,
): AvalancheDayForecast {
  return {
    regId: 100,
    regionId: 3029,
    regionName: "Indre Sogn",
    dangerLevel: 2,
    dangerLevelName: "2 Moderat",
    mainText: "Testvarsel",
    avalancheDanger: null,
    emergencyWarning: null,
    snowSurface: null,
    currentWeakLayers: null,
    latestAvalancheActivity: null,
    latestObservations: null,
    validTo: `${overrides.validFrom.slice(0, 10)}T23:59:59`,
    publishTime: "2026-12-24T15:30:00",
    nextWarningTime: null,
    isTendency: false,
    isExpired: false,
    isNotAssessed: false,
    problems: [],
    advices: [],
    varsomUrl: "https://www.varsom.no/snoskred/varsling/varsel/Indre%20Sogn/",
    ...overrides,
  };
}

function makeForecast(days: readonly AvalancheDayForecast[]): AvalancheForecastResponse {
  return {
    regionId: 3029,
    regionName: "Indre Sogn",
    fetchedAt: "2026-12-25T10:00:00.000Z",
    stale: false,
    varsomUrl: "https://www.varsom.no/snoskred/varsling/varsel/Indre%20Sogn/",
    attribution: "Varsler fra Varsom",
    disclaimer: "Alltid sjekk offisielt varsel på varsom.no.",
    current: days[0] ?? null,
    days,
  };
}

describe("day-strip reference spot and captions", () => {
  it("uses updated Rindabotn coordinates as default reference spot", () => {
    expect(DAY_STRIP_REFERENCE_SPOT_ID).toBe("rindabotn");
    const spot = getDayStripReferenceSpot();
    expect(spot.id).toBe("rindabotn");
    expect(spot.name).toBe("Rindabotn");
    expect(spot.lat).toBe(61.29176);
    expect(spot.lon).toBe(6.9646);
    expect(spot.elevationM).toBe(644);
  });

  it("includes place name and verified seNorge 07-to-next-day-07 snow-day note in caption", () => {
    const caption = buildDayStripCaption("Rindabotn");
    expect(caption.summary).toBe("Faregrad for Indre Sogn. Nysnø ved Rindabotn (cm).");
    expect(caption.snowDayNote).toBe(DAY_STRIP_SNOW_DAY_NOTE);
    expect(caption.snowDayNote).toContain("kl. 07 denne dagen til kl. 07 neste dag");

    expect(buildDayStripCaption("Hodlekve").summary).toBe(
      "Faregrad for Indre Sogn. Nysnø ved Hodlekve (cm).",
    );
    expect(buildDayStripCaption("   ").summary).toBe(
      "Faregrad for Indre Sogn. Nysnø ved Rindabotn (cm).",
    );
  });
});

describe("buildDayStrip", () => {
  it("builds 10 days with forecast, tendency, not-assessed, none, and exact Norwegian aria-labels", () => {
    const forecast = makeForecast([
      makeAvalancheDay({
        regId: 1,
        validFrom: "2026-12-25T00:00:00",
        dangerLevel: 2,
        dangerLevelName: "2 Moderat",
      }),
      makeAvalancheDay({
        regId: 2,
        validFrom: "2026-12-26T00:00:00",
        dangerLevel: 0,
        dangerLevelName: "0 Ikke vurdert",
        isNotAssessed: true,
      }),
      makeAvalancheDay({
        regId: 3,
        validFrom: "2026-12-27T00:00:00",
        dangerLevel: 3,
        dangerLevelName: "3 Betydelig",
        isTendency: true,
      }),
    ]);

    const snowDaily: SnowDailyPoint[] = [
      { date: "2026-12-25", snowDepthCm: 60, freshSnowCm: 0, isForecast: false },
      { date: "2026-12-26", snowDepthCm: 68, freshSnowCm: null, isForecast: true },
      { date: "2026-12-27", snowDepthCm: 90, freshSnowCm: 22, isForecast: true },
    ];

    const items = buildDayStrip({ today: TODAY, forecast, snowDaily });
    expect(items).toHaveLength(DAY_STRIP_DAYS);
    expect(items[0].date).toBe("2026-12-25");
    expect(items[9].date).toBe("2027-01-03");

    expect(items[0].isToday).toBe(true);
    expect(items[0].mobileLabel).toBe("I dag");
    expect(items[0].dangerStatus).toBe("forecast");
    expect(items[0].dangerLevel).toBe(2);
    expect(items[0].freshSnowCm).toBe(0);
    expect(items[0].ariaLabel).toBe(
      "fredag 25. desember, faregrad 2 moderat, 0 cm nysnø",
    );

    expect(items[1].isToday).toBe(false);
    expect(items[1].dangerStatus).toBe("not-assessed");
    expect(items[1].dangerLevel).toBe(0);
    expect(items[1].freshSnowCm).toBeNull();
    expect(items[1].ariaLabel).toBe(
      "lørdag 26. desember, faregrad ikke vurdert, nysnø mangler",
    );

    expect(items[2].dangerStatus).toBe("tendency");
    expect(items[2].dangerLevel).toBe(3);
    expect(items[2].freshSnowCm).toBe(22);
    expect(items[2].ariaLabel).toBe(
      "søndag 27. desember, faregrad 3 betydelig, tendens, 22 cm nysnø",
    );

    expect(items[3].dangerStatus).toBe("none");
    expect(items[3].dangerLevel).toBeNull();
    expect(items[3].ariaLabel).toBe(
      "mandag 28. desember, ikke varslet ennå, nysnø mangler",
    );
  });

  it("marks first 3 days as error when Varsom fails while keeping snow visible", () => {
    const snowDaily: SnowDailyPoint[] = [
      { date: "2026-12-25", snowDepthCm: 60, freshSnowCm: 5, isForecast: false },
      { date: "2026-12-26", snowDepthCm: 65, freshSnowCm: 8, isForecast: true },
      { date: "2026-12-27", snowDepthCm: 75, freshSnowCm: 10, isForecast: true },
      { date: "2026-12-28", snowDepthCm: 80, freshSnowCm: 4, isForecast: true },
    ];

    const items = buildDayStrip({
      today: TODAY,
      forecast: null,
      forecastError: true,
      snowDaily,
    });

    expect(items[0].dangerStatus).toBe("error");
    expect(items[1].dangerStatus).toBe("error");
    expect(items[2].dangerStatus).toBe("error");
    expect(items[3].dangerStatus).toBe("none");
    expect(items[0].freshSnowCm).toBe(5);
    expect(items[0].ariaLabel).toContain("faregrad utilgjengelig");
    expect(items[0].ariaLabel).toContain("5 cm nysnø");
  });

  it("marks first 3 days as loading while Varsom loads and marks snow loading/error honestly", () => {
    const loadingItems = buildDayStrip({
      today: TODAY,
      forecast: null,
      forecastLoading: true,
      snowDaily: null,
      snowLoading: true,
    });
    expect(loadingItems[0].dangerStatus).toBe("loading");
    expect(loadingItems[2].dangerStatus).toBe("loading");
    expect(loadingItems[3].dangerStatus).toBe("none");
    expect(loadingItems[0].ariaLabel).toContain("faregrad laster");
    expect(loadingItems[0].ariaLabel).toContain("nysnø laster");

    const snowErrItems = buildDayStrip({
      today: TODAY,
      forecast: makeForecast([
        makeAvalancheDay({ validFrom: "2026-12-25T00:00:00", dangerLevel: 1 }),
      ]),
      snowDaily: null,
      snowError: true,
    });
    expect(snowErrItems[0].dangerStatus).toBe("forecast");
    expect(snowErrItems[0].freshSnowCm).toBeNull();
    expect(snowErrItems[0].ariaLabel).toContain("nysnø utilgjengelig");
  });

  it("never falls back to index 0 when looking up avalanche forecast by date", () => {
    const forecast = makeForecast([
      makeAvalancheDay({ regId: 1, validFrom: "2026-12-25T00:00:00" }),
    ]);
    expect(findAvalancheDayForDate(forecast, "2026-12-25")?.regId).toBe(1);
    expect(findAvalancheDayForDate(forecast, "2026-12-28")).toBeNull();
    expect(findAvalancheDayForDate(forecast, "2026-12-18")).toBeNull();
    expect(findAvalancheDayForDate(forecast, "invalid")).toBeNull();
  });
});

describe("day-strip formatting, rollover, and keyboard helpers", () => {
  it("formats compact fresh snow without cm suffix, with en-dash for missing, and avoids -0", () => {
    expect(formatFreshSnowCompact(null)).toBe("–");
    expect(formatFreshSnowCompact(Number.NaN)).toBe("–");
    expect(formatFreshSnowCompact(-0.04)).toBe("0");
    expect(formatFreshSnowCompact(0)).toBe("0");
    expect(formatFreshSnowCompact(22)).toBe("22");
    expect(formatFreshSnowCompact(2.5)).toBe("2,5");
    expect(formatFreshSnowCompact(12.5)).toBe("12,5");
    expect(formatFreshSnowCompact(19.2)).toBe("19,2");
  });

  it("formats historic banner text and checks strip membership", () => {
    expect(formatHistoricBannerText("2026-12-18")).toBe("Viser 18. desember");
    expect(isHistoricDay("2026-12-24", TODAY)).toBe(true);
    expect(isHistoricDay(TODAY, TODAY)).toBe(false);
    expect(isHistoricDay("2026-12-26", TODAY)).toBe(false);
    expect(isDayInStrip(TODAY, TODAY)).toBe(true);
    expect(isDayInStrip("2027-01-03", TODAY)).toBe(true);
    expect(isDayInStrip("2027-01-04", TODAY)).toBe(false);
    expect(isDayInStrip("2026-12-24", TODAY)).toBe(false);
    expect(getDayOffsetFromToday("2026-12-27", TODAY)).toBe(2);
    expect(getDayOffsetFromToday("2026-12-18", TODAY)).toBe(-7);
  });

  it("rolls selectedDay across Oslo midnight when following today and clamps custom days", () => {
    expect(rolloverSelectedDay("2026-12-25", "2026-12-25", "2026-12-26")).toBe(
      "2026-12-26",
    );
    expect(rolloverSelectedDay("2026-12-27", "2026-12-25", "2026-12-26")).toBe(
      "2026-12-27",
    );
    expect(rolloverSelectedDay("2026-12-18", "2026-12-25", "2026-12-26")).toBe(
      "2026-12-18",
    );
    expect(rolloverSelectedDay("2027-01-05", "2026-12-27", "2026-12-23")).toBe(
      "2027-01-01",
    );
    expect(rolloverSelectedDay("2026-12-25", "2026-12-25", "2026-12-25")).toBe(
      "2026-12-25",
    );
  });

  it("supports keyboard arrow/Home/End navigation and checks strip snow coverage", () => {
    expect(getNextDayStripIndex(0, "ArrowLeft", 10)).toBe(0);
    expect(getNextDayStripIndex(2, "ArrowLeft", 10)).toBe(1);
    expect(getNextDayStripIndex(2, "ArrowRight", 10)).toBe(3);
    expect(getNextDayStripIndex(9, "ArrowRight", 10)).toBe(9);
    expect(getNextDayStripIndex(5, "Home", 10)).toBe(0);
    expect(getNextDayStripIndex(5, "End", 10)).toBe(9);
    expect(getNextDayStripIndex(5, "Escape", 10)).toBeNull();
    expect(getNextDayStripIndex(0, "ArrowRight", 0)).toBeNull();

    const fullCover: SnowDailyPoint[] = Array.from({ length: 10 }, (_, idx) => ({
      date: `2026-12-${String(25 + idx).padStart(2, "0")}`,
      snowDepthCm: 50,
      freshSnowCm: 2,
      isForecast: idx > 0,
    })).map((d, idx) =>
      idx >= 7
        ? { ...d, date: `2027-01-0${idx - 6}` }
        : d,
    );
    expect(doesSnowDataCoverStrip(fullCover, TODAY)).toBe(true);
    expect(doesSnowDataCoverStrip(fullCover.slice(0, 7), TODAY)).toBe(false);
    expect(doesSnowDataCoverStrip(null, TODAY)).toBe(false);
  });
});
