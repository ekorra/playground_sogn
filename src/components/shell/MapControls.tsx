"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useRef } from "react";
import type { BasemapId } from "@/config/map-layers";
import {
  AllLayersSection,
  BasemapSection,
  type KartvalgLayersProps,
} from "@/components/map/LayerControlsSections";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import type { BuildInfo } from "@/hooks/useBuildInfo";
import type {
  LocationButtonMeta,
  LocationStatus,
  LocationStatusNotice,
} from "@/lib/geolocation/tracker";
import { getIconButtonClassName, joinClasses } from "@/lib/ui/primitives";

export interface MyLocationControlProps {
  readonly supported: boolean;
  readonly status: LocationStatus;
  readonly followIntent: boolean;
  readonly buttonMeta: LocationButtonMeta;
  readonly statusNotice: LocationStatusNotice | null;
  readonly onToggle: () => void;
  readonly onDismissNotice: () => void;
}

/**
 * 48 px posisjonsknapp (Spec 15, del B):
 * - Av/feil: kontur
 * - Følger/finner: fylt `ink`
 * - Synlig, følger ikke: kontur med liten `ink`-prikk
 * - Foreldet (> 30 s): tonet ned med indikatorprikk
 */
export function MyLocationButton({
  status,
  followIntent,
  buttonMeta,
  onToggle,
}: Omit<MyLocationControlProps, "supported" | "statusNotice" | "onDismissNotice">) {
  const isFilled = status === "following" || status === "requesting";
  const isStaleFollowing = status === "stale" && followIntent;
  const isStaleVisible = status === "stale" && !followIntent;
  const showVisibleDot = status === "visible";

  return (
    <button
      type="button"
      data-testid="my-location-toggle"
      data-location-state={status}
      aria-label={buttonMeta.label}
      aria-pressed={buttonMeta.pressed}
      title={buttonMeta.title}
      onClick={onToggle}
      className={joinClasses(
        getIconButtonClassName({
          size: 48,
          variant: "surface",
          pressed: isFilled,
        }),
        "pointer-events-auto relative",
        isStaleFollowing
          ? "border-ink bg-ink/80 text-surface hover:bg-ink/90 active:bg-ink"
          : null,
        isStaleVisible
          ? "border-outline bg-fill text-ink hover:bg-fill-strong active:bg-fill-strong"
          : null,
      )}
    >
      <Icon name="location" size={20} />
      {status === "requesting" ? (
        <span
          aria-hidden="true"
          className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-surface motion-safe:animate-pulse"
        />
      ) : null}
      {showVisibleDot ? (
        <span
          aria-hidden="true"
          className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-ink ring-2 ring-surface"
        />
      ) : null}
      {status === "stale" ? (
        <span
          aria-hidden="true"
          className={joinClasses(
            "absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full ring-2",
            isStaleFollowing ? "bg-surface/80 ring-ink" : "bg-muted ring-fill",
          )}
        />
      ) : null}
    </button>
  );
}

/**
 * Kompakt status-/feilvarsel for «Min posisjon» (Spec 15, del B).
 * Bruker `fill`/`surface` med `outline`-kant uten farefarger.
 */
export function MyLocationStatusBanner({
  status,
  statusNotice,
  onDismissNotice,
}: {
  readonly status: LocationStatus;
  readonly statusNotice: LocationStatusNotice;
  readonly onDismissNotice: () => void;
}) {
  const isAlert = statusNotice.tone === "alert";
  const iconName = isAlert ? "alert" : status === "stale" ? "clock" : "info";

  return (
    <div
      role={isAlert ? "alert" : "status"}
      aria-live={isAlert ? "assertive" : "polite"}
      data-testid="my-location-status"
      className="pointer-events-auto inline-flex max-w-full items-start gap-2 rounded-control border border-outline bg-surface/95 px-3 py-2 text-xs leading-snug text-ink shadow-map-control backdrop-blur-sm"
    >
      <Icon name={iconName} size={14} className="mt-0.5 text-ink" />
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="font-semibold text-ink">{statusNotice.message}</p>
        {statusNotice.secondaryMessages.map((line) => (
          <p key={line} className="text-muted">
            {line}
          </p>
        ))}
      </div>
      {statusNotice.dismissible ? (
        <button
          type="button"
          onClick={onDismissNotice}
          aria-label="Lukk posisjonsvarsel"
          className="ui-focus-ring inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-control-sm border border-outline bg-fill px-2.5 text-xs font-semibold text-ink hover:bg-fill-strong lg:min-h-8 lg:min-w-8"
        >
          Lukk
        </button>
      ) : null}
    </div>
  );
}

export interface RoutesControlProps {
  readonly open: boolean;
  readonly onToggle: () => void;
  readonly panel: ReactNode;
}

