import { describe, expect, it } from "vitest";
import { detectSoftwareRendering } from "@/hooks/useSoftwareRendering";

type Attributes = { failIfMajorPerformanceCaveat: boolean };

const canvas = (supports: (attributes: Attributes) => boolean) => () => ({
  getContext: ((_type: string, attributes: Attributes) =>
    supports(attributes)
      ? { getExtension: () => null }
      : null) as unknown as HTMLCanvasElement["getContext"],
});

describe("detectSoftwareRendering", () => {
  it("er bare sann når WebGL finnes uten grafikkort", () => {
    expect(detectSoftwareRendering(canvas(() => true))).toBe(false);
    expect(
      detectSoftwareRendering(canvas((a) => !a.failIfMajorPerformanceCaveat)),
    ).toBe(true);
    expect(detectSoftwareRendering(canvas(() => false))).toBe(false);
  });
});
