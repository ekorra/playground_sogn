import { describe, expect, it } from "vitest";
import {
  BOTTOM_NAV_HEIGHT_PX,
  LANDSCAPE_RAIL_WIDTH_PX,
  LANDSCAPE_SHEET_WIDTH_PX,
  SHEET_DISMISS_DISTANCE_PX,
  SHEET_FLICK_VELOCITY,
  SHEET_LOW_HEIGHT_PX,
  SHEET_TOP_OFFSET_PX,
  clampMapPadding,
  clampSheetHeight,
  getMapPaddingForSheet,
  getMobileLayoutMode,
  getNextSnap,
  getSheetHeights,
  getSheetToggleTarget,
  getSheetTranslateY,
  resolveDesktopThemeNavAction,
  resolvePaddingUpdateAction,
  resolveSnap,
  resolveThemeNavAction,
  roundMapPadding,
} from "@/lib/ui/sheet";

describe("sheet geometry and snap physics", () => {
  it("computes sheet heights for 640, 844, and 932 px viewports with zero safe area", () => {
    const h640 = getSheetHeights(640, { top: 0, bottom: 0 });
    expect(h640).toEqual({
      collapsed: 0,
      low: 259,
      half: 307,
      full: 640 - SHEET_TOP_OFFSET_PX - BOTTOM_NAV_HEIGHT_PX,
    });
    expect(h640.low).toBeLessThanOrEqual(h640.half - 48);

    const h844 = getSheetHeights(844, { top: 0, bottom: 0 });
    expect(h844).toEqual({
      collapsed: 0,
      low: SHEET_LOW_HEIGHT_PX,
      half: 405,
      full: 844 - SHEET_TOP_OFFSET_PX - BOTTOM_NAV_HEIGHT_PX,
    });
    expect(h844.low).toBeLessThanOrEqual(h844.half - 48);

    const h932 = getSheetHeights(932, { top: 0, bottom: 0 });
    expect(h932).toEqual({
      collapsed: 0,
      low: SHEET_LOW_HEIGHT_PX,
      half: 447,
      full: 932 - SHEET_TOP_OFFSET_PX - BOTTOM_NAV_HEIGHT_PX,
    });
    expect(h932.low).toBeLessThanOrEqual(h932.half - 48);
  });

  it("accounts for safe area insets and maintains monotonic bounds on small viewports", () => {
    expect(getSheetHeights(844, { top: 47, bottom: 34 })).toEqual({
      collapsed: 0,
      low: 260,
      half: 405,
      full: 844 - 47 - 74 - (64 + 34),
    });

    expect(getSheetHeights(640, { top: 44, bottom: 34 })).toEqual({
      collapsed: 0,
      low: 259,
      half: 307,
      full: 640 - 44 - 74 - (64 + 34),
    });

    const compact = getSheetHeights(400, { top: 0, bottom: 0 });
    expect(compact.low).toBeLessThanOrEqual(compact.half);
    expect(compact.half).toBeLessThanOrEqual(compact.full);

    const tiny = getSheetHeights(300, { top: 20, bottom: 20 });
    expect(tiny.full).toBe(300 - 20 - 74 - (64 + 20));
    expect(tiny.low).toBeLessThanOrEqual(tiny.half);
    expect(tiny.half).toBeLessThanOrEqual(tiny.full);

    expect(getSheetHeights(50)).toEqual({ collapsed: 0, low: 0, half: 0, full: 0 });
  });

  it("resolves slow drags to the nearest snap height", () => {
    const heights = getSheetHeights(844); // low: 260, half: 405, full: 706

    expect(resolveSnap({ height: 220, velocity: 0.1, heights })).toBe("low");
    expect(resolveSnap({ height: 332, velocity: 0, heights })).toBe("low");
    expect(resolveSnap({ height: 333, velocity: -0.2, heights })).toBe("half");
    expect(resolveSnap({ height: 550, velocity: 0.5, heights })).toBe("half");
    expect(resolveSnap({ height: 560, velocity: -0.5, heights })).toBe("full");
    expect(resolveSnap({ height: 900, velocity: 0, heights })).toBe("full");
    expect(resolveSnap({ height: heights.low - SHEET_DISMISS_DISTANCE_PX + 1, velocity: 0, heights })).toBe("low");
    expect(resolveSnap({ height: heights.low - SHEET_DISMISS_DISTANCE_PX, velocity: 0, heights })).toBe("collapsed");
  });

  it("steps exactly one snap in flick direction when |velocity| > 0.5 px/ms", () => {
    const heights = getSheetHeights(844); // low: 260, half: 405, full: 706
    const fastUp = SHEET_FLICK_VELOCITY + 0.1;
    const fastDown = -(SHEET_FLICK_VELOCITY + 0.1);

    // Upward flicks
    expect(resolveSnap({ height: 260, velocity: fastUp, heights })).toBe("half");
    expect(resolveSnap({ height: 300, velocity: fastUp, heights })).toBe("half");
    expect(resolveSnap({ height: 380, velocity: fastUp, heights })).toBe("half");
    expect(resolveSnap({ height: 405, velocity: fastUp, heights })).toBe("full");
    expect(resolveSnap({ height: 500, velocity: fastUp, heights })).toBe("full");
    expect(resolveSnap({ height: 706, velocity: fastUp, heights })).toBe("full");

    // Downward flicks
    expect(resolveSnap({ height: 706, velocity: fastDown, heights })).toBe("half");
    expect(resolveSnap({ height: 500, velocity: fastDown, heights })).toBe("half");
    expect(resolveSnap({ height: 405, velocity: fastDown, heights })).toBe("low");
    expect(resolveSnap({ height: 350, velocity: fastDown, heights })).toBe("low");
    expect(resolveSnap({ height: 260, velocity: fastDown, heights })).toBe("collapsed");
    expect(resolveSnap({ height: 100, velocity: fastDown, heights })).toBe("collapsed");
    expect(resolveSnap({ height: 0, velocity: fastDown, heights })).toBe("collapsed");

    // Regret midt i bevegelsen: raskt opp igjen
    expect(resolveSnap({ height: 100, velocity: fastUp, heights })).toBe("low");
  });

  it("never swipes away a sheet that is not dismissible", () => {
    const heights = getSheetHeights(844);
    const dismissible = false;
    const fastDown = -(SHEET_FLICK_VELOCITY + 0.1);

    expect(resolveSnap({ height: 0, velocity: 0, heights, dismissible })).toBe("low");
    expect(resolveSnap({ height: 260, velocity: fastDown, heights, dismissible })).toBe("low");
    expect(resolveSnap({ height: 405, velocity: fastDown, heights, dismissible })).toBe("low");
    expect(clampSheetHeight(100, heights, dismissible)).toBe(heights.low);
  });

  it("computes clamped heights, translateY offsets, keyboard steps, and handle toggle cycle", () => {
    const heights = getSheetHeights(844);
    expect(clampSheetHeight(100, heights)).toBe(100);
    expect(clampSheetHeight(-20, heights)).toBe(0);
    expect(clampSheetHeight(999, heights)).toBe(heights.full);
    expect(clampSheetHeight(350, heights)).toBe(350);

    expect(getSheetTranslateY(heights.full, heights.full)).toBe(0);
    expect(getSheetTranslateY(heights.low, heights.full)).toBe(
      heights.full - heights.low,
    );
    expect(getSheetTranslateY(heights.full + 50, heights.full)).toBe(0);

    expect(getNextSnap("low", "up")).toBe("half");
    expect(getNextSnap("half", "up")).toBe("full");
    expect(getNextSnap("full", "up")).toBe("full");
    expect(getNextSnap("full", "down")).toBe("half");
    expect(getNextSnap("half", "down")).toBe("low");
    expect(getNextSnap("low", "down")).toBe("low");

    expect(getSheetToggleTarget("low")).toBe("half");
    expect(getSheetToggleTarget("half")).toBe("full");
    expect(getSheetToggleTarget("full")).toBe("low");
  });

  it("follows Spec 18 theme-tap rules for mobile and desktop navigation", () => {
    expect(resolveThemeNavAction("avalanche", "snow", "collapsed")).toEqual({
      theme: "snow",
      snap: "half",
    });
    expect(resolveThemeNavAction("avalanche", "snow", "low")).toEqual({
      theme: "snow",
      snap: "half",
    });
    expect(resolveThemeNavAction("avalanche", "snow", "half")).toEqual({
      theme: "snow",
      snap: "half",
    });
    expect(resolveThemeNavAction("avalanche", "snow", "full")).toEqual({
      theme: "snow",
      snap: "full",
    });
    expect(resolveThemeNavAction("avalanche", "avalanche", "collapsed")).toEqual({
      theme: "avalanche",
      snap: "half",
    });
    expect(resolveThemeNavAction("avalanche", "avalanche", "low")).toEqual({
      theme: "avalanche",
      snap: "collapsed",
    });
    expect(resolveThemeNavAction("snow", "snow", "half")).toEqual({
      theme: "snow",
      snap: "collapsed",
    });
    expect(resolveThemeNavAction("snow", "snow", "full")).toEqual({
      theme: "snow",
      snap: "collapsed",
    });

    expect(resolveDesktopThemeNavAction("avalanche", "avalanche", true)).toEqual({
      theme: "avalanche",
      isPanelOpen: false,
    });
    expect(resolveDesktopThemeNavAction("avalanche", "avalanche", false)).toEqual({
      theme: "avalanche",
      isPanelOpen: true,
    });
    expect(resolveDesktopThemeNavAction("avalanche", "snow", true)).toEqual({
      theme: "snow",
      isPanelOpen: true,
    });
    expect(resolveDesktopThemeNavAction("avalanche", "snow", false)).toEqual({
      theme: "snow",
      isPanelOpen: true,
    });
  });

  it("classifies mobile layout breakpoints and clamps map padding safely", () => {
    expect(getMobileLayoutMode(390, 844)).toBe("phone");
    expect(getMobileLayoutMode(360, 640)).toBe("phone");
    expect(getMobileLayoutMode(640, 900)).toBe("tablet");
    expect(getMobileLayoutMode(768, 1024)).toBe("tablet");
    expect(getMobileLayoutMode(844, 390)).toBe("landscape");
    expect(getMobileLayoutMode(932, 430)).toBe("landscape");

    const heights = getSheetHeights(844);
    expect(
      getMapPaddingForSheet({
        layoutMode: "phone",
        snap: "collapsed",
        heights,
        viewportWidth: 390,
        viewportHeight: 844,
      }),
    ).toEqual({ top: 72, right: 0, bottom: 64, left: 0 });

    expect(
      getMapPaddingForSheet({
        layoutMode: "phone",
        snap: "low",
        heights,
        viewportWidth: 390,
        viewportHeight: 844,
        fullscreen: true,
      }),
    ).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });

    expect(
      getMapPaddingForSheet({
        layoutMode: "phone",
        snap: "low",
        heights,
        viewportWidth: 390,
        viewportHeight: 844,
      }),
    ).toEqual({ top: 72, right: 0, bottom: 260 + 64, left: 0 });

    expect(
      getMapPaddingForSheet({
        layoutMode: "landscape",
        snap: "low",
        heights: getSheetHeights(390),
        viewportWidth: 844,
        viewportHeight: 390,
      }),
    ).toEqual({
      top: 16,
      right: 0,
      bottom: 0,
      left: LANDSCAPE_RAIL_WIDTH_PX + LANDSCAPE_SHEET_WIDTH_PX,
    });

    expect(
      getMapPaddingForSheet({
        layoutMode: "landscape",
        snap: "low",
        heights: getSheetHeights(390),
        viewportWidth: 844,
        viewportHeight: 390,
        landscapeCollapsed: true,
      }),
    ).toEqual({
      top: 16,
      right: 0,
      bottom: 0,
      left: LANDSCAPE_RAIL_WIDTH_PX,
    });

    expect(
      clampMapPadding({ top: 72, right: 0, bottom: 900, left: 0 }, 360, 640),
    ).toEqual({ top: 72, right: 0, bottom: 528, left: 0 });
  });

  it("defers padding jumps while moving and skips when rounded padding already matches", () => {
    const low = { top: 72, right: 0, bottom: 278, left: 0 };
    const half = { top: 72, right: 0, bottom: 469, left: 0 };

    expect(
      roundMapPadding({ top: 72.2, right: 0, bottom: 468.8, left: 0.1 }),
    ).toEqual(half);
    expect(roundMapPadding({ bottom: 468.6 })).toEqual({
      top: 0,
      right: 0,
      bottom: 469,
      left: 0,
    });

    // Moving: always defer even if interpolated padding transiently matches target
    expect(resolvePaddingUpdateAction(true, half, half)).toBe("defer");
    expect(resolvePaddingUpdateAction(true, low, half)).toBe("defer");

    // Idle with matching (after rounding) padding: skip jumpTo
    expect(
      resolvePaddingUpdateAction(false, { top: 72, right: 0, bottom: 468.7, left: 0 }, half),
    ).toBe("skip");

    // Idle with changed padding: apply jumpTo immediately
    expect(resolvePaddingUpdateAction(false, low, half)).toBe("apply");
  });
});
