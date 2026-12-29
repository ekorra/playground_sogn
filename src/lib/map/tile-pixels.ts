import type { TilePixels } from "@/lib/routes/elevation";

const MAX_CACHED_TILES = 160;
const cache = new Map<string, Promise<TilePixels | null>>();
let canvasReliable: boolean | null = null;

function getContext(
  width: number,
  height: number,
): CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null {
  const options: CanvasRenderingContext2DSettings = {
    willReadFrequently: true,
    colorSpace: "srgb",
  };
  // Ruteforslaget leser fliser i en worker, som ikke har `document`.
  if (typeof document === "undefined") {
    return new OffscreenCanvas(width, height).getContext("2d", options);
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext("2d", options);
}

/**
 * Noen nettlesere endrer pikslene som leses fra et lerret, for å hindre sporing. Da ville
 * høydene blitt feil uten at det syntes, så vi kontrollerer med kjente farger først.
 */
function isCanvasReliable(): boolean {
  if (canvasReliable !== null) return canvasReliable;
  const size = 16;
  const context = getContext(size, size);
  if (!context) return (canvasReliable = false);
  const color = (i: number) => [(i * 7) % 256, (i * 13) % 256, (i * 29) % 256];
  for (let i = 0; i < size * size; i += 1) {
    context.fillStyle = `rgb(${color(i).join(",")})`;
    context.fillRect(i % size, Math.floor(i / size), 1, 1);
  }
  const { data } = context.getImageData(0, 0, size, size);
  canvasReliable = data.every((value, i) =>
    i % 4 === 3 ? value === 255 : value === color(Math.floor(i / 4))[i % 4],
  );
  return canvasReliable;
}

type TileLoader = (url: string, signal: AbortSignal) => Promise<Blob | null>;

const fetchTile: TileLoader = async (url, signal) => {
  const response = await fetch(url, { signal });
  return response.ok ? response.blob() : null;
};

async function fetchTilePixels(
  url: string,
  tileSize: number,
  load: TileLoader,
): Promise<TilePixels | null> {
  if (!isCanvasReliable()) return null;
  const blob = await load(url, AbortSignal.timeout(15_000));
  if (!blob) return null;
  const bitmap = await createImageBitmap(blob, {
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });
  try {
    if (bitmap.width !== tileSize || bitmap.height !== tileSize) return null;
    const context = getContext(tileSize, tileSize);
    if (!context) return null;
    context.drawImage(bitmap, 0, 0);
    return context.getImageData(0, 0, tileSize, tileSize).data;
  } finally {
    bitmap.close();
  }
}

/** Leser pikslene i en kartflis. `null` når flisen ikke kan leses. Mislykkede forsøk huskes ikke. */
export function loadTilePixels(
  url: string,
  tileSize: number,
  load: TileLoader = fetchTile,
): Promise<TilePixels | null> {
  const cached = cache.get(url);
  if (cached) {
    // Sist brukte legges bakerst, så de eldste ryker først.
    cache.delete(url);
    cache.set(url, cached);
    return cached;
  }
  const request = fetchTilePixels(url, tileSize, load)
    .catch(() => null)
    .then((pixels) => {
      if (!pixels) cache.delete(url);
      return pixels;
    });
  cache.set(url, request);
  for (const oldest of cache.keys()) {
    if (cache.size <= MAX_CACHED_TILES) break;
    cache.delete(oldest);
  }
  return request;
}
