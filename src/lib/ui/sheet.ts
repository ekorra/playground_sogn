/**
 * Ren layout-, snap- og padding-logikk for mobilarket (`BottomSheet`) uten
 * nettleser- eller React-avhengigheter (Spec 12, `task-021`).
 */

export type SheetSnap = "collapsed" | "low" | "half" | "full";
export type MobileLayoutMode = "phone" | "tablet" | "landscape";

export interface SheetSafeArea {
  readonly top?: number;
  readonly bottom?: number;
}

export interface SheetHeights {
  readonly collapsed: number;
  readonly low: number;
  readonly half: number;
  readonly full: number;
}

export interface MapPadding {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export interface ResolveSnapInput {
  readonly height: number;
  /** Fart i px/ms. Positiv = sveip opp (høyden øker), negativ = sveip ned. */
  readonly velocity: number;
  readonly heights: SheetHeights;
  /** `false` låser arket til minst `low`, f.eks. når det har verktøy brukeren trenger. */
  readonly dismissible?: boolean;
}

export const SHEET_SNAP_ORDER: readonly SheetSnap[] = ["low", "half", "full"];
/** Høyder som kan nås ved å dra eller sveipe. Arket kan sveipes helt bort (Spec 18). */
const DRAG_SNAP_ORDER: readonly SheetSnap[] = ["collapsed", ...SHEET_SNAP_ORDER];

export const SHEET_LOW_HEIGHT_PX = 260;
export const SHEET_HALF_RATIO = 0.48;
export const SHEET_TOP_OFFSET_PX = 74;
export const BOTTOM_NAV_HEIGHT_PX = 64;
export const LANDSCAPE_RAIL_WIDTH_PX = 72;
export const LANDSCAPE_SHEET_WIDTH_PX = 360;
export const TABLET_MAX_SHEET_WIDTH_PX = 480;
export const SHEET_FLICK_VELOCITY = 0.5;
/** Så langt under lav høyde arket må dras rolig før det skjules når brukeren slipper. */
export const SHEET_DISMISS_DISTANCE_PX = 64;
export const MAP_TOP_PADDING_PX = 72;
export const MAP_MIN_VISIBLE_SPAN_PX = 40;

const SNAP_EPSILON_PX = 1;

function sanitizePx(value: number | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return 0;
  }
  return value;
}

/**
 * Beregner hvilehøyder for arket over bunnmenyen:
 * - `low`: 260 px (begrenset ned til `Math.max(200, half - 48)` og `half` på lave skjermer)
 * - `half`: 48 % av synlig høyde
 * - `full`: opp til 74 px under sikker topp
 * Verdiene begrenses slik at `0 <= low <= half <= full` alltid gjelder.
 */
export function getSheetHeights(
  viewportHeight: number,
  safeArea: SheetSafeArea = {},
  bottomNavHeight: number = BOTTOM_NAV_HEIGHT_PX,
): SheetHeights {
  const height = Math.max(0, Number.isFinite(viewportHeight) ? viewportHeight : 0);
  const safeTop = sanitizePx(safeArea.top);
  const safeBottom = sanitizePx(safeArea.bottom);
  const navHeight = sanitizePx(bottomNavHeight) + safeBottom;

  const full = Math.max(
    0,
    Math.round(height - safeTop - SHEET_TOP_OFFSET_PX - navHeight),
  );
  const half = Math.min(full, Math.round(height * SHEET_HALF_RATIO));
  const low = Math.min(SHEET_LOW_HEIGHT_PX, half, Math.max(200, half - 48));

  return { collapsed: 0, low, half, full };
}

/**
 * Velger neste hvilehøyde etter drag/slipp:
 * - Ved fart strengt over 0,5 px/ms: ett steg i sveipretningen.
 * - Ved rolig drag: nærmeste høyde, eller skjult fra 64 px under lav høyde.
 * Laveste steg er `collapsed` (sveipet bort), eller `low` når `dismissible` er `false`.
 */
