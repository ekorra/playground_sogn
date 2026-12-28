"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { THEME_CONFIGS, THEME_ORDER, type MapThemeId } from "@/config/themes";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { useAuth } from "@/hooks/useAuth";
import { joinClasses } from "@/lib/ui/primitives";

interface ThemeNavProps {
  readonly activeTheme: MapThemeId;
  readonly isPanelOpen?: boolean;
  readonly onSelectTheme: (theme: MapThemeId) => void;
  readonly aboutOpen?: boolean;
  readonly onOpenAbout?: () => void;
  readonly authSlot?: ReactNode;
}

/**
 * Venstre temameny for web (Spec 12 / Spec 18 / Spec 19): 80 px bred `ink`-flate
 * med de fire hovedtemaene, Om-knapp og valgfri innloggingsknapp nederst.
 */
export function ThemeNav({
  activeTheme,
  isPanelOpen = true,
  onSelectTheme,
  aboutOpen = false,
  onOpenAbout,
  authSlot,
}: ThemeNavProps) {
  const { visible: authVisible } = useAuth();
  const showAuth = Boolean(authSlot) && authVisible;
  const [authOpen, setAuthOpen] = useState(false);
  const authContainerRef = useRef<HTMLDivElement | null>(null);
  const authButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!authOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      setAuthOpen(false);
      authButtonRef.current?.focus();
    };

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (
        target instanceof Node &&
        authContainerRef.current &&
        !authContainerRef.current.contains(target)
      ) {
        setAuthOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [authOpen]);

  return (
    <nav
      aria-label="Temaer"
      className="relative z-30 flex h-full w-[80px] shrink-0 flex-col items-center justify-between bg-ink py-3 text-surface"
    >
      <div className="flex w-full flex-col items-center gap-1.5 px-2">
        {THEME_ORDER.map((themeId) => {
          const config = THEME_CONFIGS[themeId];
          const isActive = isPanelOpen && activeTheme === themeId;
          return (
            <button
              key={themeId}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelectTheme(themeId)}
              className={joinClasses(
                "ui-focus-ring-on-ink flex min-h-14 w-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-button px-1 py-2 text-center transition-colors motion-reduce:transition-none",
                isActive
                  ? "bg-surface text-ink"
                  : "bg-transparent text-on-ink-muted hover:bg-surface/10 hover:text-surface active:bg-surface/20",
              )}
            >
              <Icon name={config.icon} size={22} />
              <span className="text-xs font-semibold leading-none">{config.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex w-full flex-col items-center gap-1.5 px-2">
        {onOpenAbout ? (
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={aboutOpen}
            onClick={onOpenAbout}
            className={joinClasses(
              "ui-focus-ring-on-ink flex min-h-14 w-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-button px-1 py-2 text-center transition-colors motion-reduce:transition-none",
              aboutOpen
                ? "bg-surface text-ink"
                : "bg-transparent text-on-ink-muted hover:bg-surface/10 hover:text-surface active:bg-surface/20",
            )}
          >
            <Icon name="info" size={20} />
            <span className="text-xs font-medium leading-tight">Om</span>
          </button>
        ) : null}

        {showAuth ? (
          <div ref={authContainerRef} className="relative flex w-full justify-center">
            <button
              ref={authButtonRef}
              type="button"
              aria-expanded={authOpen}
              aria-controls="auth-popover-panel"
              onClick={() => setAuthOpen((prev) => !prev)}
              className={joinClasses(
                "ui-focus-ring-on-ink flex min-h-14 w-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-button px-1 py-2 text-center transition-colors motion-reduce:transition-none",
                authOpen
                  ? "bg-surface text-ink"
                  : "bg-transparent text-on-ink-muted hover:bg-surface/10 hover:text-surface active:bg-surface/20",
              )}
            >
              <Icon name="user" size={20} />
              <span className="text-xs font-medium leading-tight">Logg inn</span>
            </button>

            {authOpen ? (
              <div
                id="auth-popover-panel"
                role="region"
                aria-label="Innlogging"
                className="fixed bottom-4 left-[88px] z-40 w-[min(22rem,calc(100vw-6rem))]"
              >
                <Card variant="floating" padding="sm" className="border border-line">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-ink">Konto</h2>
                    <button
                      type="button"
                      aria-label="Lukk innlogging"
                      onClick={() => {
                        setAuthOpen(false);
                        authButtonRef.current?.focus();
                      }}
                      className="ui-focus-ring inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center rounded-control-sm text-muted hover:bg-fill hover:text-ink"
                    >
                      <Icon name="close" size={18} />
                    </button>
                  </div>
                  {authSlot}
                </Card>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </nav>
  );
}
