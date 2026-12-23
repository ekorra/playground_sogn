import { describe, expect, it } from "vitest";
import { LOCAL_CAMERAS, validateLocalCameras } from "@/config/local-cameras";
import { SOGNDAL_BBOX, isWithinBbox } from "@/config/sogndal";
import {
  buildRefreshableImageUrl,
  getLocalCameras,
  localCameraToFeature,
  parseBboxParam,
  resolveCameraDisplayMode,
} from "@/lib/cameras/local-cameras";
import type { CameraSource } from "@/types/cameras";

const EXPECTED_IDS = [
  "hodlekve-skisenter",
  "rindabotn-skisenter",
  "sogn-skisenter-botn",
  "sogn-skisenter-topp",
  "turtagro-hotel",
];

function makeValidCamera(overrides: Partial<CameraSource> = {}): CameraSource {
  return {
    id: "test-cam",
    name: "Test Kamera",
    area: "Sogndalsdalen",
    provider: "local",
    lat: 61.28,
    lon: 7.0,
    elevationM: 500,
    direction: null,
    orientation: null,
    roadNumber: null,
    roadLabel: null,
    imageUrl: "https://example.com/cam.jpg",
    pageUrl: "https://example.com/webcam",
    updatedAt: null,
    publicationTime: null,
    status: "available",
    rawAvailability: null,
    freshness: "unknown",
    ageMinutes: null,
    attribution: "Test Operatør",
    embedAllowed: true,
    rightsStatus: "public-page-attribution",
    rightsNotes: "Testnotat",
    ...overrides,
  };
}

describe("LOCAL_CAMERAS catalog & validateLocalCameras", () => {
  it("contains all 5 curated local Sogndal cameras with valid metadata inside SOGNDAL_BBOX", () => {
    expect(validateLocalCameras(LOCAL_CAMERAS)).toEqual([]);
    expect(LOCAL_CAMERAS.map((cam) => cam.id)).toEqual(EXPECTED_IDS);

    for (const cam of LOCAL_CAMERAS) {
      expect(cam.provider).toBe("local");
      expect(cam.embedAllowed).toBe(true);
      expect(cam.pageUrl.startsWith("https://")).toBe(true);
      expect(cam.imageUrl?.startsWith("https://")).toBe(true);
      expect(cam.attribution.trim().length).toBeGreaterThan(0);
      expect(cam.rightsStatus).toBe("public-page-attribution");
      expect(isWithinBbox(cam.lon, cam.lat, SOGNDAL_BBOX)).toBe(true);
    }
  });

  it("rejects duplicate IDs, invalid provider, out-of-bbox coords, non-HTTPS URLs, missing imageUrl when embedAllowed, empty attribution, and missing rightsStatus", () => {
    expect(
      validateLocalCameras([makeValidCamera({ id: "dup" }), makeValidCamera({ id: "dup" })]),
    ).toEqual(expect.arrayContaining([expect.stringContaining("duplikat id")]));

    expect(
      validateLocalCameras([makeValidCamera({ provider: "vegvesen" })]),
    ).toEqual(expect.arrayContaining([expect.stringContaining('provider må være "local"')]));

    expect(
      validateLocalCameras([makeValidCamera({ lat: 59.91, lon: 10.75 })]),
    ).toEqual(expect.arrayContaining([expect.stringContaining("utenfor bbox")]));

    expect(
      validateLocalCameras([
        makeValidCamera({ pageUrl: "http://example.com/webcam" }),
      ]),
    ).toEqual(expect.arrayContaining([expect.stringContaining("pageUrl")]));

    expect(
      validateLocalCameras([
        makeValidCamera({ imageUrl: "http://example.com/cam.jpg" }),
      ]),
    ).toEqual(expect.arrayContaining([expect.stringContaining("imageUrl")]));

    expect(
      validateLocalCameras([
        makeValidCamera({ embedAllowed: true, imageUrl: null }),
      ]),
    ).toEqual(expect.arrayContaining([expect.stringContaining("embedAllowed=true")]));

    expect(
      validateLocalCameras([makeValidCamera({ attribution: "   " })]),
    ).toEqual(expect.arrayContaining([expect.stringContaining("attribution")]));

    expect(
      validateLocalCameras([makeValidCamera({ rightsStatus: undefined })]),
    ).toEqual(expect.arrayContaining([expect.stringContaining("rightsStatus")]));
  });

  it("accepts a link-only camera with embedAllowed: false and imageUrl: null", () => {
    expect(
      validateLocalCameras([
        makeValidCamera({
          id: "link-only-cam",
          embedAllowed: false,
          imageUrl: null,
          rightsStatus: "link-only",
        }),
      ]),
    ).toEqual([]);
  });
});

