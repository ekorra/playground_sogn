import { formatAgeLabel } from "@/config/vegvesen";
import type { CameraFeature, CameraSource } from "@/types/cameras";

export interface ShouldFetchCamerasInput {
  readonly layerEnabled: boolean;
  readonly themeOpen: boolean;
  readonly lastFetchedTick: number | null;
  readonly refreshTick: number;
}

export interface CameraCardGroup {
  readonly key: string;
  readonly primary: CameraFeature;
  readonly cameras: readonly CameraFeature[];
  readonly directionCount: number;
  readonly staleCount: number;
  readonly unavailableCount: number;
}

export type CameraStatusTone = "unavailable" | "stale" | "unknown";

export interface CameraStatusLabel {
  readonly label: string;
  readonly tone: CameraStatusTone;
  readonly icon: "alert" | "clock" | "info";
}

export interface CameraIssueCounts {
  readonly total: number;
  readonly unavailableCount: number;
  readonly staleCount: number;
}

export const CAMERA_SWIPE_MIN_DISTANCE_PX = 48;

/**
 * Avgjører om `useCameras` skal hente kameradata nå.
 * Henter først når Kamera-temaet åpnes eller kartlaget slås på, bare én gang
 * automatisk, og på nytt ved eksplisitt manuell oppdatering (`refreshTick`).
 */
export function shouldFetchCameras({
  layerEnabled,
  themeOpen,
  lastFetchedTick,
  refreshTick,
}: ShouldFetchCamerasInput): boolean {
  if (!layerEnabled && !themeOpen) {
    return false;
  }
  if (lastFetchedTick === null) {
    return true;
  }
  return refreshTick > lastFetchedTick;
}

/**
 * Henter felles lokasjonsprefiks for Statens vegvesen-kameraer (`1429050_1` -> `1429050`).
 */
export function getCameraSitePrefix(cameraId: string): string | null {
  const match = /^(\d+)_\d+$/.exec(cameraId);
  return match ? match[1] : null;
}

/**
 * Avgjører om to kameraer representerer ulike retninger på samme sted og kilde.
 * Lokale fjellkameraer og Vegvesen-kameraer slås aldri sammen.
 */
export function areCamerasAtSameSite(a: CameraFeature, b: CameraFeature): boolean {
  if (a.properties.provider !== b.properties.provider) {
    return false;
  }
  const sameSpot =
    a.properties.lat.toFixed(4) === b.properties.lat.toFixed(4) &&
    a.properties.lon.toFixed(4) === b.properties.lon.toFixed(4);
  if (sameSpot) {
    return true;
  }
  if (a.properties.provider !== "vegvesen") {
    return false;
  }
  const prefixA = getCameraSitePrefix(a.id);
  const prefixB = getCameraSitePrefix(b.id);
  return prefixA !== null && prefixA === prefixB;
}

function getDirectionLabel(camera: CameraSource): string {
  return camera.orientation ?? camera.direction ?? "";
}

function getPrimaryCameraRank(camera: CameraSource): number {
  const hasEmbed = camera.embedAllowed && Boolean(camera.imageUrl);
  if (camera.status === "available") {
    if (camera.freshness === "fresh" && hasEmbed) return 0;
    if (camera.freshness === "unknown" && hasEmbed) return 1;
    if (camera.freshness === "stale" && hasEmbed) return 2;
    return 3;
  }
  if (camera.status === "unknown") {
    return 4;
  }
  return 5;
}

/**
 * Sorterer kameraer med fjell (`local`) før veg (`vegvesen`), deretter etter navn (nb-NO).
 */
export function compareCamerasFjellFirst(a: CameraFeature, b: CameraFeature): number {
  const providerRankA = a.properties.provider === "local" ? 0 : 1;
  const providerRankB = b.properties.provider === "local" ? 0 : 1;
  if (providerRankA !== providerRankB) {
    return providerRankA - providerRankB;
  }

  const nameDiff = a.properties.name.localeCompare(b.properties.name, "nb-NO");
  if (nameDiff !== 0) {
    return nameDiff;
  }

  const rankDiff =
    getPrimaryCameraRank(a.properties) - getPrimaryCameraRank(b.properties);
  if (rankDiff !== 0) {
    return rankDiff;
  }

  const dirDiff = getDirectionLabel(a.properties).localeCompare(
    getDirectionLabel(b.properties),
    "nb-NO",
  );
  if (dirDiff !== 0) {
    return dirDiff;
  }

  return a.id.localeCompare(b.id, "nb-NO");
}

/**
 * Sorterer søskenkameraer på samme sted slik at beste/ferskeste visning kommer først.
 */
export function compareSiblingCameras(a: CameraFeature, b: CameraFeature): number {
  const rankDiff =
    getPrimaryCameraRank(a.properties) - getPrimaryCameraRank(b.properties);
  if (rankDiff !== 0) {
    return rankDiff;
  }
  return a.id.localeCompare(b.id, "nb-NO");
}

/**
 * Samler kameraer med flere retninger på samme sted i ett kort («N retninger»),
 * og sorterer kortene med fjell før veg, deretter etter navn.
 */
