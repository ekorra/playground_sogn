"use client";

import { useEffect, useState } from "react";
import {
  LOCAL_CAMERA_BADGE_CLASS,
  VEGVESEN_SOURCE_BADGE_CLASS,
} from "@/config/local-cameras";
import {
  CAMERA_FRESHNESS_META,
  VEGVESEN_SHORT_ATTRIBUTION,
  formatAgeLabel,
  formatCameraAvailabilityReason,
} from "@/config/vegvesen";
import {
  buildRefreshableImageUrl,
  resolveCameraDisplayMode,
} from "@/lib/cameras/local-cameras";
import type { CameraFeature } from "@/types/cameras";
import type { VegvesenWeatherStation } from "@/types/vegvesen";

interface CameraModalProps {
  readonly camera: CameraFeature | null;
  readonly siblingCameras: readonly CameraFeature[];
  readonly nearbyWeather: VegvesenWeatherStation | null;
  readonly refreshing: boolean;
  readonly onSelectCamera: (feature: CameraFeature) => void;
  readonly onRefresh: () => void;
  readonly onClose: () => void;
}

function formatNorwegianDateTime(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("nb-NO", {
    timeZone: "Europe/Oslo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function CameraModal({
  camera,
  siblingCameras,
  nearbyWeather,
  refreshing,
  onSelectCamera,
  onRefresh,
  onClose,
}: CameraModalProps) {
  const [cacheBuster, setCacheBuster] = useState<number>(() => Date.now());
  const [failedKey, setFailedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!camera) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [camera, onClose]);

  if (!camera) {
    return null;
  }

  const cam = camera.properties;
  const isLocal = cam.provider === "local";
  const meta = CAMERA_FRESHNESS_META[cam.freshness];
  const reasonLabel = formatCameraAvailabilityReason(cam.rawAvailability);
  const formattedTime = formatNorwegianDateTime(cam.updatedAt);
  const ageLabel = formatAgeLabel(cam.ageMinutes);
  const currentImageKey = `${cam.id}-${cacheBuster}`;
  const imageLoadFailed = failedKey === currentImageKey;
  const displayMode = resolveCameraDisplayMode(cam, imageLoadFailed);
  const isVegvesenUnavailable = !isLocal && cam.status === "unavailable";

  const imageSrc =
    !isVegvesenUnavailable && displayMode === "embed" && cam.imageUrl
      ? buildRefreshableImageUrl(
          cam.imageUrl,
          cacheBuster,
          isLocal ? "t" : "cacheBuster",
        )
      : null;

  const directionLabel = cam.orientation ?? cam.direction ?? null;

  const subtitleParts: string[] = [];
  if (isLocal) {
    if (cam.area) subtitleParts.push(cam.area);
    if (cam.elevationM !== null) subtitleParts.push(`${cam.elevationM} moh.`);
    if (directionLabel) subtitleParts.push(`Retning: ${directionLabel}`);
    subtitleParts.push(cam.attribution);
  } else {
    if (cam.area) subtitleParts.push(cam.area);
    if (cam.elevationM !== null) subtitleParts.push(`${cam.elevationM} moh.`);
    if (directionLabel) subtitleParts.push(`Retning: ${directionLabel}`);
    subtitleParts.push(VEGVESEN_SHORT_ATTRIBUTION);
    subtitleParts.push(
      formattedTime ? `Oppdatert ${formattedTime}` : "Tidspunkt ukjent",
    );
  }

  const subtitleText =
    subtitleParts.join(" · ") + (!isLocal && ageLabel ? ` (${ageLabel} siden)` : "");

  const handleManualRefresh = () => {
    setFailedKey(null);
    setCacheBuster((prev) => Math.max(Date.now(), prev + 1));
    onRefresh();
  };

  const linkOnlyMetadata = [
    cam.area ?? null,
    cam.elevationM !== null ? `${cam.elevationM} moh.` : null,
    cam.attribution,
  ]
    .filter((item): item is string => Boolean(item))
    .join(" · ");

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-sm sm:p-6"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isLocal ? "Lokalt webkamera" : "Vegkamera"}
        className="max-h-[90dvh] w-[min(42rem,100%)] overflow-y-auto rounded-2xl border border-slate-700/90 bg-slate-900 text-slate-100 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-4 py-3.5 sm:px-5">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-100">{cam.name}</h2>
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                  isLocal ? LOCAL_CAMERA_BADGE_CLASS : VEGVESEN_SOURCE_BADGE_CLASS
                }`}
              >
                {isLocal ? "Lokalt kamera" : "Statens vegvesen"}
              </span>
              {cam.roadLabel && (
                <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs font-medium text-slate-200">
                  {cam.roadLabel}
                </span>
              )}
              {!isLocal && (
                <span
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                >
                  {meta.label}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">{subtitleText}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Lukk kamera"
            className="shrink-0 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
          >
            Lukk
          </button>
        </div>

        <div className="space-y-3 p-4 sm:p-5">
          {siblingCameras.length > 1 && (
            <div
              role="tablist"
              aria-label="Velg kameraretning"
              className="flex flex-wrap gap-1.5"
            >
              {siblingCameras.map((sibling, index) => {
                const selected = sibling.id === camera.id;
                const tabLabel =
                  sibling.properties.orientation ??
                  sibling.properties.direction ??
                  `Retning ${index + 1}`;
                return (
                  <button
                    key={sibling.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => {
                      setFailedKey(null);
                      onSelectCamera(sibling);
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                      selected
                        ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
                        : "border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    {tabLabel}
                  </button>
                );
              })}
            </div>
          )}

          {!isLocal && cam.freshness === "unavailable" && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200"
            >
              <strong className="font-semibold">{reasonLabel}.</strong>{" "}
              Statens vegvesen melder at dette kameraet ikke leverer bilde akkurat nå.
            </div>
          )}

          {!isLocal && cam.freshness === "stale" && (
            <div
              role="status"
              className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs text-amber-200"
            >
              <strong className="font-semibold">Gammelt bilde:</strong>{" "}
              Siste metadata-oppdatering er eldre enn 60 minutter
              {ageLabel ? ` (${ageLabel} siden)` : ""}. Bildet kan avvike fra dagens forhold.
            </div>
          )}

          {!isLocal && cam.freshness === "unknown" && (
            <div
              role="status"
              className="rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs text-sky-200"
            >
              <strong className="font-semibold">Ukjent status/tidspunkt:</strong>{" "}
              Kameraet mangler oppdateringsstatus eller tidsstempel i katalogen.
            </div>
          )}

          <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
            {isVegvesenUnavailable ? (
              <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
                <p className="text-sm font-medium text-rose-200">{reasonLabel}</p>
                <p className="text-xs text-slate-400">
                  Prøv manuell oppdatering senere eller sjekk trafikkartet hos Statens vegvesen.
                </p>
              </div>
            ) : displayMode === "link-only" || !imageSrc ? (
              <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-100">{cam.name}</p>
                  {linkOnlyMetadata && (
                    <p className="text-xs text-slate-400">{linkOnlyMetadata}</p>
                  )}
                </div>
                <p className="max-w-md text-xs text-slate-300">
                  {imageLoadFailed
                    ? "Kunne ikke laste kamerabilde direkte fra kilden akkurat nå."
                    : "Direkte bildevisning er deaktivert for dette kameraet. Åpne kildesiden for å se oppdatert bilde."}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <a
                    href={cam.pageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-violet-400/50 bg-violet-500/20 px-3.5 py-2 text-xs font-semibold text-violet-100 transition hover:bg-violet-500/30"
                  >
                    Se webkamera hos kilde ↗
                  </a>
                  {imageLoadFailed && cam.embedAllowed && cam.imageUrl && (
                    <button
                      type="button"
                      onClick={handleManualRefresh}
                      className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-100 transition hover:bg-slate-700"
                    >
                      Prøv igjen
                    </button>
                  )}
                </div>
              </div>
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                key={currentImageKey}
                src={imageSrc}
                alt={`${isLocal ? "Lokalt webkamera" : "Vegkamera"}: ${cam.name}${directionLabel ? ` mot ${directionLabel}` : ""}`}
                referrerPolicy="no-referrer"
                onError={() => setFailedKey(currentImageKey)}
                className="aspect-[16/9] w-full bg-slate-950 object-contain"
              />
            )}
          </div>

          {nearbyWeather && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs">
              <span className="font-medium text-slate-300">
                Nærmeste vegvær: {nearbyWeather.name}
              </span>
              <span className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-200">
                <span>
                  Luft:{" "}
                  {nearbyWeather.airTemperatureC !== null
                    ? `${nearbyWeather.airTemperatureC.toFixed(1).replace(".", ",")} °C`
                    : "—"}
                </span>
                <span>
                  Veg:{" "}
                  {nearbyWeather.roadSurfaceTemperatureC !== null
                    ? `${nearbyWeather.roadSurfaceTemperatureC.toFixed(1).replace(".", ",")} °C`
                    : "—"}
                </span>
                <span>
                  Vind:{" "}
                  {nearbyWeather.windSpeedMs !== null
                    ? `${nearbyWeather.windSpeedMs.toFixed(1).replace(".", ",")} m/s`
                    : "—"}
                </span>
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3">
            <div className="space-y-0.5 text-[11px] text-slate-400">
              <p>{cam.attribution}</p>
              <p className="text-[10px] text-slate-500">
                {isLocal
                  ? "Bildet lastes direkte fra kilden uten server-side proxy og vises ubeskåret med kreditering."
                  : "Merk: Oppdateringstidspunkt viser siste katalogmetadata, ikke garantert opptakstidspunkt."}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <a
                href={cam.pageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
              >
                {isLocal ? "Åpne hos kilde ↗" : "Vegvesen trafikk ↗"}
              </a>
              <button
                type="button"
                onClick={handleManualRefresh}
                disabled={refreshing}
                className="rounded-lg border border-emerald-500/50 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/30 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
              >
                {refreshing ? "Oppdaterer…" : "Oppdater bilde"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
