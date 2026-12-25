import { describe, expect, it } from "vitest";
import {
  areCamerasAtSameSite,
  compareCamerasFjellFirst,
  countCameraIssues,
  formatCameraAgeText,
  formatCameraIssueSummary,
  formatRoadWeatherTempCompact,
  formatRoadWeatherWindCompact,
  getCameraSitePrefix,
  getCameraStatusLabel,
  groupCamerasBySite,
  resolveSiblingSwipeIndex,
  shouldFetchCameras,
} from "@/lib/cameras/view-model";
import type { CameraFeature, CameraSource } from "@/types/cameras";

function makeCameraFeature(
  overrides: Partial<CameraSource> & { readonly id: string },
): CameraFeature {
  const lat = overrides.lat ?? 61.229;
  const lon = overrides.lon ?? 7.097;
  const source: CameraSource = {
    name: "Testkamera",
    area: null,
    provider: "vegvesen",
    lat,
    lon,
    elevationM: null,
    direction: null,
    orientation: null,
    roadNumber: "R5",
    roadLabel: "Rv 5",
    imageUrl: `https://kamera.atlas.vegvesen.no/api/images/${overrides.id}`,
    pageUrl: "https://www.vegvesen.no/trafikk/",
    updatedAt: "2026-12-23T11:52:00.000Z",
    publicationTime: "2026-12-23T11:52:00.000Z",
    status: "available",
    rawAvailability: "videoOrImagesAvailable",
    freshness: "fresh",
    ageMinutes: 8,
    attribution: "Statens vegvesen (NLOD)",
    embedAllowed: true,
    ...overrides,
  };

  return {
    type: "Feature",
    id: source.id,
    geometry: {
      type: "Point",
      coordinates: [source.lon, source.lat],
    },
    properties: source,
  };
}

describe("shouldFetchCameras", () => {
  it("stays idle on default load, fetches once on theme open or layer enable, and refetches on manual tick", () => {
    expect(
      shouldFetchCameras({
        layerEnabled: false,
        themeOpen: false,
        lastFetchedTick: null,
        refreshTick: 0,
      }),
    ).toBe(false);

    // Even if refreshTick increases while neither theme nor layer is active
    expect(
      shouldFetchCameras({
        layerEnabled: false,
        themeOpen: false,
        lastFetchedTick: 0,
        refreshTick: 1,
      }),
    ).toBe(false);

    // Opening Kamera theme fetches once
    expect(
      shouldFetchCameras({
        layerEnabled: false,
        themeOpen: true,
        lastFetchedTick: null,
        refreshTick: 0,
      }),
    ).toBe(true);

    // Enabling layer from another theme fetches once
    expect(
      shouldFetchCameras({
        layerEnabled: true,
        themeOpen: false,
        lastFetchedTick: null,
        refreshTick: 0,
      }),
    ).toBe(true);

    // Re-opening theme or re-enabling layer does not refetch automatically
    expect(
      shouldFetchCameras({
        layerEnabled: false,
        themeOpen: true,
        lastFetchedTick: 0,
        refreshTick: 0,
      }),
    ).toBe(false);
    expect(
      shouldFetchCameras({
        layerEnabled: true,
        themeOpen: true,
        lastFetchedTick: 0,
        refreshTick: 0,
      }),
    ).toBe(false);

    // Explicit manual refresh triggers a refetch
    expect(
      shouldFetchCameras({
        layerEnabled: false,
        themeOpen: true,
        lastFetchedTick: 0,
        refreshTick: 1,
      }),
    ).toBe(true);
  });
});

