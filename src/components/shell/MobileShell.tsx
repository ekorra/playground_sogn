"use client";

import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AVALANCHE_DISCLAIMER } from "@/config/avalanche";
import type { BasemapId, OverlayLayerId } from "@/config/map-layers";
import { getThemeConfig, type MapThemeId } from "@/config/themes";
import type { KartvalgLayersProps } from "@/components/map/LayerControlsSections";
import { CompassButton } from "@/components/map/CompassButton";
import { Terrain3DTouchSection } from "@/components/map/Terrain3DTouchSection";
import { TOUCH_HELP_TEXT } from "@/components/map/Terrain3DControls";
import { MapDetailPanel } from "@/components/map/MapDetailPanel";
import { MapLegend } from "@/components/map/MapLegend";
import { BottomNav } from "@/components/shell/BottomNav";
import { BottomSheet } from "@/components/shell/BottomSheet";
import type { PanelGroups } from "@/components/shell/DesktopMapOverlays";
import { MobileAuthDialog } from "@/components/shell/MobileDialogs";
import { MobileKartvalgPanel } from "@/components/shell/MobileKartvalgPanel";
import {
  MyLocationButton,
  MyLocationStatusBanner,
  RoutesButton,
  type MyLocationControlProps,
  type RoutesControlProps,
} from "@/components/shell/MapControls";
import { Icon } from "@/components/ui/Icon";
import type { BuildInfo } from "@/hooks/useBuildInfo";
import { useIsCoarsePointer } from "@/hooks/useMediaQuery";
import { useTouch3DHint } from "@/hooks/useTouch3DHint";
import type { VisualViewportState } from "@/hooks/useVisualViewport";
import { useAuth } from "@/hooks/useAuth";
import { isTerrainExaggerated } from "@/lib/map/terrain-3d";
import { getIconButtonClassName, joinClasses } from "@/lib/ui/primitives";
import {
  BOTTOM_NAV_HEIGHT_PX,
  LANDSCAPE_RAIL_WIDTH_PX,
  LANDSCAPE_SHEET_WIDTH_PX,
  type SheetHeights,
  type SheetSnap,
} from "@/lib/ui/sheet";
import type { SnowLayerTheme } from "@/types/snow";

export interface MobileShellProps {
  readonly activeTheme: MapThemeId;
  readonly onSelectTheme: (theme: MapThemeId) => void;
  readonly snap: SheetSnap;
  readonly onSnapChange: (snap: SheetSnap) => void;
  /** `false` mens arket har verktøy som må være framme, f.eks. rutetegning. */
  readonly sheetDismissible?: boolean;
  readonly heights: SheetHeights;
  readonly viewport: VisualViewportState;
  readonly landscapeCollapsed: boolean;
  readonly onToggleLandscapeCollapsed: () => void;
  readonly fullscreen?: boolean;
  readonly onToggleFullscreen?: () => void;
  readonly onExitFullscreen?: () => void;
  readonly authSlot?: ReactNode;
  /** Fremtidig plass for søkefelt (`task-030`). */
  readonly searchSlot?: ReactNode;
  /** Plass for felles dagstripe (`task-028`). */
  readonly sheetHeaderExtra?: ReactNode;
  /** Historisk dag-banner («Viser …» + «Gå til i dag») over innholdet i arket. */
  readonly historicBannerSlot?: ReactNode;
  readonly themePanels: Readonly<Record<MapThemeId, ReactNode>>;
  readonly kartvalgOpen: boolean;
  readonly onToggleKartvalg: () => void;
  readonly onCloseKartvalg: () => void;
  readonly basemap: BasemapId;
  readonly onChangeBasemap: (basemap: BasemapId) => void;
  readonly layersProps: KartvalgLayersProps;
  readonly activeLayers: readonly OverlayLayerId[];
  readonly snowEnabled: boolean;
  readonly snowTheme: SnowLayerTheme;
  readonly terrain3d: boolean;
  readonly terrainControlsProps: PanelGroups["terrainControlsProps"];
  readonly terrainPanelSlot?: ReactNode;
  readonly myLocation?: MyLocationControlProps | null;
  readonly routes?: RoutesControlProps | null;
  readonly onResetView: () => void;
  readonly tileWarning: string | null;
  readonly onDismissTileWarning: () => void;
  readonly hasDetailSelection: boolean;
  readonly detailPanelProps: PanelGroups["detailPanelProps"];
  readonly aboutOpen?: boolean;
  readonly onOpenAbout?: () => void;
  readonly buildInfo: BuildInfo | null;
}

