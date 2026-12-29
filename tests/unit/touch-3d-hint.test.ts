import { describe, expect, it } from "vitest";
import { claimTouch3DHint } from "@/hooks/useTouch3DHint";

describe("claimTouch3DHint", () => {
  it("gir hintet bare én gang", () => {
    const saved = new Map<string, string>();
    const storage = {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => void saved.set(key, value),
    };
    expect(claimTouch3DHint(storage)).toBe(true);
    expect(claimTouch3DHint(storage)).toBe(false);
  });

  it("viser ikke hintet når lagring er blokkert", () => {
    const blocked = {
      getItem: () => null,
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(claimTouch3DHint(blocked)).toBe(false);
  });
});
