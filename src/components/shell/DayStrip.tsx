"use client";

import { useEffect, useId, useRef } from "react";
import { DANGER_LEVEL_META, INDRE_SOGN_REGION_NAME } from "@/config/avalanche";
import {
  buildDayStripCaption,
  formatFreshSnowCompact,
  formatHistoricBannerText,
  getNextDayStripIndex,
  type DayStripItem,
} from "@/lib/day-strip";
import { joinClasses } from "@/lib/ui/primitives";

export interface DayStripProps {
  readonly items: readonly DayStripItem[];
  readonly selectedDay: string;
  readonly onSelectDay: (day: string) => void;
  readonly referencePlaceName: string;
  readonly regionName?: string;
  readonly snowLoading?: boolean;
  readonly variant: "desktop" | "mobile";
}

function DayDangerBadge({ item }: { readonly item: DayStripItem }) {
  const baseClass =
    "inline-flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-md text-[13px] font-extrabold leading-none select-none";

  if (item.dangerStatus === "loading") {
    return (
      <span
        aria-hidden="true"
        className={joinClasses(
          baseClass,
          "bg-fill-strong text-muted motion-safe:animate-pulse",
        )}
      />
    );
  }

  if (item.dangerStatus === "error") {
    return (
      <span
        aria-hidden="true"
        className={joinClasses(
          baseClass,
          "border border-outline bg-fill-strong text-ink",
        )}
      >
        !
      </span>
    );
  }

  if (item.dangerStatus === "not-assessed") {
    return (
      <span
        aria-hidden="true"
        className={joinClasses(baseClass, "bg-fill-strong text-ink")}
      >
        ?
      </span>
    );
  }

  if (item.dangerStatus === "none" || item.dangerLevel === null) {
    return (
      <span
        aria-hidden="true"
        className={joinClasses(baseClass, "bg-fill-strong text-ink")}
      >
        –
      </span>
    );
  }

  const meta = DANGER_LEVEL_META[item.dangerLevel];
  const isDarkBg = item.dangerLevel >= 4;
  return (
    <span
      aria-hidden="true"
      style={{ backgroundColor: meta.bgHex, color: meta.textHex }}
      className={joinClasses(
        baseClass,
        item.dangerStatus === "tendency" &&
          (isDarkBg
            ? "border-2 border-dashed border-surface/85"
            : "border-2 border-dashed border-ink/80"),
      )}
    >
      {item.dangerLevel}
    </span>
  );
}

/**
 * Felles dagstripe (Spec 13, `task-028`) med 10 dager (`i dag` .. `i dag + 9`).
 * Viser sju dager synlig samtidig (også på 360 px mobil med ≥ 44 px trykkflate),
 * vannrett rulling for dag 8–10, roving `tabIndex` og tydelig sted for nysnø.
 */
