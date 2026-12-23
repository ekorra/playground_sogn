import { MemoryCache } from "@/lib/cache";

export const NVE_RUNOUT_TILE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHED_TILES = 500;

/**
 * Delt in-memory cache for proxyede NVE KAST utløpsfliser med enkel størrelsesbegrensning.
 */
export const nveRunoutTileCache = new MemoryCache<Uint8Array>();
const insertionOrder: string[] = [];

export function getCachedRunoutTile(
  key: string,
): { value: Uint8Array; stale: boolean; storedAt: number } | null {
  return nveRunoutTileCache.get(key);
}

export function setCachedRunoutTile(key: string, data: Uint8Array): void {
  const existing = insertionOrder.indexOf(key);
  if (existing !== -1) {
    insertionOrder.splice(existing, 1);
  }
  insertionOrder.push(key);
  nveRunoutTileCache.set(key, data, NVE_RUNOUT_TILE_TTL_MS);

  while (insertionOrder.length > MAX_CACHED_TILES) {
    const oldest = insertionOrder.shift();
    if (oldest) {
      nveRunoutTileCache.delete(oldest);
    }
  }
}

export function clearRunoutTileCache(): void {
  nveRunoutTileCache.clear();
  insertionOrder.length = 0;
}