export function groupCamerasBySite(
  cameras: readonly CameraFeature[],
): CameraCardGroup[] {
  const buckets: CameraFeature[][] = [];

  for (const camera of cameras) {
    const existing = buckets.find((bucket) =>
      bucket.some((item) => areCamerasAtSameSite(item, camera)),
    );
    if (existing) {
      existing.push(camera);
    } else {
      buckets.push([camera]);
    }
  }

  const groups: CameraCardGroup[] = buckets.map((bucket) => {
    const sortedMembers = [...bucket].sort(compareSiblingCameras);
    const primary = sortedMembers[0];
    let staleCount = 0;
    let unavailableCount = 0;

    for (const member of sortedMembers) {
      if (member.properties.status === "unavailable") {
        unavailableCount += 1;
      } else if (member.properties.freshness === "stale") {
        staleCount += 1;
      }
    }

    return {
      key: primary.id,
      primary,
      cameras: sortedMembers,
      directionCount: sortedMembers.length,
      staleCount,
      unavailableCount,
    };
  });

  return groups.sort((a, b) => compareCamerasFjellFirst(a.primary, b.primary));
}

/**
 * Formaterer kameraets alder til norsk tekst uten å gjette manglende tidspunkt.
 */
export function formatCameraAgeText(
  camera: Pick<CameraSource, "ageMinutes">,
): string {
  const label = formatAgeLabel(camera.ageMinutes);
  if (!label) {
    return "Tidspunkt ukjent";
  }
  return `${label} siden`;
}

/**
 * Returnerer nøytral statusmerking (ikon + tekst) for utilgjengelig, gammelt (> 60 min)
 * eller ukjent Vegvesen-kamera. Returnerer `null` for ferske Vegvesen-bilder og lokale
 * kameraer (som allerede merkes med «Tidspunkt ukjent»).
 */
export function getCameraStatusLabel(
  camera: Pick<CameraSource, "provider" | "status" | "freshness">,
): CameraStatusLabel | null {
  if (camera.status === "unavailable" || camera.freshness === "unavailable") {
    return {
      label: "Utilgjengelig",
      tone: "unavailable",
      icon: "alert",
    };
  }
  if (camera.freshness === "stale") {
    return {
      label: "Gammelt (> 60 min)",
      tone: "stale",
      icon: "clock",
    };
  }
  if (camera.provider === "vegvesen" && camera.freshness === "unknown") {
    return {
      label: "Ukjent status",
      tone: "unknown",
      icon: "info",
    };
  }
  return null;
}

/**
 * Teller utilgjengelige og gamle (> 60 min) kameraer i gjeldende utvalg.
 */
export function countCameraIssues(
  cameras: readonly CameraFeature[],
): CameraIssueCounts {
  let unavailableCount = 0;
  let staleCount = 0;

  for (const feature of cameras) {
    if (feature.properties.status === "unavailable") {
      unavailableCount += 1;
    } else if (feature.properties.freshness === "stale") {
      staleCount += 1;
    }
  }

  return {
    total: unavailableCount + staleCount,
    unavailableCount,
    staleCount,
  };
}

/**
 * Formaterer kort norsk oppsummering av utilgjengelige og gamle kameraer.
 */
export function formatCameraIssueSummary(
  counts: Pick<CameraIssueCounts, "unavailableCount" | "staleCount">,
): string | null {
  const parts: string[] = [];
  if (counts.unavailableCount > 0) {
    parts.push(
      counts.unavailableCount === 1
        ? "1 utilgjengelig"
        : `${counts.unavailableCount} utilgjengelige`,
    );
  }
  if (counts.staleCount > 0) {
    parts.push(
      counts.staleCount === 1
        ? "1 gammelt (> 60 min)"
        : `${counts.staleCount} gamle (> 60 min)`,
    );
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

/**
 * Beregner ny indeks ved horisontalt sveip mellom søskenretninger i `CameraModal`.
 * Ignorerer korte bevegelser og hovedsakelig vertikal rulling.
 */
export function resolveSiblingSwipeIndex(params: {
  readonly currentIndex: number;
  readonly total: number;
  readonly deltaX: number;
  readonly deltaY: number;
  readonly minDistancePx?: number;
}): number | null {
  const {
    currentIndex,
    total,
    deltaX,
    deltaY,
    minDistancePx = CAMERA_SWIPE_MIN_DISTANCE_PX,
  } = params;

  if (total <= 1 || currentIndex < 0 || currentIndex >= total) {
    return null;
  }
  if (Math.abs(deltaX) < minDistancePx) {
    return null;
  }
  if (Math.abs(deltaX) <= Math.abs(deltaY) * 1.2) {
    return null;
  }

  if (deltaX < 0) {
    return (currentIndex + 1) % total;
  }
  return (currentIndex - 1 + total) % total;
}

/**
 * Kompakt norsk temperaturformatering for vegværlisten (desimalkomma og ekte minustegn).
 */
export function formatRoadWeatherTempCompact(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const rounded = Math.round(value * 10) / 10;
  const normalized = Object.is(rounded, -0) || rounded === 0 ? 0 : rounded;
  const sign = normalized < 0 ? "−" : "";
  return `${sign}${Math.abs(normalized).toFixed(1).replace(".", ",")} °C`;
}

/**
 * Kompakt norsk vindformatering for vegværlisten.
 */
export function formatRoadWeatherWindCompact(value: number | null): string | null {
  if (value === null || !Number.isFinite(value)) return null;
  const rounded = Math.round(value * 10) / 10;
  const normalized = Object.is(rounded, -0) || rounded === 0 ? 0 : rounded;
  return `${normalized.toFixed(1).replace(".", ",")} m/s`;
}
