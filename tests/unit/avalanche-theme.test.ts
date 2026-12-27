import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

describe("AvalancheTheme source contracts (Spec 12, task-022)", () => {
  const files = [
    "src/components/themes/AvalancheTheme.tsx",
    "src/components/avalanche/AspectCompass.tsx",
    "src/components/avalanche/RegobsDetailPanel.tsx",
    "src/hooks/useAvalancheForecast.ts",
  ];

  it("uses design tokens with no sub-12px text, slate-* or sky-* classes", () => {
    for (const relPath of files) {
      const content = fs.readFileSync(path.join(ROOT, relPath), "utf8");
      expect(
        content,
        `${relPath} should not contain sub-12px Tailwind classes`,
      ).not.toMatch(/text-\[(?:9|10|11)px\]/);
      expect(
        content,
        `${relPath} should use design tokens instead of slate-*`,
      ).not.toMatch(/\b(?:bg|text|border|ring|divide|decoration)-slate-/);
      expect(
        content,
        `${relPath} should use design tokens instead of sky-*`,
      ).not.toMatch(/\b(?:bg|text|border|ring|divide|decoration)-sky-/);
    }
  });

  it("preserves Spec 12 and task-022 requirements in AvalancheTheme", () => {
    const theme = fs.readFileSync(
      path.join(ROOT, "src/components/themes/AvalancheTheme.tsx"),
      "utf8",
    );

    // Full mainText without truncation
    expect(theme).not.toContain("line-clamp");
    // Shared DayStrip replaced internal role="tab" day tabs in task-028
    expect(theme).not.toContain('role="tab"');
    expect(theme).toContain("Ikke varslet ennå");
    expect(theme).toContain("Varsom varsler for i dag og to dager frem.");
    // Uses LayerSwitch (real checkbox) and accessible names
    expect(theme).toContain("<LayerSwitch");
    expect(theme).toContain('label="Regobs-observasjoner"');
    // Keeps disclaimer inside AvalancheTheme
    expect(theme).toContain("AVALANCHE_DISCLAIMER");
    // Keeps mobile >= 44px touch targets
    expect(theme).toContain("min-h-11");
    // Keeps inputs at >= 16px on mobile
    expect(theme).toContain("text-base");
    // Keeps emergency warning above DangerBadge
    const emergencyIdx = theme.indexOf("activeDay.emergencyWarning");
    const badgeIdx = theme.indexOf("<DangerBadge");
    expect(emergencyIdx).toBeGreaterThan(-1);
    expect(badgeIdx).toBeGreaterThan(emergencyIdx);
    // Missing-today notice must not repeat "Indre Sogn" or "Se på varsom.no"
    expect(theme).toContain("Varselet for i dag er ikke hentet ennå.");
    expect(theme).toContain("Tendens. Varsom gir ikke skredproblemer for denne dagen ennå.");
    expect(theme).toContain("Varselet kan være utdatert. Hentet kl.");
    expect(theme).toContain("Prøv 7 dager");
    expect(theme).not.toContain("Vis liste (");
  });

  it("keeps Wave 1 task-015 refresh and rollover logic in useAvalancheForecast", () => {
    const hook = fs.readFileSync(
      path.join(ROOT, "src/hooks/useAvalancheForecast.ts"),
      "utf8",
    );
    expect(hook).toContain("useTodayOslo");
    expect(hook).toContain("getForecastFreshness");
    expect(hook).toContain('cache: "no-store"');
    expect(hook).toContain("visibilitychange");
    expect(hook).toContain("30 * 60 * 1000");
    expect(hook).toContain('"online"');
  });

  it("renders exposed sectors in AspectCompass using red aspectDanger token", () => {
    const compass = fs.readFileSync(
      path.join(ROOT, "src/components/avalanche/AspectCompass.tsx"),
      "utf8",
    );
    expect(compass).toContain("COLOR_TOKENS.aspectDanger");
    expect(compass).toContain("COLOR_TOKENS.fillStrong");
    expect(compass).toContain("isExposed ? COLOR_TOKENS.aspectDanger : COLOR_TOKENS.fillStrong");
  });
});