describe("resolveCameraDisplayMode", () => {
  it("returns embed only when embedAllowed is true, imageUrl is set, and load has not failed", () => {
    expect(
      resolveCameraDisplayMode(
        { embedAllowed: true, imageUrl: "https://example.com/cam.jpg" },
        false,
      ),
    ).toBe("embed");

    expect(
      resolveCameraDisplayMode(
        { embedAllowed: false, imageUrl: "https://example.com/cam.jpg" },
        false,
      ),
    ).toBe("link-only");

    expect(
      resolveCameraDisplayMode({ embedAllowed: true, imageUrl: null }, false),
    ).toBe("link-only");

    expect(
      resolveCameraDisplayMode(
        { embedAllowed: true, imageUrl: "https://example.com/cam.jpg" },
        true,
      ),
    ).toBe("link-only");

    expect(
      resolveCameraDisplayMode({ embedAllowed: false, imageUrl: null }, true),
    ).toBe("link-only");
  });
});

describe("buildRefreshableImageUrl", () => {
  it("adds cache-busting query param without breaking existing params and replaces duplicates", () => {
    expect(buildRefreshableImageUrl("https://example.com/cam.jpg", 123456.9)).toBe(
      "https://example.com/cam.jpg?t=123456",
    );

    expect(
      buildRefreshableImageUrl("https://example.com/cam.jpg?size=large", 999),
    ).toBe("https://example.com/cam.jpg?size=large&t=999");

    expect(
      buildRefreshableImageUrl("https://example.com/cam.jpg?size=large&t=100", 200),
    ).toBe("https://example.com/cam.jpg?size=large&t=200");

    expect(
      buildRefreshableImageUrl(
        "https://kamera.atlas.vegvesen.no/api/images/1429050_1",
        777,
        "cacheBuster",
      ),
    ).toBe("https://kamera.atlas.vegvesen.no/api/images/1429050_1?cacheBuster=777");
  });
});

describe("parseBboxParam, getLocalCameras & localCameraToFeature", () => {
  it("returns default SOGNDAL_BBOX when bbox param is empty or null", () => {
    expect(parseBboxParam(null)).toEqual({ ok: true, bbox: SOGNDAL_BBOX });
    expect(parseBboxParam("   ")).toEqual({ ok: true, bbox: SOGNDAL_BBOX });
  });

  it("parses valid WGS84 bounding boxes and rejects malformed ones", () => {
    expect(parseBboxParam("7.1, 61.3, 7.3, 61.4")).toEqual({
      ok: true,
      bbox: { minLon: 7.1, minLat: 61.3, maxLon: 7.3, maxLat: 61.4 },
    });

    const invalidInputs = [
      "invalid",
      "6.45,61.05,7.85",
      "6.45,61.05,7.85,61.55,10",
      "6.45,,7.85,61.55",
      "7.85,61.05,6.45,61.55", // minLon >= maxLon
      "6.45,61.55,7.85,61.05", // minLat >= maxLat
      "-181,61.05,7.85,61.55",
      "6.45,-91,7.85,61.55",
      "6.45,61.05,181,61.55",
      "6.45,61.05,7.85,91",
      "abc,61.05,7.85,61.55",
    ];

    for (const input of invalidInputs) {
      const result = parseBboxParam(input);
      expect(result.ok).toBe(false);
    }
  });

  it("filters cameras by sub-bounding box and wraps as GeoJSON Feature", () => {
    expect(getLocalCameras()).toHaveLength(5);

    const hafslo = getLocalCameras({
      minLon: 7.15,
      minLat: 61.3,
      maxLon: 7.3,
      maxLat: 61.35,
    });
    expect(hafslo.map((c) => c.id)).toEqual([
      "sogn-skisenter-botn",
      "sogn-skisenter-topp",
    ]);

    const turtagro = getLocalCameras({
      minLon: 7.75,
      minLat: 61.48,
      maxLon: 7.85,
      maxLat: 61.53,
    });
    expect(turtagro.map((c) => c.id)).toEqual(["turtagro-hotel"]);

    const oslo = getLocalCameras({
      minLon: 10.5,
      minLat: 59.8,
      maxLon: 11.0,
      maxLat: 60.0,
    });
    expect(oslo).toEqual([]);

    const feature = localCameraToFeature(hafslo[0]);
    expect(feature.type).toBe("Feature");
    expect(feature.id).toBe(hafslo[0].id);
    expect(feature.geometry).toEqual({
      type: "Point",
      coordinates: [hafslo[0].lon, hafslo[0].lat],
    });
    expect(feature.properties).toBe(hafslo[0]);
  });
});
