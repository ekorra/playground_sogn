import {
  SENORGE_SDFSW_LEGEND,
  SENORGE_SD_LEGEND,
  SNOW_TILE_MAX_ZOOM,
} from "@/config/snow-layers";
import type { SnowLayerTheme } from "@/types/snow";

const TILE_SIZE = 256;
const ESTIMATE_ZOOM = Math.min(12, SNOW_TILE_MAX_ZOOM);
/** Tillatt avvik per fargekanal. Blandede kantfarger skal ikke gi et intervall. */
const COLOR_TOLERANCE = 3;

export interface SnowMapEstimate {
  readonly snowDepth: string | null;
  readonly freshSnow: string | null;
}

export interface TilePixel {
  readonly z: number;
  readonly x: number;
  readonly y: number;
  readonly px: number;
  readonly py: number;
}

/** Finner flisen og pikselen som dekker et punkt (EPSG:3857). */
export function latLonToTilePixel(
  lat: number,
  lon: number,
  z: number = ESTIMATE_ZOOM,
): TilePixel {
  const worldSize = TILE_SIZE * 2 ** z;
  const sinLat = Math.sin((lat * Math.PI) / 180);
  const worldX = Math.floor(((lon + 180) / 360) * worldSize);
  const worldY = Math.floor(
    (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * worldSize,
  );
  return {
    z,
    x: Math.floor(worldX / TILE_SIZE),
    y: Math.floor(worldY / TILE_SIZE),
    px: worldX % TILE_SIZE,
    py: worldY % TILE_SIZE,
  };
}

/**
 * Oversetter en pikselfarge fra snøkartet til intervallet i tegnforklaringen.
 * Gjennomsiktige og ukjente farger gir `null`, aldri et gjettet intervall.
 */
export function snowColorToInterval(
  theme: SnowLayerTheme,
  rgba: ArrayLike<number>,
): string | null {
  if (rgba[3] !== 255) return null;
  const legend = theme === "sd" ? SENORGE_SD_LEGEND : SENORGE_SDFSW_LEGEND;
  const match = legend.find(({ color }) =>
    [1, 3, 5].every(
      (offset, channel) =>
        Math.abs(Number.parseInt(color.slice(offset, offset + 2), 16) - rgba[channel]) <=
        COLOR_TOLERANCE,
    ),
  );
  return match?.label ?? null;
}

async function readInterval(
  theme: SnowLayerTheme,
  date: string,
  { z, x, y, px, py }: TilePixel,
  signal: AbortSignal,
): Promise<string | null> {
  try {
    const response = await fetch(`/api/tiles/senorge/${theme}/${date}/${z}/${x}/${y}`, {
      signal,
    });
    if (!response.ok) return null;
    const bitmap = await createImageBitmap(await response.blob(), {
      colorSpaceConversion: "none",
      premultiplyAlpha: "none",
    });
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(bitmap, -px, -py);
    bitmap.close();
    return snowColorToInterval(theme, context.getImageData(0, 0, 1, 1).data);
  } catch {
    return null;
  }
}

/**
 * Leser beregnet snødybde og nysnø for et punkt som intervaller fra snøkartet.
 * Brukes når NVEs punkt-API (GTS) ikke svarer: kartflisene kommer fra en annen NVE-tjeneste.
 */
export async function fetchSnowMapEstimate(
  lat: number,
  lon: number,
  date: string,
  signal: AbortSignal,
): Promise<SnowMapEstimate> {
  const pixel = latLonToTilePixel(lat, lon);
  const [snowDepth, freshSnow] = await Promise.all([
    readInterval("sd", date, pixel, signal),
    readInterval("sdfsw", date, pixel, signal),
  ]);
  return { snowDepth, freshSnow };
}
