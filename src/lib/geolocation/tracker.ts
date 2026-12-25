import { SOGNDAL_BBOX, isWithinBbox, type BoundingBox } from "@/config/sogndal";

export type LocationStatus =
  | "off"
  | "requesting"
  | "following"
  | "visible"
  | "stale"
  | "error";

export type LocationErrorCode =
  | "permission-denied"
  | "unavailable"
  | "timeout"
  | "unsupported"
  | "insecure";

export interface GeolocationFix {
  readonly lat: number;
  readonly lon: number;
  readonly accuracyM: number;
  readonly headingDeg: number | null;
  readonly speedMs: number | null;
  readonly timestamp: number;
}

export interface LocationErrorInfo {
  readonly code: LocationErrorCode;
  readonly message: string;
  readonly fatal: boolean;
  readonly retrying: boolean;
}

export interface LocationTrackerState {
  readonly status: LocationStatus;
  /** Sant når brukeren ønsker at kartet skal følge nye posisjoner. */
  readonly followIntent: boolean;
  readonly position: GeolocationFix | null;
  readonly error: LocationErrorInfo | null;
  readonly outsideCoverage: boolean;
  readonly updatedLabel: string | null;
  readonly accuracyWarning: string | null;
  readonly showHeading: boolean;
  readonly shouldWatch: boolean;
}

export type LocationTrackerAction =
  | { readonly type: "TOGGLE_BUTTON" }
  | { readonly type: "TURN_OFF" }
  | { readonly type: "USER_DRAGGED" }
  | {
      readonly type: "POSITION";
      readonly fix: GeolocationFix;
      readonly now: number;
      readonly bbox?: BoundingBox;
    }
  | { readonly type: "ERROR"; readonly code: LocationErrorCode }
  | { readonly type: "TICK"; readonly now: number };

export interface LocationButtonMeta {
  readonly label: string;
  readonly title: string;
  readonly pressed: boolean;
}

export interface LocationStatusNotice {
  readonly tone: "alert" | "status";
  readonly message: string;
  readonly secondaryMessages: readonly string[];
  readonly dismissible: boolean;
}

export interface AccuracyCircleGeoJson {
  readonly type: "FeatureCollection";
  readonly features:
    | readonly [
        {
          readonly type: "Feature";
          readonly properties: {
            readonly accuracyM: number;
            readonly stale: boolean;
          };
          readonly geometry: {
            readonly type: "Polygon";
            readonly coordinates: readonly (readonly (readonly [number, number])[])[];
          };
        },
      ]
    | readonly [];
}

export const GEOLOCATION_STALE_AFTER_MS = 30_000;
export const GEOLOCATION_ACCURACY_WARNING_M = 50;
export const GEOLOCATION_MIN_HEADING_SPEED_MS = 0.5;
export const GEOLOCATION_DEFAULT_ZOOM = 14;
export const GEOLOCATION_STALE_CHECK_INTERVAL_MS = 1_000;

export const GEOLOCATION_WATCH_OPTIONS = {
  enableHighAccuracy: true,
  maximumAge: 5_000,
  timeout: 15_000,
} as const;

export const LOCATION_MESSAGES = {
  permissionDenied:
    "Appen har ikke tilgang til posisjonen din. Du kan endre det i nettleserens innstillinger.",
  unavailable: "Fant ikke posisjonen din. Prøv ute med fri sikt.",
  timeout: "Det tar lang tid å finne posisjonen. Prøver fortsatt.",
  unsupported: "Nettleseren støtter ikke posisjon.",
  insecure: "Posisjon krever sikker tilkobling (HTTPS).",
  outsideCoverage: "Du er utenfor området appen dekker best.",
  locating: "Finner posisjonen din …",
} as const;

const EARTH_RADIUS_M = 6_371_000;
const ACCURACY_CIRCLE_SEGMENTS = 64;

export const INITIAL_LOCATION_STATE: LocationTrackerState = {
  status: "off",
  followIntent: false,
  position: null,
  error: null,
  outsideCoverage: false,
  updatedLabel: null,
  accuracyWarning: null,
  showHeading: false,
  shouldWatch: false,
};

