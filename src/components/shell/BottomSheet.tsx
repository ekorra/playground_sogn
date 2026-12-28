"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";
import { Icon } from "@/components/ui/Icon";
import { joinClasses } from "@/lib/ui/primitives";
import {
  clampSheetHeight,
  getNextSnap,
  getSheetToggleTarget,
  getSheetTranslateY,
  resolveSnap,
  type MobileLayoutMode,
  type SheetHeights,
  type SheetSnap,
} from "@/lib/ui/sheet";

interface VelocitySample {
  readonly height: number;
  readonly time: number;
}

interface BottomSheetProps {
  readonly snap: SheetSnap;
  readonly onSnapChange: (snap: SheetSnap) => void;
  readonly heights: SheetHeights;
  readonly layoutMode: MobileLayoutMode;
  readonly landscapeCollapsed: boolean;
  readonly onToggleLandscapeCollapsed: () => void;
  readonly ariaLabel: string;
  readonly escapeDisabled?: boolean;
  /** `false` hindrer at arket sveipes helt bort. */
  readonly dismissible?: boolean;
  readonly sheetTopContent?: ReactNode;
  readonly children: ReactNode;
}

const CLICK_DRAG_THRESHOLD_PX = 6;
const VELOCITY_WINDOW_MS = 120;
const DRAG_IGNORE_SELECTOR = 'input, select, textarea, [role="slider"]';

function computeVelocity(samples: readonly VelocitySample[]): number {
  if (samples.length < 2) return 0;
  const last = samples[samples.length - 1];
  let anchor = samples[0];
  for (let i = samples.length - 2; i >= 0; i -= 1) {
    anchor = samples[i];
    if (last.time - anchor.time >= VELOCITY_WINDOW_MS) {
      break;
    }
  }
  const dt = last.time - anchor.time;
  if (dt <= 0) return 0;
  return (last.height - anchor.height) / dt;
}

function isHorizontalSwipe(deltaX: number, deltaY: number): boolean {
  return Math.abs(deltaX) > CLICK_DRAG_THRESHOLD_PX && Math.abs(deltaX) > Math.abs(deltaY);
}

/** Sant når berøringen starter i en egen rulleliste inne i arket som ikke står øverst. */
function startsInScrolledList(target: EventTarget | null, scrollEl: Element): boolean {
  let el = target instanceof Element ? target : null;
  while (el && el !== scrollEl) {
    if (el.scrollTop > 0) return true;
    el = el.parentElement;
  }
  return false;
}

/**
 * Ark i tre høyder (lav / halv / hel) som også kan sveipes helt bort, med pointer-events, `setPointerCapture`,
 * GPU-transform (`translateY`) og overgang fra topp-rulling til ned-drag.
 */
