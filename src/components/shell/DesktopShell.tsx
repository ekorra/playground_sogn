"use client";

import { type ReactNode, useId } from "react";
import { AVALANCHE_DISCLAIMER } from "@/config/avalanche";
import { getThemeConfig, type MapThemeId } from "@/config/themes";
import { ThemeNav } from "@/components/shell/ThemeNav";

export interface DesktopShellProps {
  /** Når `false` rendres kun kartcontainer + `mobileOverlays` uten å montere kartet på nytt. */
  readonly isDesktop: boolean;
  readonly activeTheme: MapThemeId;
  readonly onSelectTheme: (theme: MapThemeId) => void;
  readonly authSlot?: ReactNode;
  /** Valgfri plass for søkefelt (`task-030`) og felles dagstripe (`task-028`). */
  readonly panelHeaderExtra?: ReactNode;
  /** Historisk dag-banner («Viser …» + «Gå til i dag») over temainnholdet. */
  readonly historicBannerSlot?: ReactNode;
  /** Temaspesifikke paneler. */
  readonly themePanels: Readonly<Record<MapThemeId, ReactNode>>;
  readonly mapControls?: ReactNode;
  readonly mapOverlays?: ReactNode;
  readonly mobileOverlays?: ReactNode;
  readonly mainStyle?: React.CSSProperties;
  readonly hideScaleControl?: boolean;
  readonly modalSlot?: ReactNode;
  /** Kartinstansen (`MapCanvas`) — beholdes i nøyaktig samme DOM-posisjon. */
  readonly children: ReactNode;
}

/**
 * Webskall for skjermer fra 1024 px (Spec 12):
 * 80 px temameny | 380 px sidepanel | kart (`<main>`).
 * Under 1024 px bevares samme `<main>`-node for å unngå remontering av MapLibre.
 */
export function DesktopShell({
  isDesktop,
  activeTheme,
  onSelectTheme,
  authSlot,
  panelHeaderExtra,
  historicBannerSlot,
  themePanels,
  mapControls,
  mapOverlays,
  mobileOverlays,
  mainStyle,
  hideScaleControl = false,
  modalSlot,
  children,
}: DesktopShellProps) {
  const panelHeadingId = useId();
  const themeConfig = getThemeConfig(activeTheme);

  return (
    <div
      className={
        isDesktop
          ? "flex h-[100dvh] w-full overflow-hidden bg-ground text-ink"
          : "relative h-[100dvh] w-full overflow-hidden overscroll-none bg-ground text-ink"
      }
    >
      {isDesktop ? (
        <ThemeNav
          activeTheme={activeTheme}
          onSelectTheme={onSelectTheme}
          authSlot={authSlot}
        />
      ) : null}

      {isDesktop ? (
        <aside className="z-20 flex h-full w-[380px] shrink-0 flex-col border-r border-line bg-surface text-ink">
          <header className="shrink-0 border-b border-line px-5 py-4">
            <h1 className="text-[22px] font-extrabold leading-tight tracking-tight text-ink">
              Playground Sogn
            </h1>
            {panelHeaderExtra}
          </header>

          <section
            aria-labelledby={panelHeadingId}
            className="min-h-0 flex-1 overflow-y-auto px-5 py-4"
          >
            <div className="space-y-4">
              {historicBannerSlot}

              <h2
                id={panelHeadingId}
                className="text-[20px] font-extrabold leading-tight text-ink"
              >
                {themeConfig.heading}
              </h2>

              {themePanels[activeTheme]}

              {activeTheme !== "avalanche" ? (
                <p className="border-t border-line pt-3 text-[13px] leading-snug text-muted">
                  {AVALANCHE_DISCLAIMER}
                </p>
              ) : null}
            </div>
          </section>
        </aside>
      ) : null}

      <main
        style={isDesktop ? undefined : mainStyle}
        data-hide-scale={!isDesktop && hideScaleControl ? "true" : undefined}
        className={
          isDesktop
            ? "relative h-full min-w-0 flex-1 overflow-hidden"
            : "relative h-full w-full overflow-hidden overscroll-none"
        }
      >
        {isDesktop ? mapControls : null}
        {children}
        {isDesktop ? mapOverlays : mobileOverlays}
      </main>

      {modalSlot}
    </div>
  );
}
