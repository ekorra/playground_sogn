import { describe, expect, it } from "vitest";
import { SOGNDAL_BBOX } from "@/config/sogndal";
import {
  formatAgeLabel,
  formatCameraAvailabilityReason,
  formatPrecipitationType,
  formatRoadNumber,
  formatWindBearingToCompass,
} from "@/config/vegvesen";
import {
  evaluateCameraFreshness,
  normalizeVegvesenCameraFeature,
  normalizeVegvesenCamerasResponse,
  parseAvailableOnlyParam,
  validateVegvesenImageUrl,
} from "@/lib/vegvesen/cameras";
import { parseVegvesenTimestamp } from "@/lib/vegvesen/ogc";
import {
  evaluateWeatherFreshness,
  normalizeVegvesenWeatherFeature,
  normalizeVegvesenWeatherResponse,
} from "@/lib/vegvesen/weather";

const NOW = new Date("2026-12-23T12:00:00.000Z");
const NOW_MS = NOW.getTime();

describe("Vegvesen config & formatting helpers", () => {
  it("formats Norwegian road numbers", () => {
    expect(formatRoadNumber("E16")).toBe("E16");
    expect(formatRoadNumber("R55")).toBe("Rv 55");
    expect(formatRoadNumber("F55")).toBe("Fv 55");
    expect(formatRoadNumber("K12")).toBe("Kv 12");
    expect(formatRoadNumber("f 614")).toBe("Fv 614");
    expect(formatRoadNumber("R55B")).toBe("Rv 55B");
    expect(formatRoadNumber(null)).toBeNull();
    expect(formatRoadNumber("   ")).toBeNull();
  });

  it("converts wind bearings to Norwegian compass directions", () => {
    expect(formatWindBearingToCompass(0)).toBe("N");
    expect(formatWindBearingToCompass(360)).toBe("N");
    expect(formatWindBearingToCompass(45)).toBe("NØ");
    expect(formatWindBearingToCompass(90)).toBe("Ø");
    expect(formatWindBearingToCompass(135)).toBe("SØ");
    expect(formatWindBearingToCompass(180)).toBe("S");
    expect(formatWindBearingToCompass(225)).toBe("SV");
    expect(formatWindBearingToCompass(270)).toBe("V");
    expect(formatWindBearingToCompass(315)).toBe("NV");
    expect(formatWindBearingToCompass(-90)).toBe("V");
    expect(formatWindBearingToCompass(null)).toBeNull();
    expect(formatWindBearingToCompass(Number.NaN)).toBeNull();
  });

  it("translates DATEX precipitation types and camera availability statuses", () => {
    expect(formatPrecipitationType("rain")).toBe("Regn");
    expect(formatPrecipitationType("snow")).toBe("Snø");
    expect(formatPrecipitationType("sleet")).toBe("Sludd");
    expect(formatPrecipitationType("drizzle")).toBe("Yr");
    expect(formatPrecipitationType("freezingRain")).toBe("Underkjølt regn");
    expect(formatPrecipitationType("hail")).toBe("Hagl");
    expect(formatPrecipitationType("noPrecipitation")).toBe("Ingen nedbør");
    expect(formatPrecipitationType("unknown")).toBe("Ukjent");
    expect(formatPrecipitationType("customCode")).toBe("customCode");
    expect(formatPrecipitationType(null)).toBeNull();

    expect(formatCameraAvailabilityReason("videoOrImagesAvailable")).toBe("Tilgjengelig");
    expect(
      formatCameraAvailabilityReason("videoOrImagesUnavailableDueToCameraFault"),
    ).toBe("Utilgjengelig (kamerafeil)");
    expect(
      formatCameraAvailabilityReason("videoOrImagesUnavailableDueToCommunicationFault"),
    ).toBe("Utilgjengelig (kommunikasjonsfeil)");
    expect(
      formatCameraAvailabilityReason("videoOrImagesUnavailableDueToPowerFault"),
    ).toBe("Utilgjengelig (strømfeil)");
    expect(
      formatCameraAvailabilityReason("videoOrImagesUnavailableDueToMaintenance"),
    ).toBe("Utilgjengelig (vedlikehold)");
    expect(formatCameraAvailabilityReason("videoOrImagesTemporarilyUnavailable")).toBe(
      "Midlertidig utilgjengelig",
    );
    expect(formatCameraAvailabilityReason(null)).toBe("Ukjent status");
  });

  it("formats age labels in Norwegian", () => {
    expect(formatAgeLabel(null)).toBeNull();
    expect(formatAgeLabel(0)).toBe("under 1 min");
    expect(formatAgeLabel(12)).toBe("12 min");
    expect(formatAgeLabel(60)).toBe("1 t");
    expect(formatAgeLabel(75)).toBe("1 t 15 min");
    expect(formatAgeLabel(1440)).toBe("1 d");
    expect(formatAgeLabel(1560)).toBe("1 d 2 t");
  });
});

