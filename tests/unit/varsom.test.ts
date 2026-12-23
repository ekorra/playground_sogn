import { describe, expect, it } from "vitest";
import { INDRE_SOGN_REGION_ID } from "@/config/avalanche";
import {
  addDaysToIsoDate,
  buildVarsomDetailUrl,
  formatExposedHeight,
  formatOsloDate,
  isWarningExpired,
  normalizeVarsomForecastList,
  normalizeVarsomWarning,
  parseDangerLevel,
  parseRegionId,
  parseValidExpositions,
} from "@/lib/avalanche/varsom";

const SAMPLE_DETAIL_LIST = [
  {
    RegId: 474918,
    RegionId: 3029,
    RegionName: "Indre Sogn",
    DangerLevel: "2",
    DangerLevelName: "2 Moderat",
    MainText: "Vedvarende svake lag av kantkorn i snødekket.\r\n",
    AvalancheDanger: "Mulig å løse ut middels store skred.",
    EmergencyWarning: "Ikke gitt",
    SnowSurface: "Tørr nysnø over skare.",
    CurrentWeaklayers: "Kantkornet snø under skarelag.",
    LatestAvalancheActivity: "\n\n",
    LatestObservations: "Skytende sprekker ved Blåfjell.",
    ValidFrom: "2026-12-23T00:00:00",
    ValidTo: "2026-12-23T23:59:59",
    PublishTime: "2026-12-22T15:53:18.267",
    NextWarningTime: "2026-12-24T16:00:00",
    IsTendency: false,
    AvalancheProblems: [
      {
        AvalancheProblemId: 1,
        AvalancheProblemTypeId: 30,
        AvalancheProblemTypeName: "Vedvarende svakt lag (flakskred)",
        AvalancheExtName: "Tørre flakskred",
        AvalCauseName: "Kantkornet snø under skarelag",
        AvalProbabilityName: "Mulig",
        AvalTriggerSensitivityName: "Lett å løse ut\r\n",
        DestructiveSizeExtId: 2,
        DestructiveSizeExtName: "2 - Middels",
        AvalPropagationName: "Få bratte heng",
        ValidExpositions: "11000001",
        ExposedHeight1: 1200,
        ExposedHeight2: 1200,
        ExposedHeightFill: 1,
        TriggerSenitivityPropagationDestuctiveSizeText:
          "Du kan lett løse ut skred i noen få bratte heng.",
        DangerLevel: 2,
      },
    ],
    AvalancheAdvices: [
      { AdviceID: 0, Text: "Unngå terreng brattere enn 30 grader.  " },
      { AdviceID: 1, Text: "Unngå terrengfeller." },
    ],
  },
  {
    RegId: 475068,
    RegionId: 3029,
    RegionName: "Indre Sogn",
    DangerLevel: "2",
    DangerLevelName: "2 Moderat",
    MainText: "Lokalt ustabile forhold i høyden.",
    EmergencyWarning: "Ikke gitt",
    ValidFrom: "2026-12-25T00:00:00",
    ValidTo: "2026-12-25T23:59:59",
    IsTendency: true,
    AvalancheProblems: null,
    AvalancheAdvices: null,
  },
];

