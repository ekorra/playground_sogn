import { describe, expect, it } from "vitest";
import {
  INITIAL_MAP_SELECTION_STATE,
  mapSelectionReducer,
} from "@/hooks/useMapSelection";
import { EMPTY_SELECTION, resolveSelectedEntity } from "@/types/selection";

describe("mapSelectionReducer", () => {
  it("starts with empty selection and null pointMode", () => {
    expect(INITIAL_MAP_SELECTION_STATE).toEqual({
      selection: EMPTY_SELECTION,
      pointMode: null,
    });
  });

  it("ensures only one selection kind can be active at a time", () => {
    const point = {
      kind: "point" as const,
      lat: 61.285,
      lng: 6.993,
      altitudeM: 475,
      label: "Hodlekve",
      spotId: "hodlekve",
    };

    const withWeatherPoint = mapSelectionReducer(INITIAL_MAP_SELECTION_STATE, {
      type: "select",
      selection: point,
      pointMode: "weather",
    });
    expect(withWeatherPoint).toEqual({ selection: point, pointMode: "weather" });

    const withSnowPoint = mapSelectionReducer(withWeatherPoint, {
      type: "select",
      selection: { ...point, altitudeM: null, label: null, spotId: null },
      pointMode: "snow",
    });
    expect(withSnowPoint.selection.kind).toBe("point");
    expect(withSnowPoint.pointMode).toBe("snow");

    const withObs = mapSelectionReducer(withSnowPoint, {
      type: "select",
      selection: { kind: "observation", regId: 424242 },
    });
    expect(withObs).toEqual({
      selection: { kind: "observation", regId: 424242 },
      pointMode: null,
    });

    const withStation = mapSelectionReducer(withObs, {
      type: "select",
      selection: { kind: "station", stationId: "SN55430" },
    });
    expect(withStation).toEqual({
      selection: { kind: "station", stationId: "SN55430" },
      pointMode: null,
    });

    const withRoadStation = mapSelectionReducer(withStation, {
      type: "select",
      selection: { kind: "roadStation", stationId: "rv5-sogndal" },
    });
    expect(withRoadStation).toEqual({
      selection: { kind: "roadStation", stationId: "rv5-sogndal" },
      pointMode: null,
    });

    const withCamera = mapSelectionReducer(withRoadStation, {
      type: "select",
      selection: { kind: "camera", cameraId: "12345_1" },
    });
    expect(withCamera).toEqual({
      selection: { kind: "camera", cameraId: "12345_1" },
      pointMode: null,
    });

    const clearedByNone = mapSelectionReducer(withCamera, {
      type: "select",
      selection: EMPTY_SELECTION,
    });
    expect(clearedByNone).toBe(INITIAL_MAP_SELECTION_STATE);
  });

  it("defaults pointMode to weather when selecting a point without explicit mode", () => {
    const next = mapSelectionReducer(INITIAL_MAP_SELECTION_STATE, {
      type: "select",
      selection: {
        kind: "point",
        lat: 61.3,
        lng: 7.1,
        altitudeM: null,
        label: null,
        spotId: null,
      },
    });
    expect(next.pointMode).toBe("weather");
  });

  it("clears only matching kind and optional pointMode on clearKind", () => {
    const weatherPointState = mapSelectionReducer(INITIAL_MAP_SELECTION_STATE, {
      type: "select",
      selection: {
        kind: "point",
        lat: 61.29,
        lng: 6.96,
        altitudeM: 644,
        label: "Rindabotn",
        spotId: "rindabotn",
      },
      pointMode: "weather",
    });

    expect(
      mapSelectionReducer(weatherPointState, { type: "clearKind", kind: "camera" }),
    ).toBe(weatherPointState);

    expect(
      mapSelectionReducer(weatherPointState, {
        type: "clearKind",
        kind: "point",
        pointMode: "snow",
      }),
    ).toBe(weatherPointState);

    expect(
      mapSelectionReducer(weatherPointState, {
        type: "clearKind",
        kind: "point",
        pointMode: "weather",
      }),
    ).toBe(INITIAL_MAP_SELECTION_STATE);

    expect(
      mapSelectionReducer(weatherPointState, { type: "clearKind", kind: "point" }),
    ).toBe(INITIAL_MAP_SELECTION_STATE);
  });

  it("returns same reference when clearing an already empty selection", () => {
    expect(
      mapSelectionReducer(INITIAL_MAP_SELECTION_STATE, { type: "clear" }),
    ).toBe(INITIAL_MAP_SELECTION_STATE);
    expect(
      mapSelectionReducer(INITIAL_MAP_SELECTION_STATE, {
        type: "select",
        selection: EMPTY_SELECTION,
      }),
    ).toBe(INITIAL_MAP_SELECTION_STATE);
  });

  it("stores a fresh selection object when re-selecting the same point", () => {
    const first = mapSelectionReducer(INITIAL_MAP_SELECTION_STATE, {
      type: "select",
      selection: {
        kind: "point",
        lat: 61.285,
        lng: 6.993,
        altitudeM: 475,
        label: "Hodlekve",
        spotId: "hodlekve",
      },
      pointMode: "weather",
    });
    const second = mapSelectionReducer(first, {
      type: "select",
      selection: {
        kind: "point",
        lat: 61.285,
        lng: 6.993,
        altitudeM: 475,
        label: "Hodlekve",
        spotId: "hodlekve",
      },
      pointMode: "weather",
    });
    expect(second.selection).not.toBe(first.selection);
    expect(second.selection).toEqual(first.selection);
  });
});

describe("resolveSelectedEntity", () => {
  interface Item {
    readonly id: string;
    readonly value: number;
  }
  const getId = (item: Item) => item.id;

  it("returns null when selectedId is null", () => {
    const items: Item[] = [{ id: "a", value: 1 }];
    expect(resolveSelectedEntity(null, items, getId, items[0])).toBeNull();
  });

  it("returns fresh item from dataset when ID matches", () => {
    const previous: Item = { id: "a", value: 1 };
    const refreshed: Item = { id: "a", value: 2 };
    expect(resolveSelectedEntity("a", [refreshed], getId, previous)).toBe(refreshed);
  });

  it("preserves previous item when ID is missing from refreshed dataset", () => {
    const previous: Item = { id: "a", value: 1 };
    const items: Item[] = [{ id: "b", value: 9 }];
    expect(resolveSelectedEntity("a", items, getId, previous)).toBe(previous);
  });

  it("returns null when ID is missing and previous belongs to another entity", () => {
    const previous: Item = { id: "other", value: 1 };
    const items: Item[] = [{ id: "b", value: 9 }];
    expect(resolveSelectedEntity("a", items, getId, previous)).toBeNull();
  });
});
