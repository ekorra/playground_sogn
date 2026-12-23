import { SOGNDAL_BBOX, isWithinBbox, type BoundingBox } from "@/config/sogndal";
import type { CameraRightsStatus, CameraSource } from "@/types/cameras";

export const LOCAL_CAMERA_MARKER_COLOR = "#8b5cf6";
export const LOCAL_CAMERA_MARKER_STROKE = "#f5f3ff";
export const LOCAL_CAMERA_BADGE_CLASS =
  "border-violet-400/50 bg-violet-500/20 text-violet-200";
export const VEGVESEN_SOURCE_BADGE_CLASS =
  "border-slate-600 bg-slate-800/90 text-slate-200";

export const VALID_CAMERA_RIGHTS_STATUSES = new Set<CameraRightsStatus>([
  "public-page-attribution",
  "explicit-permission",
  "link-only",
]);

/**
 * Kuraterte lokale webkameraer rundt Sogndal (speiler rettighetsmatrisen i Spec 05).
 * Sett `embedAllowed: false` for å bytte et kamera over til ren kildelenke-visning.
 */
export const LOCAL_CAMERAS: readonly CameraSource[] = [
  {
    id: "hodlekve-skisenter",
    name: "Sogndal Skisenter – Hodlekve",
    area: "Sogndalsdalen",
    provider: "local",
    lat: 61.285,
    lon: 6.993,
    elevationM: 475,
    direction: null,
    orientation: null,
    roadNumber: null,
    roadLabel: null,
    imageUrl:
      "https://cdn.norwaylive.tv/snapshots/6637b019-aeab-4a45-b671-f1f9bae39d09/kam2utsnitt1.jpg",
    pageUrl: "https://www.sogndalskisenter.no/sno-og-vaer",
    updatedAt: null,
    publicationTime: null,
    status: "available",
    rawAvailability: null,
    freshness: "unknown",
    ageMinutes: null,
    attribution: "Sogndal Skisenter / Norway Live",
    embedAllowed: true,
    rightsStatus: "public-page-attribution",
    rightsNotes:
      "Offentlig stillbilde via Norway Live. Vis ubeskåret (object-contain) så logo ikke klippes, og lenk alltid til kilde. Avklar egen firmakode/avtale før fase 3 timelapse (task-008).",
  },
  {
    id: "rindabotn-skisenter",
    name: "Sogndal Skisenter – Rindabotn",
    area: "Sogndalsdalen",
    provider: "local",
    lat: 61.3045,
    lon: 6.9685,
    elevationM: 980,
    direction: null,
    orientation: null,
    roadNumber: null,
    roadLabel: null,
    imageUrl:
      "https://cdn.norwaylive.tv/snapshots/6637b019-aeab-4a45-b671-f1f9bae39d09/kam1utsnitt1.jpg",
    pageUrl: "https://www.sogndalskisenter.no/sno-og-vaer",
    updatedAt: null,
    publicationTime: null,
    status: "available",
    rawAvailability: null,
    freshness: "unknown",
    ageMinutes: null,
    attribution: "Sogndal Skisenter / Norway Live",
    embedAllowed: true,
    rightsStatus: "public-page-attribution",
    rightsNotes:
      "Offentlig stillbilde via Norway Live. Vis ubeskåret (object-contain) så logo ikke klippes, og lenk alltid til kilde. Avklar egen firmakode/avtale før fase 3 timelapse (task-008).",
  },
  {
    id: "sogn-skisenter-botn",
    name: "Sogn Skisenter – Botnstasjonen",
    area: "Hafslo",
    provider: "local",
    lat: 61.3185,
    lon: 7.213,
    elevationM: 325,
    direction: null,
    orientation: null,
    roadNumber: null,
    roadLabel: null,
    imageUrl: "https://sognskisenter.org/webkam/parkering/image.jpg",
    pageUrl: "https://www.sognskisenter.no/webcams",
    updatedAt: null,
    publicationTime: null,
    status: "available",
    rawAvailability: null,
    freshness: "unknown",
    ageMinutes: null,
    attribution: "Sogn Skisenter (Heggmyrane)",
    embedAllowed: true,
    rightsStatus: "public-page-attribution",
    rightsNotes:
      "Offentlig stillbilde som oppdateres hvert minutt. Vis attribusjon og kildelenke.",
  },
  {
    id: "sogn-skisenter-topp",
    name: "Sogn Skisenter – Toppstasjonen",
    area: "Hafslo",
    provider: "local",
    lat: 61.329,
    lon: 7.232,
    elevationM: 900,
    direction: null,
    orientation: null,
    roadNumber: null,
    roadLabel: null,
    imageUrl: "https://sognskisenter.org/webkam/rodekorshytta/image.jpg",
    pageUrl: "https://www.sognskisenter.no/webcams",
    updatedAt: null,
    publicationTime: null,
    status: "available",
    rawAvailability: null,
    freshness: "unknown",
    ageMinutes: null,
    attribution: "Sogn Skisenter (Heggmyrane)",
    embedAllowed: true,
    rightsStatus: "public-page-attribution",
    rightsNotes: "Offentlig stillbilde. Vis attribusjon og kildelenke.",
  },
  {
    id: "turtagro-hotel",
    name: "Turtagrø Hotel – Hurrungane",
    area: "Luster / Sognefjellet",
    provider: "local",
    lat: 61.503,
    lon: 7.801,
    elevationM: 884,
    direction: null,
    orientation: null,
    roadNumber: null,
    roadLabel: null,
    imageUrl: "https://turtagro.no/images/image_00001.jpg",
    pageUrl: "https://turtagro.no/webkamera/",
    updatedAt: null,
    publicationTime: null,
    status: "available",
    rawAvailability: null,
    freshness: "unknown",
    ageMinutes: null,
    attribution: "Turtagrø Hotel",
    embedAllowed: true,
    rightsStatus: "public-page-attribution",
    rightsNotes: "Offentlig stillbilde. Vis attribusjon og kildelenke.",
  },
];

function isValidHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Validerer lokal kamerakatalog mot datamodell, HTTPS-krav, rettighetsstatus og bbox.
 * Returnerer liste med feilmeldinger (tom liste betyr gyldig katalog).
 */
export function validateLocalCameras(
  cameras: readonly CameraSource[],
  bbox: BoundingBox = SOGNDAL_BBOX,
): string[] {
  const errors: string[] = [];
  const seenIds = new Set<string>();

  for (let index = 0; index < cameras.length; index += 1) {
    const camera = cameras[index];
    const idLabel = camera.id.trim().length > 0 ? camera.id : `index:${index}`;

    if (camera.id.trim().length === 0) {
      errors.push(`[${idLabel}] mangler gyldig id`);
    } else if (seenIds.has(camera.id)) {
      errors.push(`[${idLabel}] duplikat id`);
    } else {
      seenIds.add(camera.id);
    }

    if (camera.name.trim().length === 0) {
      errors.push(`[${idLabel}] mangler navn`);
    }

    if (camera.provider !== "local") {
      errors.push(`[${idLabel}] provider må være "local" (fikk "${camera.provider}")`);
    }

    if (!Number.isFinite(camera.lat) || !Number.isFinite(camera.lon)) {
      errors.push(`[${idLabel}] koordinater må være endelige tall`);
    } else if (!isWithinBbox(camera.lon, camera.lat, bbox)) {
      errors.push(`[${idLabel}] koordinater (${camera.lat}, ${camera.lon}) ligger utenfor bbox`);
    }

    if (!isValidHttpsUrl(camera.pageUrl)) {
      errors.push(`[${idLabel}] pageUrl må være en gyldig https://-URL`);
    }

    if (camera.imageUrl !== null && !isValidHttpsUrl(camera.imageUrl)) {
      errors.push(`[${idLabel}] imageUrl må være en gyldig https://-URL`);
    }

    if (camera.embedAllowed && camera.imageUrl === null) {
      errors.push(`[${idLabel}] embedAllowed=true krever ikke-null imageUrl`);
    }

    if (camera.attribution.trim().length === 0) {
      errors.push(`[${idLabel}] attribution kan ikke være tom`);
    }

    if (!camera.rightsStatus || !VALID_CAMERA_RIGHTS_STATUSES.has(camera.rightsStatus)) {
      errors.push(`[${idLabel}] rightsStatus mangler eller er ugyldig`);
    }
  }

  return errors;
}