/** Kartknapp for «Ruter» (Spec 23). Vises bare når funksjonen er slått på. */
export function RoutesButton({
  open,
  onToggle,
}: Pick<RoutesControlProps, "open" | "onToggle">) {
  return (
    <button
      type="button"
      data-testid="routes-toggle"
      aria-label="Ruter"
      aria-expanded={open}
      title="Ruter"
      onClick={onToggle}
      className={joinClasses(
        getIconButtonClassName({ size: 48, variant: "surface", pressed: open }),
        "pointer-events-auto",
      )}
    >
      <Icon name="route" size={22} />
    </button>
  );
}

interface MapControlsProps {
  readonly kartvalgOpen: boolean;
  readonly onToggleKartvalg: () => void;
  readonly onCloseKartvalg: () => void;
  readonly basemap: BasemapId;
  readonly onChangeBasemap: (basemap: BasemapId) => void;
  readonly layersProps: KartvalgLayersProps;
  readonly hillshadeEnabled: boolean;
  readonly onToggleHillshade: () => void;
  readonly onResetView: () => void;
  readonly terrain3d: boolean;
  readonly onToggleTerrain3D: () => void;
  readonly terrainPanelSlot?: ReactNode;
  readonly myLocation?: MyLocationControlProps | null;
  readonly routes?: RoutesControlProps | null;
  readonly bearing: number;
  readonly onZoomIn: () => void;
  readonly onZoomOut: () => void;
  readonly onResetNorth: () => void;
  readonly buildInfo: BuildInfo | null;
}

/**
 * Kartknapper oppe til høyre på web (Spec 12 / Spec 15): 48 px knapper for
 * Kartvalg, 3D, Min posisjon, zoom og kompass. Kort som åpnes, legger seg til
 * venstre for knapperaden.
 */