/** Knapperaden (48 px) med luft på begge sider. */
const MAP_BUTTONS_COLUMN_PX = 68;
/** To knapper i høyden. */
const MIN_MAP_BUTTONS_HEIGHT_PX = 104;

/**
 * Mobilskall for `< 1024 px` (Spec 12 / Spec 18 / Spec 19):
 * kart fyller skjermen, fire temaer + Om i bunnmeny (eller sidemeny på tvers),
 * og innhold/Kartvalg/detaljer i et ark som kan skjules helt, samt fullskjerm kart.
 */
export function MobileShell({
  activeTheme,
  onSelectTheme,
  snap,
  onSnapChange,
  sheetDismissible = true,
  heights,
  viewport,
  landscapeCollapsed,
  onToggleLandscapeCollapsed,
  fullscreen = false,
  onToggleFullscreen,
  onExitFullscreen,
  authSlot,
  searchSlot,
  sheetHeaderExtra,
  historicBannerSlot,
  themePanels,
  kartvalgOpen,
  onToggleKartvalg,
  onCloseKartvalg,
  basemap,
  onChangeBasemap,
  layersProps,
  activeLayers,
  snowEnabled,
  snowTheme,
  terrain3d,
  terrainControlsProps,
  terrainPanelSlot,
  myLocation = null,
  routes = null,
  onResetView,
  tileWarning,
  onDismissTileWarning,
  hasDetailSelection,
  detailPanelProps,
  aboutOpen = false,
  onOpenAbout,
  buildInfo,
}: MobileShellProps) {
  const { visible: authVisible } = useAuth();
  const showAuth = Boolean(authSlot) && authVisible;
  const [authOpen, setAuthOpen] = useState(false);
  const authButtonRef = useRef<HTMLButtonElement | null>(null);
  const kartvalgButtonRef = useRef<HTMLButtonElement | null>(null);
  const fullscreenButtonRef = useRef<HTMLButtonElement | null>(null);
  const overlayRootRef = useRef<HTMLDivElement | null>(null);
  const [topOverlayBottom, setTopOverlayBottom] = useState(0);

  const { layoutMode, safeBottom, safeLeft, height: viewportHeight } = viewport;
  const isLandscape = layoutMode === "landscape";
  const isPhoneFull = layoutMode === "phone" && snap === "full";
  const themeConfig = getThemeConfig(activeTheme);

  // På berøringsskjerm styres 3D med fingrene, og kortet ville dekket kartet.
  const isCoarsePointer = useIsCoarsePointer();
  const touch3D = terrain3d && isCoarsePointer;
  const touch3DHint = useTouch3DHint(touch3D);
  const showCompass = isCoarsePointer && (terrain3d || terrainControlsProps.bearing !== 0);

  const navHeight = BOTTOM_NAV_HEIGHT_PX + safeBottom;
  const sheetBottomEdge = heights[snap] + navHeight;
  const landscapeLeftEdge = landscapeCollapsed
    ? LANDSCAPE_RAIL_WIDTH_PX + safeLeft
    : Math.min(
        viewport.width,
        LANDSCAPE_RAIL_WIDTH_PX + safeLeft + LANDSCAPE_SHEET_WIDTH_PX,
      );

  // Escape lukker åpne mobile lag (Konto -> Kartvalg -> Fullskjerm) før arket senkes.
  useEffect(() => {
    if (!authOpen && !kartvalgOpen && !fullscreen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const activeDialog = document.querySelector('[role="dialog"][aria-modal="true"]');
      if (authOpen) {
        if (activeDialog && activeDialog.getAttribute("aria-label") !== "Innlogging") {
          return;
        }
        event.preventDefault();
        setAuthOpen(false);
        authButtonRef.current?.focus();
        return;
      }
      if (kartvalgOpen) {
        if (activeDialog) return;
        event.preventDefault();
        onCloseKartvalg();
        kartvalgButtonRef.current?.focus();
        return;
      }
      if (fullscreen && onExitFullscreen) {
        if (activeDialog) return;
        event.preventDefault();
        onExitFullscreen();
        fullscreenButtonRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [authOpen, kartvalgOpen, fullscreen, onCloseKartvalg, onExitFullscreen]);

  const handleToggleTerrainClick = () => {
    if (kartvalgOpen) {
      onCloseKartvalg();
    }
    if (!terrain3d && snap === "full" && layoutMode === "phone") {
      onSnapChange("low");
    }
    terrainControlsProps.onToggleTerrain3D();
  };

  const sheetAriaLabel = kartvalgOpen
    ? "Kartvalg"
    : hasDetailSelection
      ? "Detaljer"
      : routes?.open
        ? "Ruter"
        : themeConfig.heading;

  const sheetTopContent = !kartvalgOpen && !hasDetailSelection && !routes?.open ? sheetHeaderExtra : undefined;
  // Med «Ruter» eller kompass blir det mange knapper. På lave skjermer brytes de til en kolonne til.
  const wrapControls = Boolean(routes) || showCompass;
  const availableMapHeight = Math.max(160, viewportHeight - sheetBottomEdge - 96);
  // Kartknappene skal verken dekkes av søkefeltet, tegnforklaringen eller varsler øverst.
  const mapButtonsMaxHeight = Math.max(
    MIN_MAP_BUTTONS_HEIGHT_PX,
    viewportHeight - sheetBottomEdge - 12 - Math.max(84, topOverlayBottom + 8),
  );

  // Uten avhengigheter: det øverste i kartet skifter med lag, varsler og tekstlengde.
  useLayoutEffect(() => {
    const root = overlayRootRef.current;
    if (!root) return;
    const measure = () => {
      const bounds = root.getBoundingClientRect();
      const columnLeft = bounds.right - MAP_BUTTONS_COLUMN_PX;
      let bottom = 0;
      for (const element of root.querySelectorAll("[data-top-overlay]")) {
        const clip = element.getBoundingClientRect().bottom;
        for (const child of element.children) {
          const rect = child.getBoundingClientRect();
          if (rect.right <= columnLeft) continue;
          bottom = Math.max(bottom, Math.min(clip, rect.bottom) - bounds.top);
        }
      }
      setTopOverlayBottom(Math.round(bottom));
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const element of root.querySelectorAll("[data-top-overlay]")) {
      observer.observe(element);
    }
    return () => observer.disconnect();
  });

  // Smalere enn skjermen, så hintet ikke dekker kartknappene til høyre på lave telefoner.
  const touchHint = touch3DHint.visible ? (
      <div
        role="status"
        className="pointer-events-auto flex w-[calc(100%-60px)] items-center gap-2 rounded-control border border-outline bg-surface/95 py-1 pl-3 pr-1 text-xs leading-snug text-ink shadow-map-control backdrop-blur-sm"
      >
        <p className="min-w-0 flex-1">
          {TOUCH_HELP_TEXT} Flere 3D-valg ligger i Kartvalg.
        </p>
        <button
          type="button"
          onClick={touch3DHint.dismiss}
          aria-label="Lukk 3D-hjelp"
          className="ui-focus-ring inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-control-sm text-ink hover:bg-fill"
        >
          <Icon name="close" size={18} />
        </button>
      </div>
  ) : null;

  if (fullscreen) {
    return (
      <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden overscroll-none">
        <h1 className="sr-only">Playground Sogn</h1>
        {onExitFullscreen ? (
          <button
            ref={fullscreenButtonRef}
            type="button"
            data-testid="mobile-fullscreen-exit"
            aria-label="Avslutt fullskjerm"
            aria-pressed="true"
            onClick={onExitFullscreen}
            className={joinClasses(
              getIconButtonClassName({
                size: 48,
                variant: "surface",
                pressed: true,
              }),
              "pointer-events-auto absolute right-3 top-[calc(12px+env(safe-area-inset-top))] z-30",
            )}
          >
            <Icon name="minimize" size={22} />
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div
      ref={overlayRootRef}
      className="pointer-events-none absolute inset-0 z-20 overflow-clip overscroll-none"
    >
      {/* Topplinje: tittel (eller fremtidig søk) + innlogging + tegnforklaring */}
      {!isLandscape && !isPhoneFull ? (
        <div className="pointer-events-none absolute inset-x-3 top-[calc(12px+env(safe-area-inset-top))] z-30 flex flex-col gap-2">
          <div className="flex items-start justify-between gap-2">
            <div className="pointer-events-auto min-w-0 flex-1">
              {searchSlot ?? (
                <div className="inline-flex min-h-11 items-center rounded-button border border-line bg-surface/95 px-3 shadow-map-control backdrop-blur-sm">
                  <h1 className="text-[15px] font-extrabold leading-tight tracking-tight text-ink">
                    Playground Sogn
                  </h1>
                </div>
              )}
            </div>

            {showAuth ? (
              <button
                ref={authButtonRef}
                type="button"
                aria-label="Logg inn"
                aria-expanded={authOpen}
                aria-controls="mobile-auth-popover"
                onClick={() => setAuthOpen((prev) => !prev)}
                className={getIconButtonClassName({
                  size: 48,
                  variant: "surface",
                  pressed: authOpen,
                })}
              >
                <Icon name="user" size={22} />
              </button>
            ) : null}
          </div>

          <div
            data-top-overlay
            className="pointer-events-none flex max-h-[28dvh] w-full flex-col items-start gap-2 overflow-y-auto"
          >
            <MapLegend
              activeLayers={activeLayers}
              snowEnabled={snowEnabled}
              snowTheme={snowTheme}
              onToggleOverlayLayer={layersProps.onToggleOverlayLayer}
              onToggleSnow={layersProps.onToggleSnow}
              collapsible
            />
            {touchHint}
            {terrain3d && isTerrainExaggerated(terrainControlsProps.exaggeration) ? (
              <div
                role="status"
                aria-live="polite"
                className="pointer-events-auto inline-flex items-center gap-1.5 rounded-control border border-outline bg-surface/95 px-2.5 py-1 text-xs font-semibold text-ink shadow-map-control backdrop-blur-sm"
              >
                <Icon name="alert" size={14} />
                <span>Høydene er forsterket</span>
              </div>
            ) : null}
            {myLocation?.statusNotice ? (
              <MyLocationStatusBanner
                status={myLocation.status}
                statusNotice={myLocation.statusNotice}
                onDismissNotice={myLocation.onDismissNotice}
              />
            ) : null}
          </div>
        </div>
      ) : null}

      {isLandscape ? (
        <div
          style={{ left: `${landscapeLeftEdge + 12}px` }}
          className="pointer-events-none absolute right-[72px] top-3 z-20 flex flex-col items-start gap-2"
        >
          <div className="pointer-events-auto inline-flex min-h-11 items-center rounded-button border border-line bg-surface/95 px-3 shadow-map-control backdrop-blur-sm">
            <h1 className="text-sm font-extrabold leading-tight tracking-tight text-ink">
              Playground Sogn
            </h1>
          </div>
          <div className="flex max-h-[45dvh] w-full flex-col items-start gap-2 overflow-y-auto">
            <MapLegend
              activeLayers={activeLayers}
              snowEnabled={snowEnabled}
              snowTheme={snowTheme}
              onToggleOverlayLayer={layersProps.onToggleOverlayLayer}
              onToggleSnow={layersProps.onToggleSnow}
              collapsible
            />
            {touchHint}
            {terrain3d && isTerrainExaggerated(terrainControlsProps.exaggeration) ? (
              <div
                role="status"
                aria-live="polite"
                className="pointer-events-auto inline-flex items-center gap-1.5 rounded-control border border-outline bg-surface/95 px-2.5 py-1 text-xs font-semibold text-ink shadow-map-control backdrop-blur-sm"
              >
                <Icon name="alert" size={14} />
                <span>Høydene er forsterket</span>
              </div>
            ) : null}
            {myLocation?.statusNotice ? (
              <MyLocationStatusBanner
                status={myLocation.status}
                statusNotice={myLocation.statusNotice}
                onDismissNotice={myLocation.onDismissNotice}
              />
            ) : null}
          </div>
        </div>
      ) : null}

      {isPhoneFull ? (
        <h1 className="sr-only">Playground Sogn</h1>
      ) : null}

      {/* Flisfeil-varsel */}
      {tileWarning && !isPhoneFull ? (
        <div
          data-top-overlay={isLandscape ? undefined : true}
          role="status"
          aria-live="polite"
          style={isLandscape ? { left: `${landscapeLeftEdge + 12}px` } : undefined}
          className={joinClasses(
            "pointer-events-auto absolute z-30 flex items-center gap-2 rounded-control border border-outline bg-surface px-3 py-2 text-xs text-ink shadow-map-card",
            isLandscape
              ? "right-[72px] top-16"
              : "inset-x-3 top-[calc(68px+env(safe-area-inset-top))]",
          )}
        >
          <span className="min-w-0 flex-1">{tileWarning}</span>
          <button
            type="button"
            onClick={onDismissTileWarning}
            aria-label="Lukk advarsel"
            className="ui-focus-ring inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-control-sm border border-outline bg-fill px-2.5 text-xs font-semibold text-ink hover:bg-fill-strong"
          >
            Lukk
          </button>
        </div>
      ) : null}

      <MobileAuthDialog
        open={showAuth && authOpen}
        onClose={() => {
          setAuthOpen(false);
          authButtonRef.current?.focus();
        }}
        authSlot={authSlot}
      />

      {/* Kartknapper (skjules når arket er i hel høyde på telefon) */}
      {!isPhoneFull ? (
        <div
          style={
            isLandscape
              ? { maxHeight: wrapControls ? `${viewportHeight - 24}px` : undefined }
              : {
                  bottom: `${sheetBottomEdge + 12}px`,
                  maxHeight: wrapControls ? `${mapButtonsMaxHeight}px` : undefined,
                }
          }
          className={joinClasses(
            "pointer-events-none absolute right-3 z-20 flex flex-col gap-2 transition-[bottom] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            isLandscape ? "top-3" : "",
            wrapControls ? "flex-wrap-reverse items-start" : "items-end",
          )}
        >
          {isLandscape && showAuth ? (
            <button
              ref={authButtonRef}
              type="button"
              aria-label="Logg inn"
              aria-expanded={authOpen}
              aria-controls="mobile-auth-popover"
              onClick={() => setAuthOpen((prev) => !prev)}
              className={joinClasses(
                getIconButtonClassName({
                  size: 48,
                  variant: "surface",
                  pressed: authOpen,
                }),
                "pointer-events-auto",
              )}
            >
              <Icon name="user" size={22} />
            </button>
          ) : null}

          <button
            ref={kartvalgButtonRef}
            type="button"
            aria-label="Kartvalg"
            aria-expanded={kartvalgOpen}
            aria-controls="mobile-kartvalg-panel"
            onClick={onToggleKartvalg}
            className={joinClasses(
              getIconButtonClassName({
                size: 48,
                variant: "surface",
                pressed: kartvalgOpen,
              }),
              "pointer-events-auto",
            )}
          >
            <Icon name="layers" size={22} />
          </button>

          <div className="pointer-events-auto relative">
            <button
              type="button"
              data-testid="terrain-3d-toggle"
              aria-pressed={terrain3d}
              aria-label={terrain3d ? "Bytt til 2D-kart" : "Aktiver 3D-terreng"}
              onClick={handleToggleTerrainClick}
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

            {terrain3d && !isCoarsePointer && !kartvalgOpen && terrainPanelSlot ? (
              <div
                style={{
                  maxHeight: `${isLandscape ? Math.max(180, viewportHeight - 104) : availableMapHeight}px`,
                }}
                className={joinClasses(
                  "absolute right-[60px] z-30 overflow-y-auto",
                  isLandscape ? "top-0" : "bottom-0",
                )}
              >
                {terrainPanelSlot}
              </div>
            ) : null}
          </div>

          {showCompass ? (
            <CompassButton
              bearing={terrainControlsProps.bearing}
              onResetNorth={terrainControlsProps.onResetNorth}
            />
          ) : null}

          {routes ? <RoutesButton open={routes.open} onToggle={routes.onToggle} /> : null}

          {myLocation?.supported ? (
            <MyLocationButton
              status={myLocation.status}
              followIntent={myLocation.followIntent}
              buttonMeta={myLocation.buttonMeta}
              onToggle={myLocation.onToggle}
            />
          ) : null}

          {onToggleFullscreen ? (
            <button
              ref={fullscreenButtonRef}
              type="button"
              data-testid="mobile-fullscreen-toggle"
              aria-label="Fullskjerm kart"
              aria-pressed={fullscreen}
              onClick={onToggleFullscreen}
              className={joinClasses(
                getIconButtonClassName({
                  size: 48,
                  variant: "surface",
                  pressed: fullscreen,
                }),
                "pointer-events-auto",
              )}
            >
              <Icon name="maximize" size={20} />
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Ark (skjult / lav / halv / hel på mobil/nettbrett, sidepanel på tvers) */}
      <BottomSheet
        snap={snap}
        onSnapChange={onSnapChange}
        dismissible={sheetDismissible}
        heights={heights}
        layoutMode={layoutMode}
        landscapeCollapsed={landscapeCollapsed}
        onToggleLandscapeCollapsed={onToggleLandscapeCollapsed}
        ariaLabel={sheetAriaLabel}
        escapeDisabled={aboutOpen || authOpen || kartvalgOpen}
        sheetTopContent={sheetTopContent}
      >
        {kartvalgOpen ? (
          <MobileKartvalgPanel
            basemap={basemap}
            onChangeBasemap={onChangeBasemap}
            layersProps={layersProps}
            hillshadeEnabled={terrainControlsProps.hillshadeEnabled}
            onToggleHillshade={terrainControlsProps.onToggleHillshade}
            terrainSlot={
              touch3D ? <Terrain3DTouchSection {...terrainControlsProps} /> : undefined
            }
            onResetView={onResetView}
            onClose={() => {
              onCloseKartvalg();
              kartvalgButtonRef.current?.focus();
            }}
            buildInfo={buildInfo}
          />
        ) : hasDetailSelection ? (
          <div className="space-y-3 pb-4">
            {historicBannerSlot}
            <MapDetailPanel positioning="embedded" {...detailPanelProps} />
          </div>
        ) : routes?.open ? (
          <div className="pb-4 pt-1">{routes.panel}</div>
        ) : (
          <div className="space-y-2.5 pb-4 pt-2">
            {historicBannerSlot}

            <h2 className="text-[20px] font-extrabold leading-tight text-ink">
              {themeConfig.heading}
            </h2>

            {themePanels[activeTheme]}

            {activeTheme !== "avalanche" ? (
              <p className="border-t border-line pt-3 text-[13px] leading-snug text-muted">
                {AVALANCHE_DISCLAIMER}
              </p>
            ) : null}
          </div>
        )}
      </BottomSheet>

      {/* Bunnmeny / sidemeny */}
      <BottomNav
        activeTheme={activeTheme}
        onSelectTheme={onSelectTheme}
        collapsed={isLandscape ? landscapeCollapsed : snap === "collapsed"}
        aboutOpen={aboutOpen}
        onOpenAbout={onOpenAbout}
        variant={isLandscape ? "rail" : "bottom"}
      />
    </div>
  );
}