export function resolveSnap({
  height,
  velocity,
  heights,
  dismissible = true,
}: ResolveSnapInput): SheetSnap {
  const order = dismissible ? DRAG_SNAP_ORDER : SHEET_SNAP_ORDER;
  const safeHeight = Number.isFinite(height) ? height : heights.low;
  const safeVelocity = Number.isFinite(velocity) ? velocity : 0;

  if (safeVelocity > SHEET_FLICK_VELOCITY) {
    for (const snap of order) {
      if (heights[snap] > safeHeight + SNAP_EPSILON_PX) {
        return snap;
      }
    }
    return "full";
  }

  if (safeVelocity < -SHEET_FLICK_VELOCITY) {
    for (let i = order.length - 1; i >= 0; i -= 1) {
      const snap = order[i];
      if (heights[snap] < safeHeight - SNAP_EPSILON_PX) {
        return snap;
      }
    }
    return order[0];
  }

  if (dismissible && safeHeight <= heights.low - SHEET_DISMISS_DISTANCE_PX) {
    return "collapsed";
  }

  let closest: SheetSnap = "low";
  let minDistance = Math.abs(heights.low - safeHeight);

  for (const snap of SHEET_SNAP_ORDER) {
    const distance = Math.abs(heights[snap] - safeHeight);
    if (distance < minDistance) {
      minDistance = distance;
      closest = snap;
    }
  }

  return closest;
}

export function clampSheetHeight(
  height: number,
  heights: SheetHeights,
  dismissible = true,
): number {
  if (!Number.isFinite(height)) return heights.low;
  const minHeight = dismissible ? heights.collapsed : heights.low;
  return Math.min(heights.full, Math.max(minHeight, height));
}

export function getSheetTranslateY(currentHeight: number, fullHeight: number): number {
  return Math.max(0, fullHeight - currentHeight);
}

export function getNextSnap(current: SheetSnap, direction: "up" | "down"): SheetSnap {
  if (current === "collapsed") {
    return direction === "up" ? "low" : "collapsed";
  }
  const index = SHEET_SNAP_ORDER.indexOf(current);
  if (direction === "up") {
    return SHEET_SNAP_ORDER[Math.min(SHEET_SNAP_ORDER.length - 1, index + 1)];
  }
  return SHEET_SNAP_ORDER[Math.max(0, index - 1)];
}

/**
 * Syklisk steg for trykk/Enter/Space på arkhåndtaket:
 * collapsed -> half, lav -> halv -> hel -> lav.
 */
export function getSheetToggleTarget(current: SheetSnap): SheetSnap {
  if (current === "collapsed") return "half";
  if (current === "low") return "half";
  if (current === "half") return "full";
  return "low";
}

/**
 * Spec 18: Trykk på valgt tema når arket er åpent skjuler arket helt (`collapsed`).
 * Trykk på et tema når arket er skjult (`collapsed`) åpner `half`.
 * Trykk på et annet tema mens arket er åpent beholder gjeldende høyde.
 */
export function resolveThemeNavAction<TTheme extends string>(
  currentTheme: TTheme,
  targetTheme: TTheme,
  currentSnap: SheetSnap,
): { readonly theme: TTheme; readonly snap: SheetSnap } {
  if (currentTheme === targetTheme) {
    return {
      theme: targetTheme,
      snap: currentSnap === "collapsed" ? "half" : "collapsed",
    };
  }
  return {
    theme: targetTheme,
    snap:
      currentSnap === "collapsed" || currentSnap === "low"
        ? "half"
        : currentSnap,
  };
}

/**
 * Spec 18 (web): Trykk på allerede aktiv temaknapp mens sidepanelet er åpent
 * skjuler panelet. Trykk på en valgfri knapp mens panelet er skjult åpner det.
 */
export function resolveDesktopThemeNavAction<TTheme extends string>(
  currentTheme: TTheme,
  targetTheme: TTheme,
  isPanelOpen: boolean,
): { readonly theme: TTheme; readonly isPanelOpen: boolean } {
  if (isPanelOpen && currentTheme === targetTheme) {
    return { theme: targetTheme, isPanelOpen: false };
  }
  return { theme: targetTheme, isPanelOpen: true };
}

/**
 * Velger mobilt oppsett ut fra synlig bredde og høyde (brukes under 1024 px).
 */
export function getMobileLayoutMode(
  width: number,
  height: number,
): MobileLayoutMode {
  if (height < 500) {
    return "landscape";
  }
  if (width >= 640) {
    return "tablet";
  }
  return "phone";
}

