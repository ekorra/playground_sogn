"use client";

import { useCallback, useReducer } from "react";
import { EMPTY_SELECTION, type MapSelection } from "@/types/selection";

export type PointSelectionMode = "weather" | "snow";

export interface MapSelectionState {
  readonly selection: MapSelection;
  readonly pointMode: PointSelectionMode | null;
}

export const INITIAL_MAP_SELECTION_STATE: MapSelectionState = {
  selection: EMPTY_SELECTION,
  pointMode: null,
};

export type MapSelectionAction =
  | {
      readonly type: "select";
      readonly selection: MapSelection;
      readonly pointMode?: PointSelectionMode;
    }
  | { readonly type: "clear" }
  | {
      readonly type: "clearKind";
      readonly kind: MapSelection["kind"];
      readonly pointMode?: PointSelectionMode;
    };

/**
 * Ren reducer for gjensidig utelukkende kartvalg.
 * `pointMode` er alltid `null` når `selection.kind !== "point"`.
 */
export function mapSelectionReducer(
  state: MapSelectionState,
  action: MapSelectionAction,
): MapSelectionState {
  switch (action.type) {
    case "select": {
      if (action.selection.kind === "none") {
        return state.selection.kind === "none" ? state : INITIAL_MAP_SELECTION_STATE;
      }
      if (action.selection.kind === "point") {
        return {
          selection: action.selection,
          pointMode: action.pointMode ?? "weather",
        };
      }
      return {
        selection: action.selection,
        pointMode: null,
      };
    }
    case "clear": {
      return state.selection.kind === "none" ? state : INITIAL_MAP_SELECTION_STATE;
    }
    case "clearKind": {
      if (state.selection.kind !== action.kind) {
        return state;
      }
      if (
        action.kind === "point" &&
        action.pointMode !== undefined &&
        state.pointMode !== action.pointMode
      ) {
        return state;
      }
      return INITIAL_MAP_SELECTION_STATE;
    }
  }
}

export interface UseMapSelectionResult {
  readonly selection: MapSelection;
  readonly pointMode: PointSelectionMode | null;
  readonly select: (selection: MapSelection, pointMode?: PointSelectionMode) => void;
  readonly clear: () => void;
  readonly clearKind: (
    kind: MapSelection["kind"],
    pointMode?: PointSelectionMode,
  ) => void;
}

/**
 * Styrer gjeldende kartvalg via en ren reducer slik at kun ett valg kan være
 * aktivt om gangen og callbacks forblir referansestabile.
 */
export function useMapSelection(): UseMapSelectionResult {
  const [state, dispatch] = useReducer(
    mapSelectionReducer,
    INITIAL_MAP_SELECTION_STATE,
  );

  const select = useCallback(
    (selection: MapSelection, pointMode?: PointSelectionMode) => {
      dispatch({ type: "select", selection, pointMode });
    },
    [],
  );

  const clear = useCallback(() => {
    dispatch({ type: "clear" });
  }, []);

  const clearKind = useCallback(
    (kind: MapSelection["kind"], pointMode?: PointSelectionMode) => {
      dispatch({ type: "clearKind", kind, pointMode });
    },
    [],
  );

  return {
    selection: state.selection,
    pointMode: state.pointMode,
    select,
    clear,
    clearKind,
  };
}
