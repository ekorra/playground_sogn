import { LOCAL_CAMERAS } from "@/config/local-cameras";
import { SOGNDAL_BBOX, isWithinBbox, type BoundingBox } from "@/config/sogndal";
import type { CameraDisplayMode, CameraFeature, CameraSource } from "@/types/cameras";

const BBOX_ERROR_MESSAGE =
  "Ugyldig bbox-parameter (forventet minLon,minLat,maxLon,maxLat i WGS84)";

export type ParseBboxResult =
  | { readonly ok: true; readonly bbox: BoundingBox }
  | { readonly ok: false; readonly error: string };

/**
 * Validerer `bbox`-queryparameter (`minLon,minLat,maxLon,maxLat` i WGS84).
 * Tom/manglende parameter gir `SOGNDAL_BBOX`.
 */
export function parseBboxParam(raw: string | null): ParseBboxResult {
  if (raw === null || raw.trim() === "") {
    return { ok: true, bbox: SOGNDAL_BBOX };
  }

  const parts = raw.split(",").map((part) => part.trim());
  if (parts.length !== 4 || parts.some((part) => part.length === 0)) {
    return { ok: false, error: BBOX_ERROR_MESSAGE };
  }

  const numbers = parts.map((part) => Number(part));
  if (numbers.some((value) => !Number.isFinite(value))) {
    return { ok: false, error: BBOX_ERROR_MESSAGE };
  }

  const [minLon, minLat, maxLon, maxLat] = numbers;
  if (
    minLon < -180 ||
    maxLon > 180 ||
    minLat < -90 ||
    maxLat > 90 ||
    minLon >= maxLon ||
    minLat >= maxLat
  ) {
    return { ok: false, error: BBOX_ERROR_MESSAGE };
  }

  return {
    ok: true,
    bbox: { minLon, minLat, maxLon, maxLat },
  };
}

/**
 * Filtrerer lokale webkameraer innenfor angitt bounding box (standard `SOGNDAL_BBOX`).
 */
export function getLocalCameras(bbox: BoundingBox = SOGNDAL_BBOX): CameraSource[] {
  return LOCAL_CAMERAS.filter((camera) => isWithinBbox(camera.lon, camera.lat, bbox));
}

/**
 * Pakker en `CameraSource` som GeoJSON Point-feature for deling i felles MapLibre-lag.
 */
export function localCameraToFeature(camera: CameraSource): CameraFeature {
  return {
    type: "Feature",
    id: camera.id,
    geometry: {
      type: "Point",
      coordinates: [camera.lon, camera.lat],
    },
    properties: camera,
  };
}

/**
 * Avgjører om kameramodal skal vise direktebilde (`embed`) eller ren kildelenke (`link-only`).
 */
export function resolveCameraDisplayMode(
  camera: Pick<CameraSource, "embedAllowed" | "imageUrl">,
  imageLoadFailed: boolean,
): CameraDisplayMode {
  if (camera.embedAllowed && Boolean(camera.imageUrl) && !imageLoadFailed) {
    return "embed";
  }
  return "link-only";
}

/**
 * Legger til eller oppdaterer cache-busting parameter for manuell bildeoppdatering
 * uten å ødelegge eksisterende query-streng.
 */
export function buildRefreshableImageUrl(
  imageUrl: string,
  timestampMs: number,
  paramName: string = "t",
): string {
  const url = new URL(imageUrl);
  url.searchParams.set(paramName, String(Math.trunc(timestampMs)));
  return url.toString();
}
