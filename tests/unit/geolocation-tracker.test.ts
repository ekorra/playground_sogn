import { afterEach, describe, expect, it, vi } from "vitest";
import { SOGNDAL_CENTER } from "@/config/sogndal";
import {
  GEOLOCATION_ACCURACY_WARNING_M,
  GEOLOCATION_STALE_AFTER_MS,
  GEOLOCATION_WATCH_OPTIONS,
  INITIAL_LOCATION_STATE,
  LOCATION_MESSAGES,
  buildAccuracyCircleGeoJson,
  formatAccuracyWarning,
  formatLocationTimeOslo,
  formatStaleLocationLabel,
  getLocationButtonMeta,
  getLocationErrorInfo,
  getLocationStatusNotice,
  isGeolocationSecureContext,
  isPositionStale,
  locationTrackerReducer,
  mapGeolocationErrorCode,
  normalizeGeolocationFix,
  normalizeHeadingDeg,
  shouldPauseUrlSync,
  shouldShowLocationHeading,
  type GeolocationFix,
} from "@/lib/geolocation/tracker";

const BASE_NOW = new Date("2026-12-25T08:41:30.000Z").getTime(); // 09:41 CET i Oslo

function makeFix(overrides: Partial<GeolocationFix> = {}): GeolocationFix {
  return {
    lat: SOGNDAL_CENTER.lat,
    lon: SOGNDAL_CENTER.lng,
    accuracyM: 18,
    headingDeg: null,
    speedMs: null,
    timestamp: BASE_NOW,
    ...overrides,
  };
}