export function MapControls({
  kartvalgOpen,
  onToggleKartvalg,
  onCloseKartvalg,
  basemap,
  onChangeBasemap,
  layersProps,
  hillshadeEnabled,
  onToggleHillshade,
  onResetView,
  terrain3d,
  onToggleTerrain3D,
  terrainPanelSlot,
  myLocation = null,
  routes = null,
  bearing,
  onZoomIn,
  onZoomOut,
  onResetNorth,
  buildInfo,
}: MapControlsProps) {
  const kartvalgWrapperRef = useRef<HTMLDivElement | null>(null);
  const kartvalgButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!kartvalgOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      onCloseKartvalg();
      kartvalgButtonRef.current?.focus();
    };

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (
        target instanceof Node &&
        kartvalgWrapperRef.current &&
        !kartvalgWrapperRef.current.contains(target)
      ) {
        onCloseKartvalg();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [kartvalgOpen, onCloseKartvalg]);

  const handleTerrainToggleClick = () => {
    if (kartvalgOpen) {
      onCloseKartvalg();
    }
    onToggleTerrain3D();
  };

  return (
    <div className="pointer-events-none absolute right-4 top-4 z-20 flex flex-col items-end gap-2">
      {/* Kartvalg */}
      <div ref={kartvalgWrapperRef} className="pointer-events-auto relative">
        <button
          ref={kartvalgButtonRef}
          type="button"
          aria-label="Kartvalg"
          aria-expanded={kartvalgOpen}
          aria-controls="map-controls-kartvalg-panel"
          title="Kartvalg"
          onClick={onToggleKartvalg}
          className={getIconButtonClassName({
            size: 48,
            variant: "surface",
            pressed: kartvalgOpen,
          })}
        >
          <Icon name="layers" size={22} />
        </button>

        {kartvalgOpen ? (
          <section
            id="map-controls-kartvalg-panel"
            role="region"
            aria-label="Kartlag og bakgrunnskart"
            className="absolute right-[60px] top-0 z-30 w-[min(18.5rem,calc(100vw-460px-5.5rem))]"
          >
            <Card
              variant="floating"
              padding="md"
              className="max-h-[calc(100dvh-2rem)] space-y-3 overflow-y-auto border border-line"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-ink">Kartvalg</h2>
                <button
                  type="button"
                  aria-label="Lukk kartvalg"
                  onClick={() => {
                    onCloseKartvalg();
                    kartvalgButtonRef.current?.focus();
                  }}
                  className="ui-focus-ring inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center rounded-control-sm text-muted hover:bg-fill hover:text-ink"
                >
                  <Icon name="close" size={18} />
                </button>
              </div>

              <BasemapSection basemap={basemap} onChangeBasemap={onChangeBasemap} />

              <AllLayersSection
                idPrefix="kartvalg"
                {...layersProps}
                hillshadeEnabled={hillshadeEnabled}
                onToggleHillshade={onToggleHillshade}
              />

              <div className="border-t border-line pt-3">
                <button
                  type="button"
                  onClick={onResetView}
                  className="ui-focus-ring inline-flex min-h-10 w-full cursor-pointer items-center justify-center rounded-button border border-outline bg-fill px-3 text-sm font-semibold text-ink transition-colors hover:bg-fill-strong"
                >
                  Tilbake til Sogndal
                </button>
              </div>

              <div className="border-t border-line pt-2.5 text-xs text-muted">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    href="/roadmap"
                    data-testid="roadmap-link"
                    className="ui-focus-ring rounded-control-sm font-semibold text-ink underline-offset-2 hover:underline"
                  >
                    Veikart
                  </Link>
                  {buildInfo ? (
                    <span
                      data-testid="app-version"
                      title={[
                        `v${buildInfo.version}`,
                        buildInfo.commitSha ? `commit ${buildInfo.commitSha}` : null,
                        buildInfo.revision ? `rev ${buildInfo.revision}` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    >
                      v{buildInfo.version}
                      {buildInfo.shortSha ? ` · ${buildInfo.shortSha}` : ""}
                    </span>
                  ) : null}
                </div>
              </div>
            </Card>
          </section>
        ) : null}
      </div>

      {/* 3D */}
      <div className="pointer-events-auto relative">
        <button
          type="button"
          data-testid="terrain-3d-toggle"
          aria-pressed={terrain3d}
          aria-label={terrain3d ? "Bytt til 2D-kart" : "Aktiver 3D-terreng"}
          title={terrain3d ? "Tilbake til 2D-kart (hurtigtast 3)" : "Bytt til 3D-terreng (hurtigtast 3)"}
          onClick={handleTerrainToggleClick}
          className={joinClasses(
            getIconButtonClassName({
              size: 48,
              variant: "surface",
              pressed: terrain3d,
            }),
            "text-sm font-extrabold tracking-tight",
          )}
        >
          3D
        </button>

        {terrain3d && !kartvalgOpen && !routes?.open && terrainPanelSlot ? (
          <div className="absolute right-[60px] top-0 z-20">{terrainPanelSlot}</div>
        ) : null}
      </div>

      {/* Ruter */}
      {routes ? (
        <>
          <RoutesButton open={routes.open} onToggle={routes.onToggle} />
          {routes.open && !kartvalgOpen ? (
            <section
              aria-label="Ruter"
              className="pointer-events-auto absolute right-[60px] top-0 z-20 w-[min(20rem,calc(100vw-460px-5.5rem))]"
            >
              <Card
                variant="floating"
                padding="md"
                className="max-h-[calc(100dvh-2rem)] overflow-y-auto border border-line"
              >
                {routes.panel}
              </Card>
            </section>
          ) : null}
        </>
      ) : null}

      {/* Min posisjon */}
      {myLocation?.supported ? (
        <MyLocationButton
          status={myLocation.status}
          followIntent={myLocation.followIntent}
          buttonMeta={myLocation.buttonMeta}
          onToggle={myLocation.onToggle}
        />
      ) : null}

      {/* Zoom +/- */}
      <div
        role="group"
        aria-label="Zoomkontroller"
        className="pointer-events-auto flex flex-col divide-y divide-line overflow-hidden rounded-button border border-line bg-surface shadow-map-control"
      >
        <button
          type="button"
          aria-label="Zoom inn"
          title="Zoom inn"
          onClick={onZoomIn}
          className="ui-focus-ring inline-flex h-12 w-12 cursor-pointer items-center justify-center bg-surface text-ink transition-colors hover:bg-fill active:bg-fill-strong"
        >
          <Icon name="plus" size={20} />
        </button>
        <button
          type="button"
          aria-label="Zoom ut"
          title="Zoom ut"
          onClick={onZoomOut}
          className="ui-focus-ring inline-flex h-12 w-12 cursor-pointer items-center justify-center bg-surface text-ink transition-colors hover:bg-fill active:bg-fill-strong"
        >
          <Icon name="minus" size={20} />
        </button>
      </div>

      {/* Kompass / nord opp */}
      <button
        type="button"
        aria-label="Tilbakestill nord opp"
        title="Pek nord opp (N)"
        onClick={onResetNorth}
        className={joinClasses(
          getIconButtonClassName({ size: 48, variant: "surface" }),
          "pointer-events-auto",
        )}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          width={22}
          height={22}
          style={{ transform: `rotate(${-bearing}deg)` }}
          className="transition-transform motion-reduce:transition-none"
        >
          <path d="M12 4l4 8H8l4-8z" fill="#12242b" />
          <path d="M12 20l4-8H8l4 8z" fill="#dce5e8" stroke="#4e626a" strokeWidth={1} />
        </svg>
      </button>
    </div>
  );
}