describe("Vegvesen timestamp, query & image URL validators", () => {
  it("parses ISO offsets, Z timestamps, and Java ZonedDateTime suffixes", () => {
    expect(parseVegvesenTimestamp("2026-12-23T12:45:00+01:00")).toBe(
      "2026-12-23T11:45:00.000Z",
    );
    expect(parseVegvesenTimestamp("2026-12-23T11:45:00Z")).toBe(
      "2026-12-23T11:45:00.000Z",
    );
    expect(parseVegvesenTimestamp("2024-09-24T11:30+02:00[GMT+02:00]")).toBe(
      "2024-09-24T09:30:00.000Z",
    );
    expect(parseVegvesenTimestamp("ugyldig")).toBeNull();
    expect(parseVegvesenTimestamp(null)).toBeNull();
  });

  it("accepts only trusted kamera.atlas.vegvesen.no HTTPS image URLs", () => {
    expect(
      validateVegvesenImageUrl("https://kamera.atlas.vegvesen.no/api/images/1429014_1"),
    ).toBe("https://kamera.atlas.vegvesen.no/api/images/1429014_1");
    expect(
      validateVegvesenImageUrl("http://kamera.atlas.vegvesen.no/api/images/1429014_1"),
    ).toBeNull();
    expect(
      validateVegvesenImageUrl("https://evil.example.com/api/images/1429014_1"),
    ).toBeNull();
    expect(
      validateVegvesenImageUrl("https://kamera.atlas.vegvesen.no/api/images/../secret"),
    ).toBeNull();
    expect(validateVegvesenImageUrl(null)).toBeNull();
  });

  it("validates availableOnly query parameter", () => {
    expect(parseAvailableOnlyParam(null)).toBe(false);
    expect(parseAvailableOnlyParam("")).toBe(false);
    expect(parseAvailableOnlyParam("true")).toBe(true);
    expect(parseAvailableOnlyParam("FALSE")).toBe(false);
    expect(parseAvailableOnlyParam("1")).toBeNull();
    expect(parseAvailableOnlyParam("yes")).toBeNull();
  });
});