describe("site matching, sorting, and sibling grouping", () => {
  it("extracts Vegvesen site prefixes and isolates providers at identical coordinates", () => {
    expect(getCameraSitePrefix("1429050_1")).toBe("1429050");
    expect(getCameraSitePrefix("1429050_12")).toBe("1429050");
    expect(getCameraSitePrefix("hodlekve-skisenter")).toBeNull();

    const vegA = makeCameraFeature({
      id: "1429050_1",
      provider: "vegvesen",
      lat: 61.229,
      lon: 7.097,
    });
    const vegB = makeCameraFeature({
      id: "1429050_2",
      provider: "vegvesen",
      lat: 61.2295, // slightly different coords, same site prefix
      lon: 7.0975,
    });
    const localSameCoords = makeCameraFeature({
      id: "local-at-same-spot",
      provider: "local",
      lat: 61.229,
      lon: 7.097,
    });

    expect(areCamerasAtSameSite(vegA, vegB)).toBe(true);
    expect(areCamerasAtSameSite(vegA, localSameCoords)).toBe(false);
  });

  it("sorts fjell (local) cameras before veg (vegvesen), then by Norwegian name", () => {
    const cameras = [
      makeCameraFeature({ id: "v-sogndal", name: "Sogndalsfjøra", provider: "vegvesen" }),
      makeCameraFeature({ id: "v-aurland", name: "Aurland", provider: "vegvesen" }),
      makeCameraFeature({
        id: "l-turtagro",
        name: "Turtagrø",
        provider: "local",
        lat: 61.503,
        lon: 7.801,
      }),
      makeCameraFeature({
        id: "l-hodlekve",
        name: "Hodlekve",
        provider: "local",
        lat: 61.285,
        lon: 6.993,
      }),
    ];

    const sorted = [...cameras].sort(compareCamerasFjellFirst);
    expect(sorted.map((cam) => cam.id)).toEqual([
      "l-hodlekve",
      "l-turtagro",
      "v-aurland",
      "v-sogndal",
    ]);
  });

  it("groups sibling directions into one card, picks fresh embeddable primary, and counts issues", () => {
    const cameras = [
      makeCameraFeature({
        id: "1429050_2",
        name: "Sogndalsfjøra",
        orientation: "Fjærland",
        freshness: "stale",
        ageMinutes: 95,
      }),
      makeCameraFeature({
        id: "1429050_3",
        name: "Sogndalsfjøra",
        orientation: "Luster",
        status: "unavailable",
        freshness: "unavailable",
        imageUrl: null,
        embedAllowed: false,
      }),
      makeCameraFeature({
        id: "1429050_1",
        name: "Sogndalsfjøra",
        orientation: "Kaupanger",
        freshness: "fresh",
        ageMinutes: 8,
      }),
      makeCameraFeature({
        id: "1429051_1",
        name: "Gaularfjellet",
        lat: 61.34,
        lon: 6.74,
        status: "unavailable",
        freshness: "unavailable",
        imageUrl: null,
      }),
      makeCameraFeature({
        id: "hodlekve",
        name: "Hodlekve",
        provider: "local",
        lat: 61.285,
        lon: 6.993,
        freshness: "unknown",
        ageMinutes: null,
      }),
    ];

    const groups = groupCamerasBySite(cameras);
    expect(groups).toHaveLength(3);
    expect(groups.map((g) => g.primary.properties.name)).toEqual([
      "Hodlekve",
      "Gaularfjellet",
      "Sogndalsfjøra",
    ]);

    const sogndalGroup = groups[2];
    expect(sogndalGroup.primary.id).toBe("1429050_1");
    expect(sogndalGroup.directionCount).toBe(3);
    expect(sogndalGroup.staleCount).toBe(1);
    expect(sogndalGroup.unavailableCount).toBe(1);
    expect(sogndalGroup.cameras.map((c) => c.id)).toEqual([
      "1429050_1",
      "1429050_2",
      "1429050_3",
    ]);
  });
});

