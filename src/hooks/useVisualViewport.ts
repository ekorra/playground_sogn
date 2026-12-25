"use client";

import { useEffect, useState } from "react";
import { getMobileLayoutMode, type MobileLayoutMode } from "@/lib/ui/sheet";

export interface VisualViewportState {
  readonly width: number;
  readonly height: number;
  readonly safeTop: number;
  readonly safeBottom: number;
  readonly safeLeft: number;
  readonly layoutMode: MobileLayoutMode;
}

const DEFAULT_VIEWPORT_STATE: VisualViewportState = {
  width: 390,
  height: 844,
  safeTop: 0,
  safeBottom: 0,
  safeLeft: 0,
  layoutMode: "phone",
};

function measureSafeAreaInsets(): {
  readonly safeTop: number;
  readonly safeBottom: number;
  readonly safeLeft: number;
} {
  if (typeof document === "undefined" || !document.body) {
    return { safeTop: 0, safeBottom: 0, safeLeft: 0 };
  }

  const probe = document.createElement("div");
  probe.setAttribute("aria-hidden", "true");
  probe.style.position = "fixed";
  probe.style.visibility = "hidden";
  probe.style.pointerEvents = "none";
  probe.style.paddingTop = "env(safe-area-inset-top, 0px)";
  probe.style.paddingBottom = "env(safe-area-inset-bottom, 0px)";
  probe.style.paddingLeft = "env(safe-area-inset-left, 0px)";
  document.body.appendChild(probe);

  const computed = window.getComputedStyle(probe);
  const safeTop = Number.parseFloat(computed.paddingTop) || 0;
  const safeBottom = Number.parseFloat(computed.paddingBottom) || 0;
  const safeLeft = Number.parseFloat(computed.paddingLeft) || 0;
  probe.remove();

  return { safeTop, safeBottom, safeLeft };
}

function readViewportState(): VisualViewportState {
  if (typeof window === "undefined") {
    return DEFAULT_VIEWPORT_STATE;
  }

  const vv = window.visualViewport;
  const width = Math.round(vv?.width ?? window.innerWidth);
  const height = Math.round(vv?.height ?? window.innerHeight);
  const { safeTop, safeBottom, safeLeft } = measureSafeAreaInsets();

  return {
    width,
    height,
    safeTop,
    safeBottom,
    safeLeft,
    layoutMode: getMobileLayoutMode(width, height),
  };
}

/**
 * Leser synlig høyde/bredde via `window.visualViewport` og sikre kanter
 * slik at mobilarket ikke hopper når adresselinjen i Safari/Chrome endrer høyde.
 */
export function useVisualViewport(enabled: boolean): VisualViewportState {
  const [state, setState] = useState<VisualViewportState>(DEFAULT_VIEWPORT_STATE);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") {
      return;
    }

    const update = () => {
      const next = readViewportState();
      setState((prev) => {
        if (
          Math.abs(prev.width - next.width) < 1 &&
          Math.abs(prev.height - next.height) < 1 &&
          Math.abs(prev.safeTop - next.safeTop) < 1 &&
          Math.abs(prev.safeBottom - next.safeBottom) < 1 &&
          Math.abs(prev.safeLeft - next.safeLeft) < 1 &&
          prev.layoutMode === next.layoutMode
        ) {
          return prev;
        }
        return next;
      });
    };

    update();
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    window.visualViewport?.addEventListener("resize", update);

    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
      window.visualViewport?.removeEventListener("resize", update);
    };
  }, [enabled]);

  return state;
}
