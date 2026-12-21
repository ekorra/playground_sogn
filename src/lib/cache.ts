interface CacheEntry<T> {
  readonly value: T;
  readonly expiresAt: number;
  readonly storedAt: number;
}

/**
 * Enkel in-memory TTL-cache for server-side proxy mot offentlige API-er.
 * Holder også på utløpte verdier for stale-fallback når oppstrøms API feiler.
 */
export class MemoryCache<T> {
  private readonly store = new Map<string, CacheEntry<T>>();

  get(key: string, now: number = Date.now()): { value: T; stale: boolean; storedAt: number } | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    return {
      value: entry.value,
      stale: now > entry.expiresAt,
      storedAt: entry.storedAt,
    };
  }

  set(key: string, value: T, ttlMs: number, now: number = Date.now()): void {
    this.store.set(key, {
      value,
      storedAt: now,
      expiresAt: now + ttlMs,
    });
  }

  delete(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }
}