describe("age, status, issue summaries, swipe, and compact weather formatting", () => {
  it("formats known ages and never guesses missing timestamps", () => {
    expect(formatCameraAgeText({ ageMinutes: null })).toBe("Tidspunkt ukjent");
    expect(formatCameraAgeText({ ageMinutes: 0 })).toBe("under 1 min siden");
    expect(formatCameraAgeText({ ageMinutes: 4 })).toBe("4 min siden");
    expect(formatCameraAgeText({ ageMinutes: 95 })).toBe("1 t 35 min siden");
  });

  it("classifies unavailable, stale, and unknown Vegvesen statuses as text labels", () => {
    expect(
      getCameraStatusLabel({
        provider: "vegvesen",
        status: "unavailable",
        freshness: "unavailable",
      }),
    ).toEqual({
      label: "Utilgjengelig",
      tone: "unavailable",
      icon: "alert",
    });

    expect(
      getCameraStatusLabel({
        provider: "vegvesen",
        status: "available",
        freshness: "stale",
      }),
    ).toEqual({
      label: "Gammelt (> 60 min)",
      tone: "stale",
      icon: "clock",
    });

    expect(
      getCameraStatusLabel({
        provider: "vegvesen",
        status: "unknown",
        freshness: "unknown",
      }),
    ).toEqual({
      label: "Ukjent status",
      tone: "unknown",
      icon: "info",
    });

    expect(
      getCameraStatusLabel({
        provider: "vegvesen",
        status: "available",
        freshness: "fresh",
      }),
    ).toBeNull();

    expect(
      getCameraStatusLabel({
        provider: "local",
        status: "available",
        freshness: "unknown",
      }),
    ).toBeNull();
  });

  it("counts camera issues and formats singular/plural Norwegian summary", () => {
    const counts = countCameraIssues([
      makeCameraFeature({ id: "1", status: "available", freshness: "fresh" }),
      makeCameraFeature({ id: "2", status: "available", freshness: "stale" }),
      makeCameraFeature({ id: "3", status: "unavailable", freshness: "unavailable" }),
    ]);
    expect(counts).toEqual({ total: 2, unavailableCount: 1, staleCount: 1 });
    expect(formatCameraIssueSummary(counts)).toBe(
      "1 utilgjengelig · 1 gammelt (> 60 min)",
    );
    expect(formatCameraIssueSummary({ unavailableCount: 2, staleCount: 3 })).toBe(
      "2 utilgjengelige · 3 gamle (> 60 min)",
    );
    expect(formatCameraIssueSummary({ unavailableCount: 0, staleCount: 0 })).toBeNull();
  });

  it("resolves horizontal swipes between sibling directions while ignoring vertical scrolls", () => {
    expect(
      resolveSiblingSwipeIndex({ currentIndex: 0, total: 3, deltaX: -80, deltaY: 10 }),
    ).toBe(1);
    expect(
      resolveSiblingSwipeIndex({ currentIndex: 0, total: 3, deltaX: 80, deltaY: 10 }),
    ).toBe(2);
    expect(
      resolveSiblingSwipeIndex({ currentIndex: 2, total: 3, deltaX: -60, deltaY: 0 }),
    ).toBe(0);
    expect(
      resolveSiblingSwipeIndex({ currentIndex: 0, total: 3, deltaX: -30, deltaY: 0 }),
    ).toBeNull();
    expect(
      resolveSiblingSwipeIndex({ currentIndex: 0, total: 3, deltaX: -80, deltaY: 75 }),
    ).toBeNull();
    expect(
      resolveSiblingSwipeIndex({ currentIndex: 0, total: 1, deltaX: -100, deltaY: 0 }),
    ).toBeNull();
  });

  it("formats compact road weather values with Norwegian comma and true minus", () => {
    expect(formatRoadWeatherTempCompact(null)).toBe("—");
    expect(formatRoadWeatherTempCompact(-0.04)).toBe("0,0 °C");
    expect(formatRoadWeatherTempCompact(-4.2)).toBe("−4,2 °C");
    expect(formatRoadWeatherTempCompact(1.5)).toBe("1,5 °C");
    expect(formatRoadWeatherWindCompact(null)).toBeNull();
    expect(formatRoadWeatherWindCompact(7.4)).toBe("7,4 m/s");
    expect(formatRoadWeatherWindCompact(0)).toBe("0,0 m/s");
  });
});