describe("geolocation tracker state machine", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("uses Spec 15 watchPosition options and starts completely off", () => {
    expect(INITIAL_LOCATION_STATE.status).toBe("off");
    expect(INITIAL_LOCATION_STATE.shouldWatch).toBe(false);
    expect(INITIAL_LOCATION_STATE.followIntent).toBe(false);
    expect(shouldPauseUrlSync(INITIAL_LOCATION_STATE)).toBe(false);
    expect(GEOLOCATION_WATCH_OPTIONS).toEqual({
      enableHighAccuracy: true,
      maximumAge: 5_000,
      timeout: 15_000,
    });
  });

  it("transitions off -> requesting -> following -> visible -> following -> off", () => {
    const requesting = locationTrackerReducer(INITIAL_LOCATION_STATE, {
      type: "TOGGLE_BUTTON",
    });
    expect(requesting.status).toBe("requesting");
    expect(requesting.followIntent).toBe(true);
    expect(requesting.shouldWatch).toBe(true);
    expect(shouldPauseUrlSync(requesting)).toBe(true);

    const following = locationTrackerReducer(requesting, {
      type: "POSITION",
      fix: makeFix(),
      now: BASE_NOW,
    });
    expect(following.status).toBe("following");
    expect(following.followIntent).toBe(true);
    expect(following.outsideCoverage).toBe(false);
    expect(following.updatedLabel).toBeNull();
    expect(following.accuracyWarning).toBeNull();
    expect(shouldPauseUrlSync(following)).toBe(true);

    const visible = locationTrackerReducer(following, { type: "USER_DRAGGED" });
    expect(visible.status).toBe("visible");
    expect(visible.followIntent).toBe(false);
    expect(visible.shouldWatch).toBe(true);
    expect(shouldPauseUrlSync(visible)).toBe(false);

    // Ny posisjon mens bruker ser annet sted skal ikke slå på følging igjen.
    const stillVisible = locationTrackerReducer(visible, {
      type: "POSITION",
      fix: makeFix({ lat: SOGNDAL_CENTER.lat + 0.002 }),
      now: BASE_NOW + 2_000,
    });
    expect(stillVisible.status).toBe("visible");
    expect(stillVisible.followIntent).toBe(false);

    const refollowing = locationTrackerReducer(stillVisible, {
      type: "TOGGLE_BUTTON",
    });
    expect(refollowing.status).toBe("following");
    expect(refollowing.followIntent).toBe(true);
    expect(shouldPauseUrlSync(refollowing)).toBe(true);

    const off = locationTrackerReducer(refollowing, { type: "TOGGLE_BUTTON" });
    expect(off).toEqual(INITIAL_LOCATION_STATE);
    expect(shouldPauseUrlSync(off)).toBe(false);
  });

  it("cancels cleanly when toggled during requesting and ignores late fixes when off", () => {
    const requesting = locationTrackerReducer(INITIAL_LOCATION_STATE, {
      type: "TOGGLE_BUTTON",
    });
    const cancelled = locationTrackerReducer(requesting, { type: "TOGGLE_BUTTON" });
    expect(cancelled).toEqual(INITIAL_LOCATION_STATE);

    const ignored = locationTrackerReducer(cancelled, {
      type: "POSITION",
      fix: makeFix(),
      now: BASE_NOW,
    });
    expect(ignored).toBe(cancelled);
  });

  it("prevents snapping back if user drags before the first fix arrives", () => {
    const requesting = locationTrackerReducer(INITIAL_LOCATION_STATE, {
      type: "TOGGLE_BUTTON",
    });
    const draggedEarly = locationTrackerReducer(requesting, {
      type: "USER_DRAGGED",
    });
    expect(draggedEarly.status).toBe("requesting");
    expect(draggedEarly.followIntent).toBe(false);
    expect(shouldPauseUrlSync(draggedEarly)).toBe(false);

    const afterFix = locationTrackerReducer(draggedEarly, {
      type: "POSITION",
      fix: makeFix(),
      now: BASE_NOW,
    });
    expect(afterFix.status).toBe("visible");
    expect(afterFix.followIntent).toBe(false);
  });

  it("marks position stale strictly after 30 s using fake timers and Oslo HH:mm", () => {
    vi.useFakeTimers();
    vi.setSystemTime(BASE_NOW);

    const requesting = locationTrackerReducer(INITIAL_LOCATION_STATE, {
      type: "TOGGLE_BUTTON",
    });
    const following = locationTrackerReducer(requesting, {
      type: "POSITION",
      fix: makeFix({ timestamp: Date.now(), headingDeg: 90, speedMs: 2 }),
      now: Date.now(),
    });
    expect(following.status).toBe("following");
    expect(following.showHeading).toBe(true);

    vi.advanceTimersByTime(GEOLOCATION_STALE_AFTER_MS);
    expect(isPositionStale(following.position!, Date.now())).toBe(false);
    const stillFresh = locationTrackerReducer(following, {
      type: "TICK",
      now: Date.now(),
    });
    expect(stillFresh).toBe(following);

    vi.advanceTimersByTime(1);
    expect(isPositionStale(following.position!, Date.now())).toBe(true);
    const stale = locationTrackerReducer(following, {
      type: "TICK",
      now: Date.now(),
    });
    expect(stale.status).toBe("stale");
    expect(stale.updatedLabel).toBe("Sist oppdatert 09:41");
    expect(stale.showHeading).toBe(false);
    expect(shouldPauseUrlSync(stale)).toBe(true);

    // Gammel posisjon fra ikke-følgende modus re-sentreres ved knappetrykk;
    // gammel posisjon i følgemodus slås av ved knappetrykk.
    const staleVisible = locationTrackerReducer(stale, { type: "USER_DRAGGED" });
    expect(staleVisible.status).toBe("stale");
    expect(staleVisible.followIntent).toBe(false);
    expect(shouldPauseUrlSync(staleVisible)).toBe(false);

    const staleRefollow = locationTrackerReducer(staleVisible, {
      type: "TOGGLE_BUTTON",
    });
    expect(staleRefollow.status).toBe("stale");
    expect(staleRefollow.followIntent).toBe(true);

    const recovered = locationTrackerReducer(staleRefollow, {
      type: "POSITION",
      fix: makeFix({ timestamp: Date.now() }),
      now: Date.now(),
    });
    expect(recovered.status).toBe("following");
    expect(recovered.updatedLabel).toBeNull();

    const turnedOffFromStaleFollowing = locationTrackerReducer(stale, {
      type: "TOGGLE_BUTTON",
    });
    expect(turnedOffFromStaleFollowing).toEqual(INITIAL_LOCATION_STATE);
  });

  it("handles summer DST Oslo timestamps with HH:mm colon format", () => {
    const summerUtc = new Date("2026-07-15T07:41:00.000Z").getTime(); // 09:41 CEST
    expect(formatLocationTimeOslo(summerUtc)).toBe("09:41");
    expect(formatStaleLocationLabel(summerUtc)).toBe("Sist oppdatert 09:41");
    expect(formatLocationTimeOslo(Number.NaN)).toBeNull();
    expect(formatStaleLocationLabel(Number.NaN)).toBe("Sist oppdatert ukjent");
  });

  it("handles Norwegian error messages and fatal vs retrying behavior", () => {
    expect(mapGeolocationErrorCode(1)).toBe("permission-denied");
    expect(mapGeolocationErrorCode(2)).toBe("unavailable");
    expect(mapGeolocationErrorCode(3)).toBe("timeout");
    expect(mapGeolocationErrorCode(99)).toBe("unavailable");

    expect(getLocationErrorInfo("permission-denied").message).toBe(
      "Appen har ikke tilgang til posisjonen din. Du kan endre det i nettleserens innstillinger.",
    );
    expect(getLocationErrorInfo("unavailable").message).toBe(
      "Fant ikke posisjonen din. Prøv ute med fri sikt.",
    );
    expect(getLocationErrorInfo("timeout").message).toBe(
      "Det tar lang tid å finne posisjonen. Prøver fortsatt.",
    );

    const requesting = locationTrackerReducer(INITIAL_LOCATION_STATE, {
      type: "TOGGLE_BUTTON",
    });

    const timeoutState = locationTrackerReducer(requesting, {
      type: "ERROR",
      code: "timeout",
    });
    expect(timeoutState.status).toBe("requesting");
    expect(timeoutState.shouldWatch).toBe(true);
    expect(timeoutState.error?.message).toBe(LOCATION_MESSAGES.timeout);
    expect(getLocationStatusNotice(timeoutState)?.tone).toBe("status");

    const unavailableNoFix = locationTrackerReducer(requesting, {
      type: "ERROR",
      code: "unavailable",
    });
    expect(unavailableNoFix.status).toBe("error");
    expect(unavailableNoFix.shouldWatch).toBe(true);
    expect(getLocationStatusNotice(unavailableNoFix)?.tone).toBe("alert");

    const denied = locationTrackerReducer(requesting, {
      type: "ERROR",
      code: "permission-denied",
    });
    expect(denied.status).toBe("error");
    expect(denied.shouldWatch).toBe(false);
    expect(denied.position).toBeNull();
    expect(shouldPauseUrlSync(denied)).toBe(false);
    expect(getLocationStatusNotice(denied)).toEqual({
      tone: "alert",
      message: LOCATION_MESSAGES.permissionDenied,
      secondaryMessages: [],
      dismissible: true,
    });

    // Midlertidig timeout når en posisjon finnes beholder posisjonen.
    const active = locationTrackerReducer(requesting, {
      type: "POSITION",
      fix: makeFix({ accuracyM: 120 }),
      now: BASE_NOW,
    });
    const timeoutWithFix = locationTrackerReducer(active, {
      type: "ERROR",
      code: "timeout",
    });
    expect(timeoutWithFix.position).not.toBeNull();
    expect(timeoutWithFix.status).toBe("following");
    expect(getLocationStatusNotice(timeoutWithFix)).toEqual({
      tone: "status",
      message: LOCATION_MESSAGES.timeout,
      secondaryMessages: ["Nøyaktighet ca. 120 m"],
      dismissible: false,
    });
  });

  it("flags accuracy > 50 m and outside SOGNDAL_BBOX while keeping position visible", () => {
    expect(formatAccuracyWarning(GEOLOCATION_ACCURACY_WARNING_M)).toBeNull();
    expect(formatAccuracyWarning(50.4)).toBe("Nøyaktighet ca. 50 m");
    expect(formatAccuracyWarning(120.4)).toBe("Nøyaktighet ca. 120 m");

    const requesting = locationTrackerReducer(INITIAL_LOCATION_STATE, {
      type: "TOGGLE_BUTTON",
    });
    const outsideOslo = locationTrackerReducer(requesting, {
      type: "POSITION",
      fix: makeFix({ lat: 59.9139, lon: 10.7522, accuracyM: 120 }),
      now: BASE_NOW,
    });
    expect(outsideOslo.status).toBe("following");
    expect(outsideOslo.position).not.toBeNull();
    expect(outsideOslo.outsideCoverage).toBe(true);
    expect(outsideOslo.accuracyWarning).toBe("Nøyaktighet ca. 120 m");
    expect(getLocationStatusNotice(outsideOslo)).toEqual({
      tone: "status",
      message: "Nøyaktighet ca. 120 m",
      secondaryMessages: [LOCATION_MESSAGES.outsideCoverage],
      dismissible: false,
    });
  });

  it("gates heading display on speed > 0.5 m/s and normalizes headings", () => {
    expect(normalizeHeadingDeg(-45)).toBe(315);
    expect(normalizeHeadingDeg(370)).toBe(10);
    expect(normalizeHeadingDeg(Number.NaN)).toBeNull();

    expect(shouldShowLocationHeading(null)).toBe(false);
    expect(shouldShowLocationHeading(makeFix({ headingDeg: 90, speedMs: null }))).toBe(false);
    expect(shouldShowLocationHeading(makeFix({ headingDeg: 90, speedMs: 0.5 }))).toBe(false);
    expect(shouldShowLocationHeading(makeFix({ headingDeg: null, speedMs: 2.0 }))).toBe(false);
    expect(shouldShowLocationHeading(makeFix({ headingDeg: 90, speedMs: 0.51 }))).toBe(true);
  });

  it("validates fixes and secure contexts", () => {
    expect(
      normalizeGeolocationFix(
        { latitude: 95, longitude: 7.1, accuracy: 10 },
        BASE_NOW,
        BASE_NOW,
      ),
    ).toBeNull();
    expect(
      normalizeGeolocationFix(
        { latitude: 61.2, longitude: Number.NaN, accuracy: 10 },
        BASE_NOW,
        BASE_NOW,
      ),
    ).toBeNull();

    const normalized = normalizeGeolocationFix(
      { latitude: 61.229, longitude: 7.097, accuracy: -5, heading: -10, speed: -1 },
      0,
      BASE_NOW,
    );
    expect(normalized).toEqual({
      lat: 61.229,
      lon: 7.097,
      accuracyM: 0,
      headingDeg: 350,
      speedMs: null,
      timestamp: BASE_NOW,
    });

    expect(isGeolocationSecureContext({ isSecureContext: true })).toBe(true);
    expect(
      isGeolocationSecureContext({ isSecureContext: false, hostname: "localhost" }),
    ).toBe(true);
    expect(
      isGeolocationSecureContext({ isSecureContext: false, hostname: "127.0.0.1" }),
    ).toBe(true);
    expect(
      isGeolocationSecureContext({ isSecureContext: false, hostname: "192.168.1.25" }),
    ).toBe(false);
  });

  it("returns consistent Norwegian button metadata and handles accuracy circle geometry", () => {
    expect(getLocationButtonMeta(INITIAL_LOCATION_STATE)).toEqual({
      label: "Vis min posisjon",
      title: "Vis min posisjon i kartet",
      pressed: false,
    });

    expect(buildAccuracyCircleGeoJson(null, false).features).toHaveLength(0);
    expect(
      buildAccuracyCircleGeoJson(makeFix({ accuracyM: 0 }), false).features,
    ).toHaveLength(0);

    const circle = buildAccuracyCircleGeoJson(makeFix({ accuracyM: 100 }), true);
    expect(circle.features).toHaveLength(1);
    const feature = circle.features[0];
    if (!feature) {
      throw new Error("Expected accuracy circle feature");
    }
    expect(feature.properties).toEqual({ accuracyM: 100, stale: true });
    const ring = feature.geometry.coordinates[0];
    expect(ring).toHaveLength(65);
    expect(ring[0]).toEqual(ring[ring.length - 1]);

    const lats = ring.map((coord) => coord[1]);
    const lons = ring.map((coord) => coord[0]);
    const latSpan = Math.max(...lats) - Math.min(...lats);
    const lonSpan = Math.max(...lons) - Math.min(...lons);
    // Ved 61,2°N er 1° lengdegrad ~cos(61,2°) ≈ 0,48 ganger så bred som 1° breddegrad.
    expect(latSpan).toBeGreaterThan(0.0017);
    expect(latSpan).toBeLessThan(0.0019);
    expect(lonSpan / latSpan).toBeGreaterThan(1.9);
    expect(lonSpan / latSpan).toBeLessThan(2.2);
  });
});
