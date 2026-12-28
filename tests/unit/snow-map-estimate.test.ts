import { describe, expect, it } from "vitest";
import { tileToWebMercatorBbox, WEB_MERCATOR_HALF_WORLD_M } from "@/lib/map-tiles";
import { latLonToTilePixel, snowColorToInterval } from "@/lib/snow/map-estimate";

describe("latLonToTilePixel", () => {
  it("peker på pikselen som dekker punktet", () => {
    const lat = 61.33;
    const lon = 6.89;
    const { z, x, y, px, py } = latLonToTilePixel(lat, lon);
    const { minX, maxX, maxY } = tileToWebMercatorBbox(z, x, y);
    const metersPerPixel = (maxX - minX) / 256;
    const pointX = (lon / 180) * WEB_MERCATOR_HALF_WORLD_M;
    const pointY = Math.log(Math.tan(((90 + lat) * Math.PI) / 360)) * 6378137;
    expect(Math.floor((pointX - minX) / metersPerPixel)).toBe(px);
    expect(Math.floor((maxY - pointY) / metersPerPixel)).toBe(py);
  });
});

describe("snowColorToInterval", () => {
  it("oversetter fargen til intervallet for riktig tema", () => {
    expect(snowColorToInterval("sd", [0x80, 0xeb, 0xff, 255])).toBe("50–100 cm");
    expect(snowColorToInterval("sdfsw", [0x80, 0xeb, 0xff, 255])).toBe("5–10 cm");
  });

  it("gir ikke intervall for gjennomsiktige piksler eller blandingsfarger", () => {
    expect(snowColorToInterval("sd", [0x80, 0xeb, 0xff, 0])).toBeNull();
    expect(snowColorToInterval("sd", [0x99, 0xf5, 0xff, 255])).toBeNull();
  });
});
