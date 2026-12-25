"use client";

import { type ReactNode, useEffect, useRef } from "react";
import type { BasemapId } from "@/config/map-layers";
import {
  AllLayersSection,
  BasemapSection,
  type KartvalgLayersProps,
} from "@/components/map/LayerControlsSections";
import { MapAttributionLinks } from "@/components/map/MapAttribution";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import type { BuildInfo } from "@/hooks/useBuildInfo";
import { getIconButtonClassName, joinClasses } from "@/lib/ui/primitives";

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
  readonly bearing: number;
  readonly onZoomIn: () => void;
  readonly onZoomOut: () => void;
  readonly onResetNorth: () => void;
  readonly buildInfo: BuildInfo | null;
}

/**
 * Kartknapper oppe til høyre på web (Spec 12): 48 px knapper for Kartvalg, 3D,
 * zoom og kompass. Kort som åpnes, legger seg til venstre for knapperaden.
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

              <div className="space-y-2 border-t border-line pt-2.5 text-xs text-muted">
                <details className="group">
                  <summary className="ui-focus-ring cursor-pointer rounded-control-sm font-semibold text-ink hover:text-muted">
                    Kilder
                  </summary>
                  <p className="mt-1.5 leading-relaxed">
                    <MapAttributionLinks
                      showTerrainAttribution={terrain3d || hillshadeEnabled}
                    />
                  </p>
                </details>

                {buildInfo ? (
                  <div>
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
                  </div>
                ) : null}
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

        {terrain3d && !kartvalgOpen && terrainPanelSlot ? (
          <div className="absolute right-[60px] top-0 z-20">{terrainPanelSlot}</div>
        ) : null}
      </div>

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
