"use client";

import {
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { MapThemeId } from "@/config/themes";
import { useVisualViewport, type VisualViewportState } from "@/hooks/useVisualViewport";
import {
  BOTTOM_NAV_HEIGHT_PX,
  LANDSCAPE_RAIL_WIDTH_PX,
  LANDSCAPE_SHEET_WIDTH_PX,
  getMapPaddingForSheet,
  getSheetHeights,
  resolveThemeNavAction,
  type MapPadding,
  type SheetHeights,
  type SheetSnap,
} from "@/lib/ui/sheet";
import type { MapSelection } from "@/types/selection";

const ZERO_PADDING: MapPadding = { top: 0, right: 0, bottom: 0, left: 0 };

interface UseMobileShellStateParams {
  readonly isDesktop: boolean;
  readonly activeTheme: MapThemeId;
  readonly setTheme: (theme: MapThemeId) => void;
  readonly selection: MapSelection;
  readonly clearSelection: () => void;
  readonly detailSelectionKey: string | null;
}

export interface UseMobileShellStateResult {
  readonly mobileViewport: VisualViewportState;
  readonly sheetSnap: SheetSnap;
  /** Ny høyde fra arket selv (dra, sveip, tastatur). Rydder opp når arket sveipes bort. */
  readonly handleSheetSnapChange: (snap: SheetSnap) => void;
  readonly sheetHeights: SheetHeights;
  readonly landscapeCollapsed: boolean;
  readonly handleToggleLandscapeCollapsed: () => void;
  /** Lukker Kartvalg og fullskjerm og viser arket i ønsket høyde. */
  readonly showSheet: (snap: SheetSnap) => void;
  readonly mobileFullscreen: boolean;
  readonly handleToggleMobileFullscreen: () => void;
  readonly handleExitMobileFullscreen: () => void;
  readonly kartvalgOpen: boolean;
  readonly handleToggleKartvalg: () => void;
  readonly handleCloseKartvalg: () => void;
  readonly handleSelectMobileTheme: (targetTheme: MapThemeId) => void;
  readonly mapPadding: MapPadding;
  readonly pointMapPadding: MapPadding;
  readonly mobileMainStyle: CSSProperties;
  readonly hideScaleControl: boolean;
  readonly collapseSheetOnMobile: () => void;
}

/**
 * Styrer mobilskallets arkhøyde, fullskjerm kart, Kartvalg, landskapspanelet
 * og kartpadding uten å belaste `SogndalMap.tsx` eller trigge unødvendige URL-oppdateringer.
 */
export function useMobileShellState({
  isDesktop,
  activeTheme,
  setTheme,
  selection,
  clearSelection,
  detailSelectionKey,
}: UseMobileShellStateParams): UseMobileShellStateResult {
  const mobileViewport = useVisualViewport(!isDesktop);
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>("low");
  const [landscapeCollapsed, setLandscapeCollapsed] = useState(false);
  const [mobileFullscreen, setMobileFullscreen] = useState(false);
  const [kartvalgOpen, setKartvalgOpen] = useState(false);

  const prevKartvalgSnapRef = useRef<SheetSnap>("low");
  const prevSelectionKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const prevKey = prevSelectionKeyRef.current;
    prevSelectionKeyRef.current = detailSelectionKey;
    if (!isDesktop && detailSelectionKey !== null && detailSelectionKey !== prevKey) {
      setMobileFullscreen(false);
      setKartvalgOpen(false);
      setSheetSnap("half");
      setLandscapeCollapsed(false);
    }
  }, [detailSelectionKey, isDesktop]);

  const handleToggleMobileFullscreen = useCallback(() => {
    setMobileFullscreen((prev) => {
      const next = !prev;
      if (next) {
        setKartvalgOpen(false);
      }
      return next;
    });
  }, []);

  const handleExitMobileFullscreen = useCallback(() => {
    setMobileFullscreen(false);
  }, []);

  const handleToggleKartvalg = useCallback(() => {
    const nextOpen = !kartvalgOpen;
    setKartvalgOpen(nextOpen);
    if (!isDesktop) {
      if (nextOpen) {
        setMobileFullscreen(false);
        prevKartvalgSnapRef.current = sheetSnap;
        if (sheetSnap === "low" || sheetSnap === "collapsed") {
          setSheetSnap("half");
        }
        setLandscapeCollapsed(false);
      } else if (
        prevKartvalgSnapRef.current === "low" ||
        prevKartvalgSnapRef.current === "collapsed"
      ) {
        setSheetSnap(prevKartvalgSnapRef.current);
      }
    }
  }, [isDesktop, kartvalgOpen, sheetSnap]);

  const handleCloseKartvalg = useCallback(() => {
    setKartvalgOpen(false);
    if (
      !isDesktop &&
      (prevKartvalgSnapRef.current === "low" ||
        prevKartvalgSnapRef.current === "collapsed")
    ) {
      setSheetSnap(prevKartvalgSnapRef.current);
    }
  }, [isDesktop]);

  // Et valgt punkt beholdes, slik at markøren står i kartet og kortet kan åpnes igjen.
  const clearMarkerSelection = useCallback(() => {
    if (
      selection.kind !== "none" &&
      selection.kind !== "camera" &&
      selection.kind !== "point"
    ) {
      clearSelection();
    }
  }, [clearSelection, selection.kind]);

  const handleSheetSnapChange = useCallback(
    (snap: SheetSnap) => {
      setSheetSnap(snap);
      if (snap === "collapsed") {
        setKartvalgOpen(false);
        clearMarkerSelection();
      }
    },
    [clearMarkerSelection],
  );

  const handleSelectMobileTheme = useCallback(
    (targetTheme: MapThemeId) => {
      setMobileFullscreen(false);
      setKartvalgOpen(false);
      clearMarkerSelection();
      if (mobileViewport.layoutMode === "landscape") {
        setLandscapeCollapsed((prev) => (targetTheme === activeTheme ? !prev : false));
        setTheme(targetTheme);
        return;
      }
      const next = resolveThemeNavAction(activeTheme, targetTheme, sheetSnap);
      setTheme(next.theme);
      setSheetSnap(next.snap);
    },
    [
      activeTheme,
      clearMarkerSelection,
      mobileViewport.layoutMode,
      setTheme,
      sheetSnap,
    ],
  );

  const handleToggleLandscapeCollapsed = useCallback(() => {
    setLandscapeCollapsed((prev) => !prev);
  }, []);

  const showSheet = useCallback(
    (snap: SheetSnap) => {
      setKartvalgOpen(false);
      setMobileFullscreen(false);
      if (isDesktop) return;
      setLandscapeCollapsed(false);
      setSheetSnap(snap);
    },
    [isDesktop],
  );

  const collapseSheetOnMobile = useCallback(() => {
    if (!isDesktop) {
      setSheetSnap("low");
    }
  }, [isDesktop]);

  const sheetHeights = useMemo(
    () =>
      getSheetHeights(mobileViewport.height, {
        top: mobileViewport.safeTop,
        bottom: mobileViewport.safeBottom,
      }),
    [mobileViewport.height, mobileViewport.safeTop, mobileViewport.safeBottom],
  );

  const mapPadding = useMemo<MapPadding>(() => {
    if (isDesktop) return ZERO_PADDING;
    return getMapPaddingForSheet({
      layoutMode: mobileViewport.layoutMode,
      snap: sheetSnap,
      heights: sheetHeights,
      viewportWidth: mobileViewport.width,
      viewportHeight: mobileViewport.height,
      safeBottom: mobileViewport.safeBottom,
      safeLeft: mobileViewport.safeLeft,
      landscapeCollapsed,
      fullscreen: mobileFullscreen,
    });
  }, [
    isDesktop,
    mobileViewport,
    sheetSnap,
    sheetHeights,
    landscapeCollapsed,
    mobileFullscreen,
  ]);

  const pointMapPadding = useMemo<MapPadding>(() => {
    if (isDesktop) return ZERO_PADDING;
    return getMapPaddingForSheet({
      layoutMode: mobileViewport.layoutMode,
      snap: "half",
      heights: sheetHeights,
      viewportWidth: mobileViewport.width,
      viewportHeight: mobileViewport.height,
      safeBottom: mobileViewport.safeBottom,
      safeLeft: mobileViewport.safeLeft,
      landscapeCollapsed: false,
    });
  }, [isDesktop, mobileViewport, sheetHeights]);

  const mobileMainStyle = useMemo<CSSProperties>(() => {
    if (mobileFullscreen) {
      return {
        "--map-ctrl-bottom": `${mobileViewport.safeBottom}px`,
        "--map-ctrl-left": `${mobileViewport.safeLeft}px`,
      } as CSSProperties;
    }
    if (mobileViewport.layoutMode === "landscape") {
      const leftOffset = landscapeCollapsed
        ? LANDSCAPE_RAIL_WIDTH_PX + mobileViewport.safeLeft
        : LANDSCAPE_RAIL_WIDTH_PX + mobileViewport.safeLeft + LANDSCAPE_SHEET_WIDTH_PX;
      return {
        "--map-ctrl-bottom": "0px",
        "--map-ctrl-left": `${Math.min(leftOffset, Math.max(0, mobileViewport.width - 120))}px`,
      } as CSSProperties;
    }
    const bottomOffset =
      sheetHeights[sheetSnap] + BOTTOM_NAV_HEIGHT_PX + mobileViewport.safeBottom;
    return {
      "--map-ctrl-bottom": `${bottomOffset}px`,
      "--map-ctrl-left": "0px",
    } as CSSProperties;
  }, [mobileViewport, landscapeCollapsed, mobileFullscreen, sheetHeights, sheetSnap]);

  const hideScaleControl =
    mobileFullscreen || (mobileViewport.layoutMode === "phone" && sheetSnap === "full");

  return {
    mobileViewport,
    sheetSnap,
    handleSheetSnapChange,
    sheetHeights,
    landscapeCollapsed,
    handleToggleLandscapeCollapsed,
    showSheet,
    mobileFullscreen,
    handleToggleMobileFullscreen,
    handleExitMobileFullscreen,
    kartvalgOpen,
    handleToggleKartvalg,
    handleCloseKartvalg,
    handleSelectMobileTheme,
    mapPadding,
    pointMapPadding,
    mobileMainStyle,
    hideScaleControl,
    collapseSheetOnMobile,
  };
}