describe("Vegvesen camera normalization", () => {
  const baseProps = {
    CAMERA_ID: "1429050_1",
    RECORD_ID: "1429050_1",
    DESCRIPTION: "Sogndalsfjøra",
    ORIENTATION_DESCRIPTION: "Kaupanger",
    ROAD_NUMBER: "R5",
    STILL_IMAGE_SERVICE_LEVEL: 1,
    STATUS_STILL_IMAGE_SERVICE_LEVEL: 1,
    STATUS_STILL_IMAGE_AVAILABILITY: "videoOrImagesAvailable",
    STILL_IMAGE_FORMAT: "jpeg",
    STILL_IMAGE_URL: "https://kamera.atlas.vegvesen.no/api/images/1429050_1",
    PUBLICATION_TIME: "2026-12-23T12:45:00+01:00",
    LAST_UPDATE_TIME: "2026-12-23T12:50:00+01:00",
  };

  it("filters out features outside Sogndal bounding box", () => {
    const inside = normalizeVegvesenCameraFeature(
      {
        type: "Feature",
        geometry: { type: "Point", coordinates: [7.097, 61.229] },
        properties: baseProps,
      },
      NOW_MS,
      SOGNDAL_BBOX,
    );
    expect(inside).not.toBeNull();
    expect(inside?.properties.roadLabel).toBe("Rv 5");
    expect(inside?.properties.freshness).toBe("fresh");
    expect(inside?.properties.ageMinutes).toBe(10);
    expect(inside?.properties.provider).toBe("vegvesen");
    expect(inside?.properties.embedAllowed).toBe(true);

    const outside = normalizeVegvesenCameraFeature(
      {
        type: "Feature",
        geometry: { type: "Point", coordinates: [10.75, 59.91] },
        properties: baseProps,
      },
      NOW_MS,
      SOGNDAL_BBOX,
    );
    expect(outside).toBeNull();
  });

  it("classifies fresh, stale (>60 min), unavailable, and unknown cameras", () => {
    expect(evaluateCameraFreshness("available", "2026-12-23T11:30:00.000Z", NOW_MS)).toBe(
      "fresh",
    );
    expect(evaluateCameraFreshness("available", "2026-12-23T10:59:00.000Z", NOW_MS)).toBe(
      "stale",
    );
    expect(evaluateCameraFreshness("available", null, NOW_MS)).toBe("unknown");
    expect(
      evaluateCameraFreshness("unavailable", "2026-12-23T11:55:00.000Z", NOW_MS),
    ).toBe("unavailable");

    const faultCamera = normalizeVegvesenCameraFeature(
      {
        type: "Feature",
        geometry: { type: "Point", coordinates: [7.1, 61.23] },
        properties: {
          ...baseProps,
          CAMERA_ID: "1429051_1",
          STATUS_STILL_IMAGE_AVAILABILITY: "videoOrImagesUnavailableDueToCameraFault",
        },
      },
      NOW_MS,
    );
    expect(faultCamera?.properties.status).toBe("unavailable");
    expect(faultCamera?.properties.freshness).toBe("unavailable");

    const serviceLevelZero = normalizeVegvesenCameraFeature(
      {
        type: "Feature",
        geometry: { type: "Point", coordinates: [7.1, 61.23] },
        properties: {
          ...baseProps,
          CAMERA_ID: "1429052_1",
          STILL_IMAGE_SERVICE_LEVEL: 0,
        },
      },
      NOW_MS,
    );
    expect(serviceLevelZero?.properties.status).toBe("unavailable");

    const invalidUrl = normalizeVegvesenCameraFeature(
      {
        type: "Feature",
        geometry: { type: "Point", coordinates: [7.1, 61.23] },
        properties: {
          ...baseProps,
          CAMERA_ID: "1429053_1",
          STILL_IMAGE_URL: "https://untrusted.example.com/cam.jpg",
        },
      },
      NOW_MS,
    );
    expect(invalidUrl?.properties.status).toBe("unavailable");
    expect(invalidUrl?.properties.imageUrl).toBeNull();
    expect(invalidUrl?.properties.embedAllowed).toBe(false);

    const unknownStatus = normalizeVegvesenCameraFeature(
      {
        type: "Feature",
        geometry: { type: "Point", coordinates: [7.1, 61.23] },
        properties: {
          ...baseProps,
          CAMERA_ID: "1429054_1",
          STATUS_STILL_IMAGE_AVAILABILITY: null,
        },
      },
      NOW_MS,
    );
    expect(unknownStatus?.properties.status).toBe("unknown");
    expect(unknownStatus?.properties.freshness).toBe("unknown");
  });

  it("preserves multiple directions at identical coordinates, deduplicates IDs, and sorts by status/name", () => {
    const response = normalizeVegvesenCamerasResponse(
      [
        {
          type: "Feature",
          geometry: { type: "Point", coordinates: [7.1, 61.23] },
          properties: {
            ...baseProps,
            CAMERA_ID: "1429050_2",
            DESCRIPTION: "Fjærland",
            ORIENTATION_DESCRIPTION: "Sogndal",
            STATUS_STILL_IMAGE_AVAILABILITY: "videoOrImagesUnavailableDueToCameraFault",
          },
        },
        {
          type: "Feature",
          geometry: { type: "Point", coordinates: [7.1, 61.23] },
          properties: {
            ...baseProps,
            CAMERA_ID: "1429050_1",
            DESCRIPTION: "Sogndalsfjøra",
            ORIENTATION_DESCRIPTION: "Nord",
          },
        },
        {
          type: "Feature",
          geometry: { type: "Point", coordinates: [7.1, 61.23] },
          properties: {
            ...baseProps,
            CAMERA_ID: "1429050_3",
            DESCRIPTION: "Sogndalsfjøra",
            ORIENTATION_DESCRIPTION: "Sør",
            LAST_UPDATE_TIME: "2026-12-23T10:30:00+01:00",
          },
        },
        {
          // Duplikat ID skal filtreres bort
          type: "Feature",
          geometry: { type: "Point", coordinates: [7.1, 61.23] },
          properties: {
            ...baseProps,
            CAMERA_ID: "1429050_1",
            DESCRIPTION: "Duplikat",
          },
        },
      ],
      NOW,
      SOGNDAL_BBOX,
    );

    expect(response.features.map((f) => f.id)).toEqual([
      "1429050_1",
      "1429050_3",
      "1429050_2",
    ]);
    expect(response.meta.totalCount).toBe(3);
    expect(response.meta.availableCount).toBe(2);
    expect(response.meta.unavailableCount).toBe(1);
    expect(response.meta.staleCount).toBe(1);
  });
});