export function DayStrip({
  items,
  selectedDay,
  onSelectDay,
  referencePlaceName,
  regionName = INDRE_SOGN_REGION_NAME,
  snowLoading = false,
  variant,
}: DayStripProps) {
  const captionId = useId();
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const caption = buildDayStripCaption(referencePlaceName, regionName);

  const selectedIndex = items.findIndex((item) => item.date === selectedDay);
  const rovingIndex = selectedIndex >= 0 ? selectedIndex : 0;

  useEffect(() => {
    if (selectedIndex < 0) return;
    const target = buttonRefs.current[selectedIndex];
    if (!target || typeof target.scrollIntoView !== "function") return;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }, [selectedIndex]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const nextIndex = getNextDayStripIndex(index, event.key, items.length);
    if (nextIndex === null) return;
    event.preventDefault();
    const nextItem = items[nextIndex];
    if (nextItem) {
      onSelectDay(nextItem.date);
    }
    buttonRefs.current[nextIndex]?.focus();
  };

  return (
    <div
      className={joinClasses(variant === "desktop" ? "mt-3 space-y-1.5" : "space-y-1")}
      data-testid="day-strip"
    >
      <div
        role="group"
        aria-label="Velg dag"
        aria-describedby={captionId}
        className="flex w-full touch-pan-x gap-1 overflow-x-auto pb-0.5 pt-0.5 [scrollbar-width:thin]"
      >
        {items.map((item, index) => {
          const isSelected = item.date === selectedDay;
          const freshLabel =
            item.freshSnowCm !== null
              ? formatFreshSnowCompact(item.freshSnowCm)
              : snowLoading
                ? "…"
                : "–";

          return (
            <button
              key={item.date}
              ref={(el) => {
                buttonRefs.current[index] = el;
              }}
              type="button"
              data-date={item.date}
              data-danger-status={item.dangerStatus}
              tabIndex={index === rovingIndex ? 0 : -1}
              aria-pressed={isSelected}
              aria-label={item.ariaLabel}
              onClick={() => onSelectDay(item.date)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={joinClasses(
                "ui-focus-ring flex min-h-[60px] min-w-[44px] shrink-0 basis-[calc((100%-24px)/7)] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-control px-0.5 py-1.5 transition-colors motion-reduce:transition-none",
                isSelected
                  ? "bg-ink text-surface"
                  : "bg-transparent text-ink hover:bg-fill active:bg-fill-strong",
              )}
            >
              {variant === "desktop" ? (
                <span className="flex flex-col items-center leading-none">
                  <span
                    aria-hidden="true"
                    className={joinClasses(
                      "text-xs font-medium leading-tight",
                      isSelected ? "text-on-ink-muted" : "text-muted",
                    )}
                  >
                    {item.weekdayShort}
                  </span>
                  <span
                    aria-hidden="true"
                    className={joinClasses(
                      "text-xs font-bold leading-tight",
                      isSelected ? "text-surface" : "text-ink",
                    )}
                  >
                    {item.dayOfMonth}
                  </span>
                </span>
              ) : (
                <span
                  aria-hidden="true"
                  className={joinClasses(
                    "whitespace-nowrap text-xs font-semibold leading-tight",
                    isSelected ? "text-surface" : "text-ink",
                  )}
                >
                  {item.mobileLabel}
                </span>
              )}

              <DayDangerBadge item={item} />

              <span
                aria-hidden="true"
                className={joinClasses(
                  "whitespace-nowrap text-xs leading-none",
                  isSelected ? "font-semibold text-surface" : "font-medium text-muted",
                )}
              >
                {freshLabel}
              </span>
            </button>
          );
        })}
      </div>

      <p
        id={captionId}
        data-testid="day-strip-caption"
        className="text-xs leading-snug text-muted"
      >
        <span>{caption.summary}</span>
        {variant === "desktop" ? (
          <span className="block">{caption.snowDayNote}</span>
        ) : (
          <span className="sr-only"> {caption.snowDayNote}</span>
        )}
      </p>
    </div>
  );
}

export interface HistoricDayBannerProps {
  readonly selectedDay: string;
  readonly onGoToToday: () => void;
}

/**
 * Vises over innholdet når brukeren har valgt en historisk dag bakover i tid
 * (f.eks. fra søylediagrammet i Snø).
 */
export function HistoricDayBanner({
  selectedDay,
  onGoToToday,
}: HistoricDayBannerProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="historic-day-banner"
      className="flex items-center justify-between gap-2 rounded-control border border-outline bg-fill px-3 py-2 text-[14px] text-ink"
    >
      <span className="font-semibold">{formatHistoricBannerText(selectedDay)}</span>
      <button
        type="button"
        onClick={onGoToToday}
        className="ui-focus-ring inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-button border border-outline bg-surface px-3 text-[13px] font-semibold text-ink transition-colors hover:bg-fill-strong lg:min-h-9"
      >
        Gå til i dag
      </button>
    </div>
  );
}
