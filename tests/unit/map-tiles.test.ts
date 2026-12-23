import { describe, expect, it } from "vitest";
import {
  WEB_MERCATOR_HALF_WORLD_M,
  buildNveRunoutExportUrl,
  isValidTileCoord,
  parseTileSegment,
  tileToWebMercatorBbox,
} from "@/lib/map-tiles";

describe("map-tiles helpers", () => {
  it("validates tile coordinates within NVE zoom range 5–16", () => {
    expect(isValidTileCoord(11, 1064, 580)).toBe(true);
    expect(isValidTileCoord(5, 0, 0)).toBe(true);
    expect(isValidTileCoord(16, 65535, 65535)).toBe(true);

    expect(isValidTileCoord(4, 0, 0)).toBe(false);
    expect(isValidTileCoord(17, 0, 0)).toBe(false);
    expect(isValidTileCoord(11, -1, 580)).toBe(false);
    expect(isValidTileCoord(11, 2048, 580)).toBe(false);
    expect(isValidTileCoord(11.5, 10, 10)).toBe(false);
  });

  it("converts world tile (0,0,0) to full Web Mercator extent", () => {
    const bbox = tileToWebMercatorBbox(0, 0, 0);
    expect(bbox.minX).toBeCloseTo(-WEB_MERCATOR_HALF_WORLD_M, 2);
    expect(bbox.maxX).toBeCloseTo(WEB_MERCATOR_HALF_WORLD_M, 2);
    expect(bbox.minY).toBeCloseTo(-WEB_MERCATOR_HALF_WORLD_M, 2);
    expect(bbox.maxY).toBeCloseTo(WEB_MERCATOR_HALF_WORLD_M, 2);
  });

  it("computes expected Web Mercator bbox for a Sogndal tile at z=11", () => {
    const bbox = tileToWebMercatorBbox(11, 1064, 580);
    expect(bbox.minX).toBeCloseTo(782715.17, 1);
    expect(bbox.maxX).toBeCloseTo(802283.05, 1);
    expect(bbox.maxY).toBeGreaterThan(bbox.minY);
  });

  it("throws on invalid coordinates in tileToWebMercatorBbox", () => {
    expect(() => tileToWebMercatorBbox(2, 5, 0)).toThrow(RangeError);
  });

  it("builds NVE KAST export URL with layers 2,3,4 and EPSG:3857", () => {
    const url = new URL(buildNveRunoutExportUrl(11, 1064, 580));
    expect(url.origin + url.pathname).toBe(
      "https://gis3.nve.no/arcgis/rest/services/wmts/Bratthet_med_utlop_2024/MapServer/export",
    );
    expect(url.searchParams.get("bboxSR")).toBe("3857");
    expect(url.searchParams.get("imageSR")).toBe("3857");
    expect(url.searchParams.get("size")).toBe("256,256");
    expect(url.searchParams.get("format")).toBe("png32");
    expect(url.searchParams.get("transparent")).toBe("true");
    expect(url.searchParams.get("layers")).toBe("show:2,3,4");
    expect(url.searchParams.get("f")).toBe("image");
  });

  it("parses numeric tile segments with optional .png suffix", () => {
    expect(parseTileSegment("580")).toBe(580);
    expect(parseTileSegment("580.png")).toBe(580);
    expect(Number.isNaN(parseTileSegment("abc"))).toBe(true);
    expect(Number.isNaN(parseTileSegment("12.jpg"))).toBe(true);
    expect(Number.isNaN(parseTileSegment("-5.png"))).toBe(true);
  });
});
