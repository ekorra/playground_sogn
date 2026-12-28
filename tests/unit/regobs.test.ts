import { describe, expect, it } from "vitest";
import { SOGNDAL_BBOX } from "@/config/sogndal";
import {
  buildRegobsSearchBody,
  filterRegobsFeatures,
  normalizeRegobsObservations,
  normalizeRegobsRegistration,
  parseObservationCategory,
  parseObservationsDays,
} from "@/lib/avalanche/regobs";

const SAMPLE_REGOBS_LIST = [
  {
    RegId: 500101,
    GeoHazardTID: 10,
    DtObsTime: "2026-12-23T10:15:00+01:00",
    DtRegTime: "2026-12-23T10:25:00+01:00",
    ObserverGroupName: "Sogndal Fjellsport",
    Observer: {
      NickName: "Fjellgeit",
      CompetenceLevelName: "***",
    },
    ObsLocation: {
      LocationName: "Blåfjell",
      MunicipalName: "Sogndal",
      Height: 1180,
      ForecastRegionName: "Indre Sogn",
      Latitude: 61.28,
      Longitude: 7.05,
    },
    DangerObs: [
      {
        DangerSignName: "Skytende sprekker",
        Comment: "Sprekking 10 meter i fersk fokksnø.",
      },
    ],
    SnowSurfaceObservation: {
      SnowDepth: 0.9,
      NewSnowDepth24: 0.29,
      SnowDriftName: "Moderat",
    },
    Attachments: [
      {
        AttachmentId: 901,
        Photographer: "Fjellgeit",
        Copyright: "CC BY 4.0",
        Comment: "Sprekk i leside",
        Aspect: 350,
        UrlFormats: {
          Thumbnail: "https://api.regobs.no/images/901-thumb.jpg",
          Medium: "https://api.regobs.no/images/901-med.jpg",
          Large: "https://api.regobs.no/images/901-large.jpg",
          Original: "https://api.regobs.no/images/901-orig.jpg",
        },
      },
      {
        AttachmentId: 902,
        Url: "http://insecure.example.com/photo.jpg",
      },
    ],
  },
  {
    RegId: 500102,
    GeoHazardTID: 10,
    DtObsTime: "2026-12-23T12:00:00+01:00",
    Observer: {
      NickName: "Skitur",
    },
    ObsLocation: {
      LocationName: "Kambafjell",
      MunicipalName: "Sogndal",
      Latitude: 61.32,
      Longitude: 6.95,
    },
    AvalancheActivityObs2: [
      {
        EstimatedNumName: "Ett (1)",
        AvalancheExtName: "Tørre flakskred",
        DestructiveSizeName: "2 - Middels",
        Comment: "Nylig løsnet i nordvendt heng.",
      },
    ],
    WeatherObservation: {
      AirTemperature: -4.5,
      WindSpeed: 8,
      WindDirectionName: "S",
      PrecipitationName: "Lett snø",
    },
  },
  {
    // Summary-only registration
    RegId: 500103,
    DtObsTime: "2026-12-22T09:00:00+01:00",
    ObsLocation: {
      LocationName: "Hodlekve",
      Latitude: 61.27,
      Longitude: 6.98,
    },
    Summaries: [{ RegistrationTID: 21 }],
  },
  {
    // Outside Sogndal bbox -> must be dropped
    RegId: 500104,
    DtObsTime: "2026-12-23T11:00:00+01:00",
    ObsLocation: {
      LocationName: "Tromsø",
      Latitude: 69.65,
      Longitude: 18.96,
    },
    GeneralObservation: {
      ObsHeader: "Utenfor Sogndal",
    },
  },
  {
    // Invalid (0, 0) coordinate -> must be dropped
    RegId: 500105,
    DtObsTime: "2026-12-23T11:00:00+01:00",
    ObsLocation: {
      LocationName: "Nulløy",
      Latitude: 0,
      Longitude: 0,
    },
  },
];