export function BottomSheet({
  snap,
  onSnapChange,
  heights,
  layoutMode,
  landscapeCollapsed,
  onToggleLandscapeCollapsed,
  ariaLabel,
  escapeDisabled = false,
  dismissible = true,
  sheetTopContent,
  children,
}: BottomSheetProps) {
  const contentId = useId();
  const sheetRef = useRef<HTMLElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const suppressClickRef = useRef(false);

  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startHeight: number;
    lastHeight: number;
    moved: boolean;
    captured: boolean;
    samples: VelocitySample[];
  } | null>(null);

  const touchDragRef = useRef<{
    startX: number;
    startY: number;
    startHeight: number;
    lastHeight: number;
    active: boolean;
    samples: VelocitySample[];
  } | null>(null);

  const heightsRef = useRef(heights);
  const snapRef = useRef(snap);
  const dismissibleRef = useRef(dismissible);
  const onSnapChangeRef = useRef(onSnapChange);
  useEffect(() => {
    heightsRef.current = heights;
    snapRef.current = snap;
    dismissibleRef.current = dismissible;
    onSnapChangeRef.current = onSnapChange;
  });

  // Escape senker arket til lav når ingen modal eller popover håndterer tasten.
  useEffect(() => {
    if (layoutMode === "landscape" || snap === "low" || snap === "collapsed" || escapeDisabled) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      onSnapChange("low");
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [layoutMode, snap, escapeDisabled, onSnapChange]);

  // Overgang fra rulling i arket til draing ned når innholdet står øverst.
  useEffect(() => {
    if (layoutMode === "landscape") return;
    const scrollEl = scrollRef.current;
    if (!scrollEl) return;

    const applyTransform = (height: number, dragging: boolean) => {
      const sheetEl = sheetRef.current;
      if (!sheetEl) return;
      const translateY = getSheetTranslateY(height, heightsRef.current.full);
      sheetEl.style.transition = dragging ? "none" : "";
      sheetEl.style.transform = `translate3d(0, ${translateY}px, 0)`;
    };

    const handleTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      const target = event.target;
      if (target instanceof Element && target.closest(DRAG_IGNORE_SELECTOR)) {
        return;
      }
      if (scrollEl.scrollTop > 0 || startsInScrolledList(target, scrollEl)) {
        touchDragRef.current = null;
        return;
      }
      const y = event.touches[0].clientY;
      const startHeight = heightsRef.current[snapRef.current];
      touchDragRef.current = {
        startX: event.touches[0].clientX,
        startY: y,
        startHeight,
        lastHeight: startHeight,
        active: false,
        samples: [{ height: startHeight, time: performance.now() }],
      };
    };

    const handleTouchMove = (event: TouchEvent) => {
      const drag = touchDragRef.current;
      if (!drag || event.touches.length !== 1) return;

      const deltaY = event.touches[0].clientY - drag.startY;
      if (!drag.active) {
        // Vannrett sveip (f.eks. i timevarselet) skal aldri flytte arket.
        if (isHorizontalSwipe(event.touches[0].clientX - drag.startX, deltaY)) {
          touchDragRef.current = null;
          return;
        }
        if (deltaY > CLICK_DRAG_THRESHOLD_PX && scrollEl.scrollTop <= 0) {
          drag.active = true;
        } else if (deltaY < -CLICK_DRAG_THRESHOLD_PX || scrollEl.scrollTop > 0) {
          touchDragRef.current = null;
          return;
        } else {
          return;
        }
      }

      if (event.cancelable) {
        event.preventDefault();
      }
      const nextHeight = clampSheetHeight(
        drag.startHeight - deltaY,
        heightsRef.current,
        dismissibleRef.current,
      );
      drag.lastHeight = nextHeight;
      drag.samples.push({ height: nextHeight, time: performance.now() });
      if (drag.samples.length > 10) {
        drag.samples.shift();
      }
      applyTransform(nextHeight, true);
    };

    const finishTouchDrag = () => {
      const drag = touchDragRef.current;
      touchDragRef.current = null;
      if (!drag || !drag.active) return;

      const velocity = computeVelocity(drag.samples);
      const nextSnap = resolveSnap({
        height: drag.lastHeight,
        velocity,
        heights: heightsRef.current,
        dismissible: dismissibleRef.current,
      });
      applyTransform(heightsRef.current[nextSnap], false);
      onSnapChangeRef.current(nextSnap);
    };

    scrollEl.addEventListener("touchstart", handleTouchStart, { passive: true });
    scrollEl.addEventListener("touchmove", handleTouchMove, { passive: false });
    scrollEl.addEventListener("touchend", finishTouchDrag, { passive: true });
    scrollEl.addEventListener("touchcancel", finishTouchDrag, { passive: true });

    return () => {
      scrollEl.removeEventListener("touchstart", handleTouchStart);
      scrollEl.removeEventListener("touchmove", handleTouchMove);
      scrollEl.removeEventListener("touchend", finishTouchDrag);
      scrollEl.removeEventListener("touchcancel", finishTouchDrag);
    };
  }, [layoutMode]);

  // Synk transform når snap eller høyder endres utenfor aktiv drag.
  const restTranslateY = getSheetTranslateY(heights[snap], heights.full);
  useEffect(() => {
    if (layoutMode === "landscape" || dragStateRef.current || touchDragRef.current?.active) {
      return;
    }
    const sheetEl = sheetRef.current;
    if (!sheetEl) return;
    sheetEl.style.transition = "";
    sheetEl.style.transform = `translate3d(0, ${restTranslateY}px, 0)`;
  }, [layoutMode, restTranslateY]);

  if (layoutMode === "landscape") {
    if (landscapeCollapsed) {
      return (
        <button
          type="button"
          onClick={onToggleLandscapeCollapsed}
          aria-expanded={false}
          aria-label={`Vis panel: ${ariaLabel}`}
          className="ui-focus-ring pointer-events-auto absolute left-[calc(84px+env(safe-area-inset-left))] top-3 z-30 inline-flex min-h-11 min-w-11 cursor-pointer items-center gap-1.5 rounded-button border border-line bg-surface px-3 text-sm font-bold text-ink shadow-map-control hover:bg-fill"
        >
          <span>{ariaLabel}</span>
          <Icon name="chevron-down" size={16} className="-rotate-90" />
        </button>
      );
    }

    return (
      <section
        aria-label={ariaLabel}
        data-testid="mobile-sheet"
        data-layout-mode="landscape"
        className="pointer-events-auto absolute bottom-0 left-[calc(72px+env(safe-area-inset-left))] top-0 z-30 flex w-[min(360px,calc(100%-72px-env(safe-area-inset-left)))] flex-col border-r border-line bg-surface text-ink shadow-map-card"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line px-4 py-2">
          <div className="min-w-0 flex-1">{sheetTopContent}</div>
          <button
            type="button"
            onClick={onToggleLandscapeCollapsed}
            aria-expanded={true}
            aria-label="Skjul panel"
            className="ui-focus-ring inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-button text-muted hover:bg-fill hover:text-ink"
          >
            <Icon name="chevron-left" size={20} />
          </button>
        </div>
        <div
          id={contentId}
          className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-4 py-3"
        >
          {children}
        </div>
      </section>
    );
  }

  const handlePointerDown = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const target = event.target;
    // Knapper (f.eks. dagene i `DayStrip`) kan også være starten på et sveip.
    // Et trykk beveger seg for lite til å bli et drag.
    if (target instanceof Element && target.closest(DRAG_IGNORE_SELECTOR)) {
      return;
    }
    const sheetEl = sheetRef.current;
    if (!sheetEl) return;

    const startHeight = heightsRef.current[snapRef.current];
    dragStateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startHeight,
      lastHeight: startHeight,
      moved: false,
      captured: false,
      samples: [{ height: startHeight, time: performance.now() }],
    };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLElement>) => {
    const drag = dragStateRef.current;
    const sheetEl = sheetRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !sheetEl) return;

    const deltaY = event.clientY - drag.startY;
    if (!drag.moved) {
      if (isHorizontalSwipe(event.clientX - drag.startX, deltaY)) {
        dragStateRef.current = null;
        return;
      }
      if (Math.abs(deltaY) <= CLICK_DRAG_THRESHOLD_PX) return;
    }
    if (!drag.captured) {
      drag.moved = true;
      drag.captured = true;
      sheetEl.style.transition = "none";
      const currentTarget = event.currentTarget;
      if (typeof currentTarget.setPointerCapture === "function") {
        try {
          currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Ignorer dersom nettleseren avviser pointer capture.
        }
      }
    }
    const nextHeight = clampSheetHeight(
      drag.startHeight - deltaY,
      heightsRef.current,
      dismissible,
    );
    drag.lastHeight = nextHeight;
    drag.samples.push({ height: nextHeight, time: performance.now() });
    if (drag.samples.length > 10) {
      drag.samples.shift();
    }

    const translateY = getSheetTranslateY(nextHeight, heightsRef.current.full);
    sheetEl.style.transform = `translate3d(0, ${translateY}px, 0)`;
  };

  const finishPointerDrag = (event: React.PointerEvent<HTMLElement>) => {
    const drag = dragStateRef.current;
    const sheetEl = sheetRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    if (drag.captured) {
      const currentTarget = event.currentTarget;
      if (
        typeof currentTarget.hasPointerCapture === "function" &&
        currentTarget.hasPointerCapture(event.pointerId)
      ) {
        try {
          currentTarget.releasePointerCapture(event.pointerId);
        } catch {
          // Ignorer hvis pointer allerede er frigjort.
        }
      }
    }

    dragStateRef.current = null;
    if (!drag.moved) {
      if (sheetEl) {
        sheetEl.style.transition = "";
      }
      return;
    }

    suppressClickRef.current = true;
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 0);

    const velocity = computeVelocity(drag.samples);
    const nextSnap = resolveSnap({
      height: drag.lastHeight,
      velocity,
      heights: heightsRef.current,
      dismissible,
    });
    if (sheetEl) {
      sheetEl.style.transition = "";
      sheetEl.style.transform = `translate3d(0, ${getSheetTranslateY(heightsRef.current[nextSnap], heightsRef.current.full)}px, 0)`;
    }
    onSnapChange(nextSnap);
  };

  const handleButtonClick = () => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    onSnapChange(getSheetToggleTarget(snap));
  };

  const handleButtonKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      onSnapChange(getNextSnap(snap, "up"));
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      onSnapChange(getNextSnap(snap, "down"));
    }
  };

  const handleLabel = snap === "full" ? "Gjør panelet mindre" : "Gjør panelet større";
  const scrollPaddingBottom = restTranslateY + 20;
  const isCollapsed = snap === "collapsed";

  return (
    <section
      ref={sheetRef}
      aria-label={ariaLabel}
      aria-hidden={isCollapsed || undefined}
      inert={isCollapsed || undefined}
      data-testid="mobile-sheet"
      data-sheet-snap={snap}
      data-layout-mode={layoutMode}
      style={{
        height: `${heights.full}px`,
        transform: `translate3d(0, ${restTranslateY}px, 0)`,
      }}
      className={joinClasses(
        "absolute bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 flex flex-col bg-surface text-ink shadow-map-card transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none will-change-transform",
        isCollapsed ? "pointer-events-none" : "pointer-events-auto",
        layoutMode === "tablet"
          ? "left-0 w-full max-w-[480px] rounded-tr-sheet border-r border-t border-line"
          : "inset-x-0 rounded-t-sheet border-t border-line",
      )}
    >
      <div
        data-sheet-drag-handle=""
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointerDrag}
        onPointerCancel={finishPointerDrag}
        className="flex shrink-0 touch-none select-none flex-col items-center"
      >
        <button
          type="button"
          data-testid="sheet-handle"
          aria-expanded={snap !== "low"}
          aria-controls={contentId}
          aria-label={handleLabel}
          onClick={handleButtonClick}
          onKeyDown={handleButtonKeyDown}
          className="ui-focus-ring flex min-h-11 w-full cursor-grab items-center justify-center rounded-t-sheet active:cursor-grabbing"
        >
          <span
            aria-hidden="true"
            className="h-1.5 w-10 rounded-full bg-outline/70"
          />
        </button>

        {sheetTopContent ? (
          <div className="w-full border-b border-line px-3 pb-2">{sheetTopContent}</div>
        ) : null}
      </div>

      <div
        ref={scrollRef}
        id={contentId}
        style={{
          paddingBottom: `${scrollPaddingBottom}px`,
          // Felt som får fokus, skal rulles fram over bunnmenyen.
          scrollPaddingBottom: `${scrollPaddingBottom}px`,
        }}
        className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-4"
      >
        {children}
      </div>
    </section>
  );
}
