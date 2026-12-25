import { describe, expect, it } from "vitest";
import { MemoryCache } from "@/lib/cache";

describe("MemoryCache", () => {
  it("returns null for missing keys", () => {
    const cache = new MemoryCache<string>();
    expect(cache.get("missing")).toBeNull();
  });

  it("returns fresh value before TTL expires and stale value after", () => {
    const cache = new MemoryCache<number>();
    cache.set("temp", -4.2, 60_000, 1_000);

    expect(cache.get("temp", 30_000)).toEqual({
      value: -4.2,
      stale: false,
      storedAt: 1_000,
    });

    expect(cache.get("temp", 61_001)).toEqual({
      value: -4.2,
      stale: true,
      storedAt: 1_000,
    });
  });

  it("clears entries cleanly", () => {
    const cache = new MemoryCache<string>();
    cache.set("a", "one", 10_000, 0);
    cache.delete("a");
    expect(cache.get("a")).toBeNull();
    cache.set("b", "two", 10_000, 0);
    cache.clear();
    expect(cache.size).toBe(0);
    expect(cache.get("b")).toBeNull();
  });

  it("evicts least recently used entry when maxEntries is exceeded", () => {
    const cache = new MemoryCache<string>(2);
    cache.set("first", "1", 60_000, 1_000);
    cache.set("second", "2", 60_000, 1_000);
    expect(cache.size).toBe(2);

    // Promote "first" so "second" becomes least recently used.
    expect(cache.get("first", 2_000)?.value).toBe("1");

    cache.set("third", "3", 60_000, 3_000);
    expect(cache.size).toBe(2);
    expect(cache.get("second", 3_000)).toBeNull();
    expect(cache.get("first", 3_000)?.value).toBe("1");
    expect(cache.get("third", 3_000)?.value).toBe("3");
  });

  it("refreshes an existing key without exceeding maxEntries or evicting siblings", () => {
    const cache = new MemoryCache<string>(2);
    cache.set("a", "old", 60_000, 1_000);
    cache.set("b", "keep", 60_000, 1_000);
    cache.set("a", "new", 60_000, 2_000);
    expect(cache.size).toBe(2);
    expect(cache.get("a", 2_000)?.value).toBe("new");
    expect(cache.get("b", 2_000)?.value).toBe("keep");

    // Reading "a" promoted "a", then reading "b" promoted "b",
    // so adding "c" evicts "a".
    cache.set("c", "added", 60_000, 3_000);
    expect(cache.get("a", 3_000)).toBeNull();
    expect(cache.get("b", 3_000)?.value).toBe("keep");
    expect(cache.get("c", 3_000)?.value).toBe("added");
  });

  it("retains stale entries within maxEntries until evicted", () => {
    const cache = new MemoryCache<string>(2);
    cache.set("old", "stale-val", 1_000, 0);
    expect(cache.get("old", 5_000)).toEqual({
      value: "stale-val",
      stale: true,
      storedAt: 0,
    });
    cache.set("fresh1", "1", 60_000, 5_000);
    cache.set("fresh2", "2", 60_000, 5_000);
    expect(cache.get("old", 5_000)).toBeNull();
  });

  it("rejects non-positive or non-integer maxEntries", () => {
    expect(() => new MemoryCache<string>(0)).toThrow(RangeError);
    expect(() => new MemoryCache<string>(-3)).toThrow(RangeError);
    expect(() => new MemoryCache<string>(1.5)).toThrow(RangeError);
    expect(() => new MemoryCache<string>(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});