export function mapGeolocationErrorCode(code: number): LocationErrorCode {
  switch (code) {
    case 1:
      return "permission-denied";
    case 2:
      return "unavailable";
    case 3:
      return "timeout";
    default:
      return "unavailable";
  }
}

export function getLocationErrorInfo(code: LocationErrorCode): LocationErrorInfo {
  switch (code) {
    case "permission-denied":
      return {
        code,
        message: LOCATION_MESSAGES.permissionDenied,
        fatal: true,
        retrying: false,
      };
    case "unavailable":
      return {
        code,
        message: LOCATION_MESSAGES.unavailable,
        fatal: false,
        retrying: true,
      };
    case "timeout":
      return {
        code,
        message: LOCATION_MESSAGES.timeout,
        fatal: false,
        retrying: true,
      };
    case "unsupported":
      return {
        code,
        message: LOCATION_MESSAGES.unsupported,
        fatal: true,
        retrying: false,
      };
    case "insecure":
      return {
        code,
        message: LOCATION_MESSAGES.insecure,
        fatal: true,
        retrying: false,
      };
  }
}

export function isGeolocationSecureContext(locationLike: {
  readonly isSecureContext?: boolean;
  readonly hostname?: string;
}): boolean {
  if (locationLike.isSecureContext === true) {
    return true;
  }
  const host = (locationLike.hostname ?? "").toLowerCase();
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
}

export function normalizeHeadingDeg(
  headingDeg: number | null | undefined,
): number | null {
  if (typeof headingDeg !== "number" || !Number.isFinite(headingDeg)) {
    return null;
  }
  return ((headingDeg % 360) + 360) % 360;
}

export function normalizeGeolocationFix(
  coords: {
    readonly latitude: number;
    readonly longitude: number;
    readonly accuracy: number;
    readonly heading?: number | null;
    readonly speed?: number | null;
  },
  timestampMs: number,
  fallbackNowMs: number,
): GeolocationFix | null {
  const { latitude: lat, longitude: lon, accuracy } = coords;
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 ||
    lat > 90 ||
    lon < -180 ||
    lon > 180
  ) {
    return null;
  }

  const accuracyM =
    typeof accuracy === "number" && Number.isFinite(accuracy) && accuracy >= 0
      ? accuracy
      : 0;
  const speedMs =
    typeof coords.speed === "number" && Number.isFinite(coords.speed) && coords.speed >= 0
      ? coords.speed
      : null;
  const timestamp =
    typeof timestampMs === "number" && Number.isFinite(timestampMs) && timestampMs > 0
      ? timestampMs
      : fallbackNowMs;

  return {
    lat,
    lon,
    accuracyM,
    headingDeg: normalizeHeadingDeg(coords.heading),
    speedMs,
    timestamp,
  };
}

export function isPositionStale(
  position: GeolocationFix,
  nowMs: number,
  maxAgeMs = GEOLOCATION_STALE_AFTER_MS,
): boolean {
  if (!Number.isFinite(nowMs) || !Number.isFinite(position.timestamp)) {
    return true;
  }
  return nowMs - position.timestamp > maxAgeMs;
}

export function formatAccuracyWarning(accuracyM: number): string | null {
  if (!Number.isFinite(accuracyM) || accuracyM <= GEOLOCATION_ACCURACY_WARNING_M) {
    return null;
  }
  return `Nøyaktighet ca. ${Math.round(accuracyM)} m`;
}

export function formatLocationTimeOslo(timestampMs: number): string | null {
  if (!Number.isFinite(timestampMs)) {
    return null;
  }
  const date = new Date(timestampMs);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Oslo",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const hour = parts.find((part) => part.type === "hour")?.value;
  const minute = parts.find((part) => part.type === "minute")?.value;
  if (!hour || !minute) {
    return null;
  }
  return `${hour}:${minute}`;
}

export function formatStaleLocationLabel(timestampMs: number): string {
  const time = formatLocationTimeOslo(timestampMs);
  return time ? `Sist oppdatert ${time}` : "Sist oppdatert ukjent";
}