describe("Regobs helpers and GeoJSON normalizer", () => {
  it("validates days and category query parameters", () => {
    expect(parseObservationsDays(null)).toBe(3);
    expect(parseObservationsDays("")).toBe(3);
    expect(parseObservationsDays("1")).toBe(1);
    expect(parseObservationsDays("14")).toBe(14);
    expect(parseObservationsDays("0")).toBeNull();
    expect(parseObservationsDays("15")).toBeNull();
    expect(parseObservationsDays("3.5")).toBeNull();

    expect(parseObservationCategory(null)).toBe("all");
    expect(parseObservationCategory("danger_sign")).toBe("danger_sign");
    expect(parseObservationCategory("unknown")).toBeNull();
  });

  it("builds Regobs v5 POST /Search payload constrained to snow and Sogndal bbox", () => {
    const now = new Date("2026-12-23T12:00:00Z");
    const body = buildRegobsSearchBody(3, now, SOGNDAL_BBOX);

    expect(body.SelectedGeoHazards).toEqual([10]);
    expect(body.LangKey).toBe(1);
    expect(body.NumberOfRecords).toBe(100);
    expect(body.OrderBy).toBe("DtObsTime");
    expect(body.AscendingOrder).toBe(false);
    expect(body.ToDtObsTime).toBe("2026-12-23T12:00:00.000Z");
    expect(body.FromDtObsTime).toBe("2026-12-20T12:00:00.000Z");
    expect(body.Extent).toEqual({
      TopLeft: { Latitude: SOGNDAL_BBOX.maxLat, Longitude: SOGNDAL_BBOX.minLon },
      BottomRight: { Latitude: SOGNDAL_BBOX.minLat, Longitude: SOGNDAL_BBOX.maxLon },
    });
  });

  it("converts registrations to sorted GeoJSON, drops invalid coords and non-HTTPS images", () => {
    const result = normalizeRegobsObservations(SAMPLE_REGOBS_LIST, {
      days: 3,
      now: new Date("2026-12-23T12:00:00Z"),
    });

    expect(result.type).toBe("FeatureCollection");
    expect(result.meta.totalCount).toBe(3);
    expect(result.meta.filteredCount).toBe(3);
    expect(result.features.map((f) => f.id)).toEqual([500102, 500101, 500103]);

    const activity = result.features[0];
    expect(activity.geometry).toEqual({ type: "Point", coordinates: [6.95, 61.32] });
    expect(activity.properties.primaryCategory).toBe("avalanche_activity");
    expect(activity.properties.categories).toEqual(["avalanche_activity", "weather"]);
    expect(activity.properties.regobsUrl).toBe("https://www.regobs.no/Registration/500102");

    const danger = result.features[1];
    expect(danger.properties.primaryCategory).toBe("danger_sign");
    expect(danger.properties.categories).toEqual(["danger_sign", "snow_cover"]);
    expect(danger.properties.observerNickName).toBe("Fjellgeit");
    expect(danger.properties.observerCompetence).toBe("***");
    expect(danger.properties.observerGroupName).toBe("Sogndal Fjellsport");
    expect(danger.properties.elevationM).toBe(1180);
    expect(danger.properties.attachments).toHaveLength(1);
    expect(danger.properties.attachments[0].thumbnailUrl).toBe(
      "https://api.regobs.no/images/901-thumb.jpg",
    );

    const summaryOnly = result.features[2];
    expect(summaryOnly.properties.primaryCategory).toBe("weather");
    expect(summaryOnly.properties.observerNickName).toBe("Anonym observatør");
  });

  it("filters features across primary and secondary categories", () => {
    const base = normalizeRegobsObservations(SAMPLE_REGOBS_LIST, { days: 3 });
    expect(filterRegobsFeatures(base.features, "weather").map((f) => f.id)).toEqual([
      500102,
      500103,
    ]);
    expect(filterRegobsFeatures(base.features, "snow_cover").map((f) => f.id)).toEqual([
      500101,
    ]);

    const filteredResponse = normalizeRegobsObservations(SAMPLE_REGOBS_LIST, {
      days: 3,
      category: "danger_sign",
    });
    expect(filteredResponse.meta.totalCount).toBe(3);
    expect(filteredResponse.meta.filteredCount).toBe(1);
  });
});

describe("snødybde fra Regobs", () => {
  it("regner om fra meter til hele centimeter", () => {
    const feature = normalizeRegobsRegistration(SAMPLE_REGOBS_LIST[0]);
    expect(feature?.properties.details).toContainEqual({
      label: "Snødekke",
      value: "Totaldybde 90 cm · Nysnø 24t 29 cm · Snøfokk: Moderat",
    });
  });
});
