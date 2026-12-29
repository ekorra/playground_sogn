import { describe, expect, it } from "vitest";
import {
  DEFAULT_MAP_VIEW_STATE,
  parseMapStateFromSearchParams,
  parseSelectedDayParam,
  resolveHillshade,
  serializeMapStateToSearchParams,
  serializeSelectedDayParam,
} from "@/lib/map-url";

describe("map-url serialization", () => {
  it("returns default Sogndal state for empty query params", () => {
    expect(parseMapStateFromSearchParams("")).toEqual(DEFAULT_MAP_VIEW_STATE);
  });

  it("omits default values when serializing", () => {
    const params = serializeMapStateToSearchParams(DEFAULT_MAP_VIEW_STATE);
    expect(params.toString()).toBe("");
  });

  it("round-trips non-default state cleanly", () => {
    const state = {
      lat: 61.3123,
      lng: 7.2345,
      zoom: 12.25,
      basemap: "graatone" as const,
      layers: ["steepness", "runout"] as const,
      featureLayers: ["stations"] as const,
      steepnessOpacity: 85,
      runoutOpacity: 50,
      terrain3d: true,
      pitch: 58,
      bearing: -45,
    };

    const params = serializeMapStateToSearchParams(state);
    expect(params.get("lat")).toBe("61.3123");
    expect(params.get("lng")).toBe("7.2345");
    expect(params.get("z")).toBe("12.25");
    expect(params.get("base")).toBe("graatone");
    expect(params.get("layers")).toBe("steepness,runout,stations");
    expect(params.get("so")).toBe("85");
    expect(params.get("ro")).toBe("50");
    expect(params.get("3d")).toBe("1");
    expect(params.get("p")).toBe("58");
    expect(params.get("b")).toBe("-45");
    expect(params.get("skygge")).toBeNull();
    expect(params.get("dag")).toBeNull();

    expect(parseMapStateFromSearchParams(params)).toEqual(state);
  });

  it("serializes and parses dag=YYYY-MM-DD (today, future, historic, invalid, out of range, next day)", () => {
    const today = "2026-12-25";

    // Today is omitted from URL and parses to undefined
    expect(parseSelectedDayParam(today, today)).toBeUndefined();
    expect(serializeSelectedDayParam(today, today)).toBeNull();
    expect(
      serializeMapStateToSearchParams(
        { ...DEFAULT_MAP_VIEW_STATE, selectedDay: today },
        today,
      ).toString(),
    ).toBe("");

    // Future day round-trips and preserves ordering after tema
    const future = "2026-12-27";
    const futureParams = serializeMapStateToSearchParams(
      { ...DEFAULT_MAP_VIEW_STATE, theme: "snow", selectedDay: future },
      today,
    );
    expect(futureParams.toString()).toBe("tema=sno&dag=2026-12-27");
    expect(parseMapStateFromSearchParams(futureParams, today).selectedDay).toBe(future);

    // Same shared link opened on 2026-12-27 resolves cleanly to today (undefined -> todayOslo)
    expect(parseMapStateFromSearchParams(futureParams, future).selectedDay).toBeUndefined();

    // Historic day inside seNorge range round-trips
    const historic = "2026-12-18";
    const histParams = serializeMapStateToSearchParams(
      { ...DEFAULT_MAP_VIEW_STATE, selectedDay: historic },
      today,
    );
    expect(histParams.toString()).toBe("dag=2026-12-18");
    expect(parseMapStateFromSearchParams(histParams, today).selectedDay).toBe(historic);

    // Invalid and out-of-range dates are ignored
    expect(parseSelectedDayParam("+2", today)).toBeUndefined();
    expect(parseSelectedDayParam("2026-02-30", today)).toBeUndefined();
    expect(parseSelectedDayParam("1959-12-31", today)).toBeUndefined();
    expect(parseSelectedDayParam("2027-01-04", today)).toBeUndefined();
    expect(parseMapStateFromSearchParams("dag=2026-02-30", today)).toEqual(
      DEFAULT_MAP_VIEW_STATE,
    );
    expect(serializeSelectedDayParam("2027-01-04", today)).toBeNull();
  });

  it("serializes and parses skygge=1 for hillshade without polluting default URL", () => {
    expect(resolveHillshade(DEFAULT_MAP_VIEW_STATE)).toBe(false);
    expect(
      serializeMapStateToSearchParams({
        ...DEFAULT_MAP_VIEW_STATE,
        hillshade: undefined,
      }).toString(),
    ).toBe("");

    const withHillshade = {
      ...DEFAULT_MAP_VIEW_STATE,
      hillshade: true,
    };
    const serialized = serializeMapStateToSearchParams(withHillshade);
    expect(serialized.toString()).toBe("skygge=1");
    expect(parseMapStateFromSearchParams(serialized)).toEqual(withHillshade);
    expect(resolveHillshade(parseMapStateFromSearchParams("skygge=1"))).toBe(true);
    expect(resolveHillshade(parseMapStateFromSearchParams("skygge=true"))).toBe(true);
    expect(resolveHillshade(parseMapStateFromSearchParams("skygge=0"))).toBe(false);
    expect(resolveHillshade(parseMapStateFromSearchParams("skygge=0"), true)).toBe(false);
    expect(resolveHillshade(DEFAULT_MAP_VIEW_STATE, true)).toBe(true);
    expect(
      serializeMapStateToSearchParams({ ...DEFAULT_MAP_VIEW_STATE, hillshade: false }).toString(),
    ).toBe("skygge=0");
    expect(parseMapStateFromSearchParams("skygge=invalid")).toEqual(
      DEFAULT_MAP_VIEW_STATE,
    );
  });

  it("supports stations feature layer independently without affecting OverlayLayerId", () => {
    const parsed = parseMapStateFromSearchParams("layers=stations");
    expect(parsed.layers).toEqual([]);
    expect(parsed.featureLayers).toEqual(["stations"]);

    const serialized = serializeMapStateToSearchParams(parsed);
    expect(serialized.toString()).toBe("layers=stations");
  });

  it("ignores unknown layers/basemap and clamps out-of-range numbers", () => {
    const parsed = parseMapStateFromSearchParams(
      "lat=999&lng=-500&z=99&base=unknown&layers=runout,invalid,steepness,stations,runout&so=150&ro=-10&3d=true&p=95&b=270",
    );
    expect(parsed.lat).toBe(85);
    expect(parsed.lng).toBe(-180);
    expect(parsed.zoom).toBe(18);
    expect(parsed.basemap).toBe("topo");
    expect(parsed.layers).toEqual(["steepness", "runout"]);
    expect(parsed.featureLayers).toEqual(["stations"]);
    expect(parsed.steepnessOpacity).toBe(100);
    expect(parsed.runoutOpacity).toBe(0);
    expect(parsed.terrain3d).toBe(true);
    expect(parsed.pitch).toBe(80);
    expect(parsed.bearing).toBe(-90);
  });

  it("omits sub-half-degree pitch and bearing noise when serializing", () => {
    const params = serializeMapStateToSearchParams({
      ...DEFAULT_MAP_VIEW_STATE,
      pitch: 0.2,
      bearing: -0.3,
    });
    expect(params.toString()).toBe("");
  });

  it("falls back to defaults on non-numeric and invalid 3D parameters", () => {
    const parsed = parseMapStateFromSearchParams(
      "lat=abc&lng=def&z=ghi&so=xyz&ro=&3d=maybe&p=bad&b=nan&skygge=nope&dag=bad",
    );
    expect(parsed).toEqual(DEFAULT_MAP_VIEW_STATE);
  });
});