describe("Varsom helpers and parser", () => {
  it("validates regionId and defaults empty input to Indre Sogn (3029)", () => {
    expect(parseRegionId(null)).toBe(INDRE_SOGN_REGION_ID);
    expect(parseRegionId("")).toBe(INDRE_SOGN_REGION_ID);
    expect(parseRegionId("3028")).toBe(3028);
    expect(parseRegionId("3000")).toBeNull();
    expect(parseRegionId("3100")).toBeNull();
    expect(parseRegionId("3029abc")).toBeNull();
  });

  it("parses danger level from both string and numeric values", () => {
    expect(parseDangerLevel("0")).toBe(0);
    expect(parseDangerLevel("3")).toBe(3);
    expect(parseDangerLevel(5)).toBe(5);
    expect(parseDangerLevel("6")).toBe(0);
    expect(parseDangerLevel(-1)).toBe(0);
    expect(parseDangerLevel(null)).toBe(0);
  });

  it("parses 8-character ValidExpositions bitstrings to Norwegian compass directions", () => {
    expect(parseValidExpositions("11000001")).toEqual(["N", "NØ", "NV"]);
    expect(parseValidExpositions("00111000")).toEqual(["Ø", "SØ", "S"]);
    expect(parseValidExpositions("11111111")).toEqual([
      "N",
      "NØ",
      "Ø",
      "SØ",
      "S",
      "SV",
      "V",
      "NV",
    ]);
    expect(parseValidExpositions("101")).toEqual([]);
    expect(parseValidExpositions(null)).toEqual([]);
  });

  it("formats ExposedHeightFill modes 0 through 4", () => {
    expect(formatExposedHeight(0, 0, 0).label).toBe("Ikke oppgitt");
    expect(formatExposedHeight(1, 0, 0).label).toBe("Alle høyder");
    expect(formatExposedHeight(1, 1100, 1100).label).toBe("Over 1100 moh");
    expect(formatExposedHeight(2, 900, 0).label).toBe("Under 900 moh");
    expect(formatExposedHeight(3, 1200, 700).label).toBe(
      "Over 1200 moh og under 700 moh",
    );
    expect(formatExposedHeight(4, 1400, 800).label).toBe("800–1400 moh");
  });

  it("evaluates expiry using Europe/Oslo local time for naive NVE timestamps", () => {
    // 2026-12-23T22:30:00Z == 2026-12-23T23:30:00 in Europe/Oslo (CET, UTC+1) -> still active
    expect(isWarningExpired("2026-12-23T23:59:59", new Date("2026-12-23T22:30:00Z"))).toBe(
      false,
    );
    // 2026-12-23T23:01:00Z == 2026-12-24T00:01:00 in Europe/Oslo -> expired
    expect(isWarningExpired("2026-12-23T23:59:59", new Date("2026-12-23T23:01:00Z"))).toBe(
      true,
    );
    // Explicit UTC timestamp comparison
    expect(
      isWarningExpired("2026-12-23T12:00:00Z", new Date("2026-12-23T12:01:00Z")),
    ).toBe(true);
  });

  it("formats Oslo dates and builds Varsom v6.3.2 detail URL", () => {
    const osloDate = formatOsloDate(new Date("2026-12-23T23:30:00Z"));
    expect(osloDate).toBe("2026-12-24");
    expect(addDaysToIsoDate("2026-12-30", 2)).toBe("2027-01-01");
    expect(buildVarsomDetailUrl(3029, "2026-12-23", "2026-12-25")).toBe(
      "https://api01.nve.no/hydrology/forecast/avalanche/v6.3.2/api/AvalancheWarningByRegion/Detail/3029/1/2026-12-23/2026-12-25",
    );
  });

  it("normalizes Indre Sogn detail warnings including typos, CRLF trimming and tendency nulls", () => {
    const now = new Date("2026-12-23T10:00:00Z");
    const response = normalizeVarsomForecastList(SAMPLE_DETAIL_LIST, 3029, now);

    expect(response.regionName).toBe("Indre Sogn");
    expect(response.days).toHaveLength(2);
    expect(response.current?.regId).toBe(474918);
    expect(response.current?.dangerLevel).toBe(2);
    expect(response.current?.mainText).toBe("Vedvarende svake lag av kantkorn i snødekket.");
    expect(response.current?.emergencyWarning).toBeNull();
    expect(response.current?.latestAvalancheActivity).toBeNull();
    expect(response.current?.isExpired).toBe(false);
    expect(response.current?.isNotAssessed).toBe(false);
    expect(response.current?.varsomUrl).toBe(
      "https://www.varsom.no/snoskred/varsling/varsel/Indre%20Sogn/",
    );

    const problem = response.current?.problems[0];
    expect(problem?.triggerSensitivityName).toBe("Lett å løse ut");
    expect(problem?.validExpositions).toEqual(["N", "NØ", "NV"]);
    expect(problem?.exposedHeight.label).toBe("Over 1200 moh");
    expect(problem?.summaryText).toBe("Du kan lett løse ut skred i noen få bratte heng.");
    expect(problem?.dangerLevel).toBe(2);
    expect(response.current?.advices).toHaveLength(2);

    const tendency = response.days[1];
    expect(tendency.isTendency).toBe(true);
    expect(tendency.problems).toEqual([]);
    expect(tendency.advices).toEqual([]);
  });

  it("marks danger level 0 as not assessed and handles expired fallback", () => {
    const normalized = normalizeVarsomWarning(
      {
        RegId: 1,
        RegionId: 3029,
        RegionName: "Indre Sogn",
        DangerLevel: "0",
        MainText: "Ikke vurdert",
        ValidFrom: "2026-12-20T00:00:00",
        ValidTo: "2026-12-20T23:59:59",
      },
      new Date("2026-12-23T12:00:00Z"),
    );

    expect(normalized?.isNotAssessed).toBe(true);
    expect(normalized?.isExpired).toBe(true);

    const response = normalizeVarsomForecastList(
      [
        {
          RegId: 1,
          RegionId: 3029,
          RegionName: "Indre Sogn",
          DangerLevel: "1",
          ValidFrom: "2026-12-20T00:00:00",
          ValidTo: "2026-12-20T23:59:59",
        },
      ],
      3029,
      new Date("2026-12-23T12:00:00Z"),
    );
    expect(response.current?.regId).toBe(1);
    expect(response.current?.isExpired).toBe(true);
  });
});
