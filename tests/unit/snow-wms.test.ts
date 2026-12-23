import { describe, expect, it } from "vitest";
import { SENORGE_WMS_BASE_URL } from "@/config/snow-layers";
import { buildSeNorgeWmsUrl } from "@/lib/snow/wms";

describe("buildSeNorgeWmsUrl", () => {
  it("constructs a valid WMS 1.3.0 GetMap URL for sd and sdfsw with EPSG:3857 and TIME", () => {
    const sdUrl = new URL(buildSeNorgeWmsUrl("sd", "2025-03-04", 9, 265, 144));
    expect(`${sdUrl.origin}${sdUrl.pathname}`).toBe(SENORGE_WMS_BASE_URL);
    expect(sdUrl.searchParams.get("SERVICE")).toBe("WMS");
    expect(sdUrl.searchParams.get("VERSION")).toBe("1.3.0");
    expect(sdUrl.searchParams.get("REQUEST")).toBe("GetMap");
    expect(sdUrl.searchParams.get("LAYERS")).toBe("sd");
    expect(sdUrl.searchParams.get("CRS")).toBe("EPSG:3857");
    expect(sdUrl.searchParams.get("WIDTH")).toBe("256");
    expect(sdUrl.searchParams.get("HEIGHT")).toBe("256");
    expect(sdUrl.searchParams.get("FORMAT")).toBe("image/png");
    expect(sdUrl.searchParams.get("TRANSPARENT")).toBe("TRUE");
    expect(sdUrl.searchParams.get("TIME")).toBe("2025-03-04");
    expect(sdUrl.searchParams.get("BBOX")).toBe("704443.65,8688138.38,782715.17,8766409.90");

    const sdfswUrl = new URL(buildSeNorgeWmsUrl("sdfsw", "2026-12-28", 9, 265, 144));
    expect(sdfswUrl.searchParams.get("LAYERS")).toBe("sdfsw");
    expect(sdfswUrl.searchParams.get("TIME")).toBe("2026-12-28");
  });
});