/**
 * Begrenser kartpadding slik at MapLibre alltid beholder synlig projeksjonsområde.
 */
export function clampMapPadding(
  padding: MapPadding,
  viewportWidth: number,
  viewportHeight: number,
): MapPadding {
  const width = Math.max(0, Number.isFinite(viewportWidth) ? viewportWidth : 0);
  const height = Math.max(0, Number.isFinite(viewportHeight) ? viewportHeight : 0);

  let top = Math.max(0, Math.round(padding.top));
  let right = Math.max(0, Math.round(padding.right));
  let bottom = Math.max(0, Math.round(padding.bottom));
  let left = Math.max(0, Math.round(padding.left));

  if (height > 0) {
    const maxVertical = Math.max(0, height - MAP_MIN_VISIBLE_SPAN_PX);
    if (top + bottom > maxVertical) {
      top = Math.min(top, maxVertical);
      bottom = Math.max(0, maxVertical - top);
    }
  }

  if (width > 0) {
    const maxHorizontal = Math.max(0, width - MAP_MIN_VISIBLE_SPAN_PX);
    if (left + right > maxHorizontal) {
      left = Math.min(left, maxHorizontal);
      right = Math.max(0, maxHorizontal - left);
    }
  }

  return { top, right, bottom, left };
}

export function getMapPaddingForSheet(params: {
  readonly layoutMode: MobileLayoutMode;
  readonly snap: SheetSnap;
  readonly heights: SheetHeights;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly safeBottom?: number;
  readonly safeLeft?: number;
  readonly landscapeCollapsed?: boolean;
  readonly fullscreen?: boolean;
}): MapPadding {
  const {
    layoutMode,
    snap,
    heights,
    viewportWidth,
    viewportHeight,
    safeBottom = 0,
    safeLeft = 0,
    landscapeCollapsed = false,
    fullscreen = false,
  } = params;

  if (fullscreen) {
    return { top: 0, right: 0, bottom: 0, left: 0 };
  }

  if (layoutMode === "landscape") {
    const railWidth = LANDSCAPE_RAIL_WIDTH_PX + sanitizePx(safeLeft);
    const panelWidth = landscapeCollapsed
      ? 0
      : Math.min(LANDSCAPE_SHEET_WIDTH_PX, Math.max(0, viewportWidth - railWidth));
    return clampMapPadding(
      { top: 16, right: 0, bottom: 0, left: railWidth + panelWidth },
      viewportWidth,
      viewportHeight,
    );
  }

  const navHeight = BOTTOM_NAV_HEIGHT_PX + sanitizePx(safeBottom);
  const bottom = heights[snap] + navHeight;
  return clampMapPadding(
    { top: MAP_TOP_PADDING_PX, right: 0, bottom, left: 0 },
    viewportWidth,
    viewportHeight,
  );
}

export function areMapPaddingsEqual(a: MapPadding, b: MapPadding): boolean {
  return (
    a.top === b.top &&
    a.right === b.right &&
    a.bottom === b.bottom &&
    a.left === b.left
  );
}

export function roundMapPadding(padding: Partial<MapPadding>): MapPadding {
  return {
    top: Math.round(padding.top ?? 0),
    right: Math.round(padding.right ?? 0),
    bottom: Math.round(padding.bottom ?? 0),
    left: Math.round(padding.left ?? 0),
  };
}

/**
 * Avgjør om en kartpadding-endring skal utsettes (`defer`), hoppes over (`skip`)
 * eller brukes med en gang (`apply`). Mens kartet er i bevegelse (f.eks. `flyTo`
 * eller `easeTo`) må `jumpTo` aldri kalles fordi det avbryter animasjonen.
 */
export function resolvePaddingUpdateAction(
  isMoving: boolean,
  currentPadding: Partial<MapPadding>,
  nextPadding: MapPadding,
): "skip" | "defer" | "apply" {
  if (isMoving) {
    return "defer";
  }
  if (
    areMapPaddingsEqual(
      roundMapPadding(currentPadding),
      roundMapPadding(nextPadding),
    )
  ) {
    return "skip";
  }
  return "apply";
}
