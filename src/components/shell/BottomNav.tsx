"use client";

import { THEME_CONFIGS, THEME_ORDER, type MapThemeId } from "@/config/themes";
import { Icon } from "@/components/ui/Icon";
import { joinClasses } from "@/lib/ui/primitives";

interface BottomNavProps {
  readonly activeTheme: MapThemeId;
  readonly onSelectTheme: (theme: MapThemeId) => void;
  readonly collapsed?: boolean;
  readonly aboutOpen?: boolean;
  readonly onOpenAbout?: () => void;
  readonly variant?: "bottom" | "rail";
}

/**
 * Mobil temameny (Spec 12 / Spec 18 / Spec 19): bunnmeny (64 px + sikker kant)
 * på telefon/nettbrett med Om som 5. valg, og smal sidemeny (72 px + sikker kant)
 * når telefonen ligger på tvers.
 */
export function BottomNav({
  activeTheme,
  onSelectTheme,
  collapsed = false,
  aboutOpen = false,
  onOpenAbout,
  variant = "bottom",
}: BottomNavProps) {
  if (variant === "rail") {
    return (
      <nav
        aria-label="Temaer"
        className="pointer-events-auto absolute inset-y-0 left-0 z-40 flex h-full w-[calc(72px+env(safe-area-inset-left))] shrink-0 flex-col items-center justify-between gap-1.5 bg-ink py-2.5 pl-[calc(6px+env(safe-area-inset-left))] pr-1.5 text-surface"
      >
        <div className="flex w-full flex-col items-center gap-1.5">
          {THEME_ORDER.map((themeId) => {
            const config = THEME_CONFIGS[themeId];
            const isActive = !collapsed && activeTheme === themeId;
            return (
              <button
                key={themeId}
                type="button"
                aria-pressed={isActive}
                onClick={() => onSelectTheme(themeId)}
                className={joinClasses(
                  "ui-focus-ring-on-ink flex min-h-12 w-full min-w-12 cursor-pointer flex-col items-center justify-center gap-1 rounded-button px-1 py-1.5 text-center transition-colors motion-reduce:transition-none",
                  isActive
                    ? "bg-surface text-ink"
                    : "bg-transparent text-on-ink-muted hover:bg-surface/10 hover:text-surface active:bg-surface/20",
                )}
              >
                <Icon name={config.icon} size={20} />
                <span className="text-xs font-semibold leading-none">{config.label}</span>
              </button>
            );
          })}
        </div>

        {onOpenAbout ? (
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={aboutOpen}
            onClick={onOpenAbout}
            className={joinClasses(
              "ui-focus-ring-on-ink flex min-h-12 w-full min-w-12 cursor-pointer flex-col items-center justify-center gap-1 rounded-button px-1 py-1.5 text-center transition-colors motion-reduce:transition-none",
              aboutOpen
                ? "bg-surface text-ink"
                : "bg-transparent text-on-ink-muted hover:bg-surface/10 hover:text-surface active:bg-surface/20",
            )}
          >
            <Icon name="info" size={20} />
            <span className="text-xs font-semibold leading-none">Om</span>
          </button>
        ) : null}
      </nav>
    );
  }

  return (
    <nav
      aria-label="Temaer"
      className={joinClasses(
        "pointer-events-auto absolute inset-x-0 bottom-0 z-40 grid h-[calc(64px+env(safe-area-inset-bottom))] gap-1 bg-ink px-1.5 pb-[env(safe-area-inset-bottom)] pt-1 text-surface",
        onOpenAbout ? "grid-cols-5" : "grid-cols-4",
      )}
    >
      {THEME_ORDER.map((themeId) => {
        const config = THEME_CONFIGS[themeId];
        const isActive = !collapsed && activeTheme === themeId;
        return (
          <button
            key={themeId}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelectTheme(themeId)}
            className={joinClasses(
              "ui-focus-ring-on-ink flex min-h-12 min-w-11 cursor-pointer flex-col items-center justify-center gap-1 rounded-button px-1 py-1.5 text-center transition-colors motion-reduce:transition-none",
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

      {onOpenAbout ? (
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={aboutOpen}
          onClick={onOpenAbout}
          className={joinClasses(
            "ui-focus-ring-on-ink flex min-h-12 min-w-11 cursor-pointer flex-col items-center justify-center gap-1 rounded-button px-1 py-1.5 text-center transition-colors motion-reduce:transition-none",
            aboutOpen
              ? "bg-surface text-ink"
              : "bg-transparent text-on-ink-muted hover:bg-surface/10 hover:text-surface active:bg-surface/20",
          )}
        >
          <Icon name="info" size={22} />
          <span className="text-xs font-semibold leading-none">Om</span>
        </button>
      ) : null}
    </nav>
  );
}
