interface CacheEntry<T> {
  readonly value: T;
  readonly expiresAt: number;
  readonly storedAt: number;
}

/**
 * Enkel in-memory TTL-cache for server-side proxy mot offentlige API-er.
 * Holder også på utløpte verdier for stale-fallback når oppstrøms API feiler.
 * Når `maxEntries` er angitt brukes LRU-utkastelse (eldste/minst brukte nøkkel fjernes først).
 */
export class MemoryCache<T> {
  private readonly store = new Map<string, CacheEntry<T>>();
  private readonly maxEntries: number | undefined;

  constructor(maxEntries?: number) {
    if (maxEntries !== undefined) {
      if (!Number.isInteger(maxEntries) || maxEntries < 1) {
        throw new RangeError("maxEntries må være et positivt heltall.");
      }
      this.maxEntries = maxEntries;
    } else {
      this.maxEntries = undefined;
    }
  }

  get size(): number {
    return this.store.size;
  }

  get(key: string, now: number = Date.now()): { value: T; stale: boolean; storedAt: number } | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (this.maxEntries !== undefined) {
      // Oppdater LRU-rekkefølge ved lesing (sist brukte nøkkel bakerst i Map).
      this.store.delete(key);
      this.store.set(key, entry);
    }
    return {
      value: entry.value,
      stale: now > entry.expiresAt,
      storedAt: entry.storedAt,
    };
  }

  set(key: string, value: T, ttlMs: number, now: number = Date.now()): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    }
    this.store.set(key, {
      value,
      storedAt: now,
      expiresAt: now + ttlMs,
    });
    if (this.maxEntries !== undefined) {
      while (this.store.size > this.maxEntries) {
        const oldestKey = this.store.keys().next().value;
        if (oldestKey === undefined) break;
        this.store.delete(oldestKey);
      }
    }
  }

  delete(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }
}