export function shouldShowLocationHeading(position: GeolocationFix | null): boolean {
  if (!position) return false;
  return (
    position.headingDeg !== null &&
    Number.isFinite(position.headingDeg) &&
    position.speedMs !== null &&
    Number.isFinite(position.speedMs) &&
    position.speedMs > GEOLOCATION_MIN_HEADING_SPEED_MS
  );
}

/**
 * Stanser URL-synkronisering av `lat`/`lng`/`zoom` mens brukeren følges, slik
 * at egen posisjon ikke havner i adressefeltet, historikken eller delte lenker.
 */
export function shouldPauseUrlSync(state: LocationTrackerState): boolean {
  return (
    state.followIntent &&
    (state.status === "following" ||
      state.status === "requesting" ||
      state.status === "stale")
  );
}

/**
 * Ren tilstandsmaskin for «Min posisjon» (Spec 15, del B):
 * `off | requesting | following | visible | stale | error`.
 */
export function locationTrackerReducer(
  state: LocationTrackerState,
  action: LocationTrackerAction,
): LocationTrackerState {
  switch (action.type) {
    case "TURN_OFF":
      return state.status === "off" ? state : INITIAL_LOCATION_STATE;

    case "TOGGLE_BUTTON": {
      if (state.status === "off" || state.status === "error") {
        return {
          ...INITIAL_LOCATION_STATE,
          status: "requesting",
          followIntent: true,
          shouldWatch: true,
        };
      }
      if (state.status === "requesting" || state.status === "following") {
        return INITIAL_LOCATION_STATE;
      }
      if (state.status === "visible") {
        return {
          ...state,
          status: "following",
          followIntent: true,
          shouldWatch: true,
        };
      }
      // `stale`: følgemodus slås av, mens ikke-følgende posisjon re-sentreres.
      if (state.followIntent) {
        return INITIAL_LOCATION_STATE;
      }
      return {
        ...state,
        followIntent: true,
        shouldWatch: true,
      };
    }

    case "USER_DRAGGED": {
      if (!state.followIntent) {
        return state;
      }
      if (state.status === "following") {
        return {
          ...state,
          status: "visible",
          followIntent: false,
        };
      }
      return {
        ...state,
        followIntent: false,
      };
    }

    case "POSITION": {
      if (state.status === "off" || !state.shouldWatch) {
        return state;
      }
      const bbox = action.bbox ?? SOGNDAL_BBOX;
      const stale = isPositionStale(action.fix, action.now);
      const nextStatus: LocationStatus = stale
        ? "stale"
        : state.followIntent
          ? "following"
          : "visible";
      return {
        status: nextStatus,
        followIntent: state.followIntent,
        position: action.fix,
        error: null,
        outsideCoverage: !isWithinBbox(action.fix.lon, action.fix.lat, bbox),
        updatedLabel: stale ? formatStaleLocationLabel(action.fix.timestamp) : null,
        accuracyWarning: formatAccuracyWarning(action.fix.accuracyM),
        showHeading: !stale && shouldShowLocationHeading(action.fix),
        shouldWatch: true,
      };
    }

    case "ERROR": {
      if (state.status === "off") {
        return state;
      }
      const info = getLocationErrorInfo(action.code);
      if (info.fatal) {
        return {
          ...INITIAL_LOCATION_STATE,
          status: "error",
          error: info,
        };
      }
      if (action.code === "unavailable" && state.position === null) {
        return {
          ...state,
          status: "error",
          followIntent: false,
          error: info,
          shouldWatch: true,
        };
      }
      return {
        ...state,
        error: info,
        shouldWatch: true,
      };
    }

    case "TICK": {
      if (
        !state.position ||
        state.status === "off" ||
        state.status === "error" ||
        state.status === "stale"
      ) {
        return state;
      }
      if (!isPositionStale(state.position, action.now)) {
        return state;
      }
      return {
        ...state,
        status: "stale",
        updatedLabel: formatStaleLocationLabel(state.position.timestamp),
        showHeading: false,
      };
    }
  }
}

