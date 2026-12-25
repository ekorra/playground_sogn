"use client";

import { type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from "react";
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
import { Icon } from "@/components/ui/Icon";
import { StatusNote } from "@/components/ui/StatusNote";
import {
  buildRefreshableImageUrl,
  resolveCameraDisplayMode,
} from "@/lib/cameras/local-cameras";
import {
  formatRoadWeatherTempCompact,
  formatRoadWeatherWindCompact,
  resolveSiblingSwipeIndex,
} from "@/lib/cameras/view-model";
import { joinClasses } from "@/lib/ui/primitives";
import type { CameraFeature } from "@/types/cameras";
import type { VegvesenWeatherStation } from "@/types/vegvesen";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

interface CameraModalProps {
  readonly camera: CameraFeature | null;
  readonly siblingCameras: readonly CameraFeature[];
  readonly nearbyWeather: VegvesenWeatherStation | null;
  readonly refreshing: boolean;
  readonly onSelectCamera: (feature: CameraFeature) => void;
  readonly onShowInMap?: (feature: CameraFeature) => void;
  readonly onRefresh: () => void;
  readonly onClose: () => void;
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].filter(
    (element) =>
      !element.hasAttribute("disabled") &&
      element.getAttribute("aria-hidden") !== "true" &&
      element.getClientRects().length > 0,
  );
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
  onShowInMap,
  onRefresh,
  onClose,
}: CameraModalProps) {
  const [cacheBuster, setCacheBuster] = useState<number>(() => Date.now());
  const [failedKey, setFailedKey] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const swipeStartRef = useRef<{
    readonly pointerId: number;
    readonly x: number;
    readonly y: number;
  } | null>(null);

  const isOpen = camera !== null;

  // Fang opp åpner ved åpning, sett fokus inn i dialogen, og gi fokus tilbake ved lukking.
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      closeButtonRef.current?.focus();
    } else if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
      const opener = previousFocusRef.current;
      previousFocusRef.current = null;
      if (opener && opener.isConnected) {
        opener.focus();
      }
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (wasOpenRef.current) {
        const opener = previousFocusRef.current;
        previousFocusRef.current = null;
        wasOpenRef.current = false;
        if (opener && opener.isConnected) {
          opener.focus();
        }
      }
    };
  }, []);

  // Lukk på Escape og hold Tab / Shift+Tab fanget inni dialogen.
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== "Tab") {
        return;
      }

      const dialog = dialogRef.current;
      if (!dialog) return;

      const focusables = getFocusableElements(dialog);
      if (focusables.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;

      if (event.shiftKey) {
        if (!active || active === first || !dialog.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (!active || active === last || !dialog.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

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

  const currentSiblingIndex = siblingCameras.findIndex(
    (sibling) => sibling.id === camera.id,
  );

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

  const selectSiblingByIndex = (nextIndex: number, moveFocus = false) => {
    const nextCamera = siblingCameras[nextIndex];
    if (!nextCamera || nextCamera.id === camera.id) return;
    setFailedKey(null);
    onSelectCamera(nextCamera);
    if (moveFocus) {
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleTablistKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (siblingCameras.length <= 1 || currentSiblingIndex < 0) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      selectSiblingByIndex((currentSiblingIndex + 1) % siblingCameras.length, true);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      selectSiblingByIndex(
        (currentSiblingIndex - 1 + siblingCameras.length) % siblingCameras.length,
        true,
      );
    }
  };

  const handleMediaPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (siblingCameras.length <= 1) return;
    swipeStartRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    };
  };

  const handleMediaPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || start.pointerId !== event.pointerId) return;

    const nextIndex = resolveSiblingSwipeIndex({
      currentIndex: currentSiblingIndex,
      total: siblingCameras.length,
      deltaX: event.clientX - start.x,
      deltaY: event.clientY - start.y,
    });
    if (nextIndex !== null) {
      selectSiblingByIndex(nextIndex);
    }
  };

  const handleMediaPointerCancel = () => {
    swipeStartRef.current = null;
  };

  const linkOnlyMetadata = [
    cam.area ?? null,
    cam.elevationM !== null ? `${cam.elevationM} moh.` : null,
    cam.attribution,
  ]
    .filter((item): item is string => Boolean(item))
    .join(" · ");

  const nearbyWindLabel = nearbyWeather
    ? formatRoadWeatherWindCompact(nearbyWeather.windSpeedMs)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch justify-center bg-surface lg:items-center lg:bg-ink/60 lg:p-6 lg:backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={isLocal ? "Lokalt webkamera" : "Vegkamera"}
        className="flex h-[100dvh] w-full flex-col overflow-y-auto bg-surface pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-ink lg:h-auto lg:max-h-[90dvh] lg:w-[min(42rem,100%)] lg:rounded-card lg:border lg:border-line lg:py-0 lg:shadow-map-card"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-line bg-surface px-4 py-3.5 sm:px-5">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-ink">{cam.name}</h2>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  isLocal ? LOCAL_CAMERA_BADGE_CLASS : VEGVESEN_SOURCE_BADGE_CLASS
                }`}
              >
                {isLocal ? "Lokalt kamera" : "Statens vegvesen"}
              </span>
              {cam.roadLabel ? (
                <span className="rounded bg-fill px-2 py-0.5 text-xs font-semibold text-ink">
                  {cam.roadLabel}
                </span>
              ) : null}
              {!isLocal ? (
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                >
                  {meta.label}
                </span>
              ) : null}
            </div>
            <p className="text-[13px] text-muted">{subtitleText}</p>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Lukk kamera"
            className="ui-focus-ring inline-flex min-h-12 min-w-12 shrink-0 cursor-pointer items-center justify-center rounded-button border border-outline bg-fill px-3.5 py-2 text-sm font-semibold text-ink transition-colors hover:bg-fill-strong lg:min-h-9 lg:min-w-0 lg:px-3 lg:py-1.5 lg:text-xs"
          >
            Lukk
          </button>
        </div>

        <div className="space-y-3 p-4 sm:p-5">
          {siblingCameras.length > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="tablist"
                aria-label="Velg kameraretning"
                onKeyDown={handleTablistKeyDown}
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
                      ref={(el) => {
                        tabRefs.current[index] = el;
                      }}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => selectSiblingByIndex(index)}
                      className={joinClasses(
                        "ui-focus-ring min-h-11 cursor-pointer rounded-button border px-3 py-1 text-[13px] font-semibold transition-colors lg:min-h-9 lg:text-xs",
                        selected
                          ? "border-ink bg-ink text-surface"
                          : "border-line bg-fill text-ink hover:bg-fill-strong",
                      )}
                    >
                      {tabLabel}
                    </button>
                  );
                })}
              </div>
              {currentSiblingIndex >= 0 ? (
                <p className="text-[13px] text-muted">
                  Retning {currentSiblingIndex + 1} av {siblingCameras.length}
                </p>
              ) : null}
            </div>
          ) : null}

          {!isLocal && cam.freshness === "unavailable" ? (
            <StatusNote tone="error" title={reasonLabel}>
              Statens vegvesen melder at dette kameraet ikke leverer bilde akkurat nå.
            </StatusNote>
          ) : null}

          {!isLocal && cam.freshness === "stale" ? (
            <StatusNote tone="stale">
              <strong className="font-semibold text-ink">Gammelt bilde:</strong> Siste
              metadata-oppdatering er eldre enn 60 minutter
              {ageLabel ? ` (${ageLabel} siden)` : ""}. Bildet kan avvike fra dagens
              forhold.
            </StatusNote>
          ) : null}

          {!isLocal && cam.freshness === "unknown" ? (
            <StatusNote tone="empty">
              <strong className="font-semibold text-ink">Ukjent status/tidspunkt:</strong>{" "}
              Kameraet mangler oppdateringsstatus eller tidsstempel i katalogen.
            </StatusNote>
          ) : null}

          <div
            onPointerDown={handleMediaPointerDown}
            onPointerUp={handleMediaPointerUp}
            onPointerCancel={handleMediaPointerCancel}
            className="overflow-hidden rounded-control border border-line bg-fill-strong touch-pan-y"
          >
            {isVegvesenUnavailable ? (
              <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
                <p className="text-sm font-bold text-ink">{reasonLabel}</p>
                <p className="text-[13px] text-muted">
                  Prøv manuell oppdatering senere eller sjekk trafikkartet hos Statens
                  vegvesen.
                </p>
              </div>
            ) : displayMode === "link-only" || !imageSrc ? (
              <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
                <div className="space-y-1">
                  <p className="text-sm font-bold text-ink">{cam.name}</p>
                  {linkOnlyMetadata ? (
                    <p className="text-[13px] text-muted">{linkOnlyMetadata}</p>
                  ) : null}
                </div>
                <p className="max-w-md text-[13px] text-muted">
                  {imageLoadFailed
                    ? "Kunne ikke laste kamerabilde direkte fra kilden akkurat nå."
                    : "Direkte bildevisning er deaktivert for dette kameraet. Åpne kildesiden for å se oppdatert bilde."}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <a
                    href={cam.pageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ui-focus-ring inline-flex min-h-11 items-center rounded-button bg-ink px-3.5 py-2 text-[13px] font-semibold text-surface transition-opacity hover:opacity-90 lg:min-h-9 lg:text-xs"
                  >
                    Se webkamera hos kilde ↗
                  </a>
                  {imageLoadFailed && cam.embedAllowed && cam.imageUrl ? (
                    <button
                      type="button"
                      onClick={handleManualRefresh}
                      className="ui-focus-ring min-h-11 cursor-pointer rounded-button border border-outline bg-surface px-3 py-2 text-[13px] font-semibold text-ink transition-colors hover:bg-fill-strong lg:min-h-9 lg:text-xs"
                    >
                      Prøv igjen
                    </button>
                  ) : null}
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
                className="aspect-[16/9] w-full bg-fill-strong object-contain select-none"
              />
            )}
          </div>

          {nearbyWeather ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line bg-fill px-3 py-2 text-[13px]">
              <span className="font-semibold text-ink">
                Nærmeste vegvær: {nearbyWeather.name}
              </span>
              <span className="flex flex-wrap items-center gap-3 text-[13px] text-muted">
                <span>
                  Luft: {formatRoadWeatherTempCompact(nearbyWeather.airTemperatureC)}
                </span>
                <span>
                  Veg: {formatRoadWeatherTempCompact(nearbyWeather.roadSurfaceTemperatureC)}
                </span>
                <span>Vind: {nearbyWindLabel ?? "—"}</span>
              </span>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
            <div className="space-y-0.5 text-xs text-muted">
              <p>{cam.attribution}</p>
              <p>
                {isLocal
                  ? "Bildet lastes direkte fra kilden uten server-side proxy og vises ubeskåret med kreditering."
                  : "Merk: Oppdateringstidspunkt viser siste katalogmetadata, ikke garantert opptakstidspunkt."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onShowInMap ? (
                <button
                  type="button"
                  onClick={() => onShowInMap(camera)}
                  className="ui-focus-ring inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-button border border-outline bg-surface px-3 py-1.5 text-[13px] font-semibold text-ink transition-colors hover:bg-fill-strong lg:min-h-9 lg:text-xs"
                >
                  <Icon name="location" size={16} />
                  Vis i kartet
                </button>
              ) : null}
              <a
                href={cam.pageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ui-focus-ring inline-flex min-h-11 items-center rounded-button border border-outline bg-fill px-3 py-1.5 text-[13px] font-semibold text-ink transition-colors hover:bg-fill-strong lg:min-h-9 lg:text-xs"
              >
                {isLocal ? "Åpne hos kilde ↗" : "Vegvesen trafikk ↗"}
              </a>
              <button
                type="button"
                onClick={handleManualRefresh}
                disabled={refreshing}
                className="ui-focus-ring min-h-11 cursor-pointer rounded-button bg-ink px-3 py-1.5 text-[13px] font-semibold text-surface transition-opacity hover:opacity-90 disabled:opacity-60 lg:min-h-9 lg:text-xs"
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