describe("Vegvesen weather normalization", () => {
  const baseWeatherProps = {
    REFERENCE_ID: "1429901",
    LOCATION_DESCRIPTION: "Rv 55 Turtagrø",
    ROAD_NUMBER: "R55",
    COUNTY: "Vestland",
    MEASUREMENT_TIME: "2026-12-23T12:40:00+01:00",
    AIR_TEMPERATURE: -4.2,
    ROAD_SURFACE_TEMPERATURE: 0,
    WIND_SPEED: 0,
    MAXIMUM_WIND_SPEED: 3.1,
    WIND_DIRECTION_BEARING: 225,
    PRECIPITATION_INTENSITY: 0,
    PRECIPITATION_TYPE: "snow",
    RELATIVE_HUMIDITY: 88,
    DEW_POINT_TEMPERATURE: -5.9,
    DEPTH_OF_SNOW: 45,
    MINIMUM_VISIBILITY_DISTANCE: 800,
  };

  it("preserves zero and negative measurements, translates fields, and keeps snowDepthMm", () => {
    const feature = normalizeVegvesenWeatherFeature(
      {
        type: "Feature",
        geometry: { type: "Point", coordinates: [7.803, 61.503] },
        properties: baseWeatherProps,
      },
      NOW_MS,
      SOGNDAL_BBOX,
    );

    expect(feature).not.toBeNull();
    expect(feature?.properties.roadLabel).toBe("Rv 55");
    expect(feature?.properties.airTemperatureC).toBe(-4.2);
    expect(feature?.properties.roadSurfaceTemperatureC).toBe(0);
    expect(feature?.properties.windSpeedMs).toBe(0);
    expect(feature?.properties.precipitationIntensityMmH).toBe(0);
    expect(feature?.properties.windDirectionLabel).toBe("SV");
    expect(feature?.properties.precipitationType).toBe("Snø");
    expect(feature?.properties.snowDepthMm).toBe(45);
    expect(feature?.properties.visibilityM).toBe(800);
    expect(feature?.properties.freshness).toBe("fresh");
    expect(feature?.properties.ageMinutes).toBe(20);
  });

  it("handles null measurements, bbox filtering, staleness, deduplication, and sorting", () => {
    expect(evaluateWeatherFreshness("2026-12-23T11:30:00.000Z", NOW_MS)).toBe("fresh");
    expect(evaluateWeatherFreshness("2026-12-23T10:50:00.000Z", NOW_MS)).toBe("stale");
    expect(evaluateWeatherFreshness(null, NOW_MS)).toBe("unknown");

    const response = normalizeVegvesenWeatherResponse(
      [
        {
          type: "Feature",
          geometry: { type: "Point", coordinates: [7.09, 61.23] },
          properties: {
            ...baseWeatherProps,
            REFERENCE_ID: "w-stale",
            LOCATION_DESCRIPTION: "A-Stale",
            MEASUREMENT_TIME: "2026-12-23T10:00:00+01:00",
            AIR_TEMPERATURE: null,
            WIND_DIRECTION_BEARING: null,
            PRECIPITATION_TYPE: null,
          },
        },
        {
          type: "Feature",
          geometry: { type: "Point", coordinates: [7.15, 61.25] },
          properties: {
            ...baseWeatherProps,
            REFERENCE_ID: "w-fresh",
            LOCATION_DESCRIPTION: "Z-Fresh",
          },
        },
        {
          // Duplikat ID
          type: "Feature",
          geometry: { type: "Point", coordinates: [7.15, 61.25] },
          properties: {
            ...baseWeatherProps,
            REFERENCE_ID: "w-fresh",
            LOCATION_DESCRIPTION: "Duplikat",
          },
        },
        {
          // Utenfor bbox
          type: "Feature",
          geometry: { type: "Point", coordinates: [5.3, 60.4] },
          properties: {
            ...baseWeatherProps,
            REFERENCE_ID: "w-outside",
          },
        },
      ],
      NOW,
      SOGNDAL_BBOX,
    );

    expect(response.features.map((f) => f.id)).toEqual(["w-fresh", "w-stale"]);
    expect(response.features[1].properties.airTemperatureC).toBeNull();
    expect(response.features[1].properties.windDirectionLabel).toBeNull();
    expect(response.meta.totalCount).toBe(2);
    expect(response.meta.freshCount).toBe(1);
    expect(response.meta.staleCount).toBe(1);
  });
});
