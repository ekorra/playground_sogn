import { describe, expect, it } from "vitest";
import { DEFAULT_SUPPORT_URL, buildAboutConfig, sanitizeExternalHttpsUrl } from "@/config/about";

describe("about configuration (Spec 19)", () => {
  it("accepts only valid https URLs and rejects http/javascript/invalid values", () => {
    expect(sanitizeExternalHttpsUrl("https://github.com/ekorra/playground_sogn/issues")).toBe(
      "https://github.com/ekorra/playground_sogn/issues",
    );
    expect(sanitizeExternalHttpsUrl("  https://buymeacoffee.com/example  ")).toBe(
      "https://buymeacoffee.com/example",
    );
    expect(sanitizeExternalHttpsUrl("http://example.com")).toBeNull();
    expect(sanitizeExternalHttpsUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeExternalHttpsUrl("not-a-url")).toBeNull();
    expect(sanitizeExternalHttpsUrl("")).toBeNull();
    expect(sanitizeExternalHttpsUrl(undefined)).toBeNull();
  });

  it("uses the default support link and hides feedback when env vars are unset", () => {
    expect(buildAboutConfig({})).toEqual({
      appName: "Playground Sogn",
      tagline: "Kart, skredvarsel, snø, vær og webkameraer for Sogn.",
      feedbackUrl: null,
      supportUrl: DEFAULT_SUPPORT_URL,
    });
    expect(DEFAULT_SUPPORT_URL).toBe("https://buymeacoffee.com/ekorra");
  });

  it("hides the support link when the env value is empty or invalid", () => {
    expect(buildAboutConfig({ NEXT_PUBLIC_SUPPORT_URL: "" }).supportUrl).toBeNull();
    expect(
      buildAboutConfig({ NEXT_PUBLIC_SUPPORT_URL: "http://example.com" }).supportUrl,
    ).toBeNull();
  });

  it("populates feedback and support URLs when valid https values are provided", () => {
    expect(
      buildAboutConfig({
        NEXT_PUBLIC_FEEDBACK_URL: "https://example.com/feedback",
        NEXT_PUBLIC_SUPPORT_URL: "https://example.com/coffee",
      }),
    ).toEqual({
      appName: "Playground Sogn",
      tagline: "Kart, skredvarsel, snø, vær og webkameraer for Sogn.",
      feedbackUrl: "https://example.com/feedback",
      supportUrl: "https://example.com/coffee",
    });
  });
});
