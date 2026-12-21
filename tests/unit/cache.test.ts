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
  });
});