export function getLocationButtonMeta(
  state: LocationTrackerState,
): LocationButtonMeta {
  switch (state.status) {
    case "off":
    case "error":
      return {
        label: "Vis min posisjon",
        title: "Vis min posisjon i kartet",
        pressed: false,
      };
    case "requesting":
      return {
        label: "Finner min posisjon (trykk for å avbryte)",
        title: "Finner min posisjon … Trykk for å avbryte",
        pressed: true,
      };
    case "following":
      return {
        label: "Slå av min posisjon (følger kartet)",
        title: "Følger posisjonen din — trykk for å slå av",
        pressed: true,
      };
    case "visible":
      return {
        label: "Sentrer på min posisjon",
        title: "Sentrer på posisjonen din og følg igjen",
        pressed: false,
      };
    case "stale":
      return state.followIntent
        ? {
            label: "Slå av min posisjon (gammel posisjon)",
            title: `${state.updatedLabel ?? "Gammel posisjon"} — trykk for å slå av`,
            pressed: true,
          }
        : {
            label: "Sentrer på min posisjon (gammel posisjon)",
            title: `${state.updatedLabel ?? "Gammel posisjon"} — trykk for å sentrere igjen`,
            pressed: false,
          };
  }
}

export function getLocationStatusNotice(
  state: LocationTrackerState,
): LocationStatusNotice | null {
  if (state.status === "off") {
    return null;
  }

  const extras: string[] = [];
  if (state.updatedLabel) {
    extras.push(state.updatedLabel);
  }
  if (state.accuracyWarning) {
    extras.push(state.accuracyWarning);
  }
  if (state.outsideCoverage) {
    extras.push(LOCATION_MESSAGES.outsideCoverage);
  }

  if (state.error) {
    if (state.error.fatal) {
      return {
        tone: "alert",
        message: state.error.message,
        secondaryMessages: [],
        dismissible: true,
      };
    }
    return {
      tone:
        state.error.code === "unavailable" && state.position === null
          ? "alert"
          : "status",
      message: state.error.message,
      secondaryMessages: extras,
      dismissible: state.error.code === "unavailable" && state.position === null,
    };
  }

  if (state.status === "requesting") {
    return {
      tone: "status",
      message: LOCATION_MESSAGES.locating,
      secondaryMessages: [],
      dismissible: false,
    };
  }

  if (extras.length === 0) {
    return null;
  }

  return {
    tone: "status",
    message: extras[0],
    secondaryMessages: extras.slice(1),
    dismissible: false,
  };
}

/**
 * Bygger en sfærisk GeoJSON-sirkel (64 segmenter) rundt brukerens posisjon
 * uten å importere `@types/geojson`.
 */
export function buildAccuracyCircleGeoJson(
  position: GeolocationFix | null,
  stale: boolean,
  segments = ACCURACY_CIRCLE_SEGMENTS,
): AccuracyCircleGeoJson {
  if (
    !position ||
    !Number.isFinite(position.lat) ||
    !Number.isFinite(position.lon) ||
    !Number.isFinite(position.accuracyM) ||
    position.accuracyM <= 0
  ) {
    return { type: "FeatureCollection", features: [] };
  }

  const safeSegments = Math.max(12, Math.trunc(segments));
  const angularDistance = position.accuracyM / EARTH_RADIUS_M;
  const lat1 = (position.lat * Math.PI) / 180;
  const lon1 = (position.lon * Math.PI) / 180;
  const ring: [number, number][] = [];

  for (let i = 0; i <= safeSegments; i += 1) {
    const bearing = (2 * Math.PI * i) / safeSegments;
    const sinLat2 =
      Math.sin(lat1) * Math.cos(angularDistance) +
      Math.cos(lat1) * Math.sin(angularDistance) * Math.cos(bearing);
    const lat2 = Math.asin(Math.max(-1, Math.min(1, sinLat2)));
    const lon2 =
      lon1 +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angularDistance) * Math.cos(lat1),
        Math.cos(angularDistance) - Math.sin(lat1) * Math.sin(lat2),
      );
    ring.push([(lon2 * 180) / Math.PI, (lat2 * 180) / Math.PI]);
  }
  ring[ring.length - 1] = [ring[0][0], ring[0][1]];

  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: {
          accuracyM: Math.round(position.accuracyM),
          stale,
        },
        geometry: {
          type: "Polygon",
          coordinates: [ring],
        },
      },
    ],
  };
}
