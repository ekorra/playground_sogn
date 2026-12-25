import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DANGER_LEVEL_META } from "@/config/avalanche";
import {
  COLOR_TOKENS,
  REJECTED_SKETCH_SWITCH_HEX,
  SPEC_CONTRAST_REQUIREMENTS,
  TOKEN_CSS_VARS,
  WCAG_MIN_CONTROL_CONTRAST,
  WCAG_MIN_TEXT_CONTRAST,
  formatContrastRatio,
  getContrastRatio,
  getRelativeLuminance,
  meetsContrast,
  parseHexColor,
  type ColorTokenName,
} from "@/lib/ui/tokens";
import type { AvalancheDangerLevel } from "@/types/avalanche";

const ROOT = process.cwd();

describe("design tokens and WCAG contrast", () => {
  it("parses valid hex colors and rejects invalid input", () => {
    expect(parseHexColor("#FFFFFF")).toEqual([255, 255, 255]);
    expect(parseHexColor("#fff")).toEqual([255, 255, 255]);
    expect(parseHexColor("12242b")).toEqual([18, 36, 43]);
    expect(() => parseHexColor("#12345")).toThrow();
    expect(() => parseHexColor("not-a-color")).toThrow();
  });

  it("computes relative luminance and contrast ratio accurately", () => {
    expect(getRelativeLuminance("#000000")).toBe(0);
    expect(getRelativeLuminance("#FFFFFF")).toBe(1);
    expect(getContrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(getContrastRatio("#FFFFFF", "#FFFFFF")).toBeCloseTo(1, 5);
    expect(formatContrastRatio(getContrastRatio("#12242B", "#FFFFFF"))).toBe(
      "16,0 : 1",
    );
  });

  it("mirrors every COLOR_TOKENS entry in src/app/globals.css @theme", () => {
    const css = fs.readFileSync(path.join(ROOT, "src/app/globals.css"), "utf8");
    const themeBlockMatch = css.match(/@theme\s*\{([\s\S]*?)\}/);
    expect(themeBlockMatch).not.toBeNull();
    const themeBlock = themeBlockMatch?.[1] ?? "";

    for (const key of Object.keys(COLOR_TOKENS) as ColorTokenName[]) {
      const cssVar = TOKEN_CSS_VARS[key];
      const expectedHex = COLOR_TOKENS[key].toLowerCase();
      const pattern = new RegExp(`${cssVar}:\\s*${expectedHex}\\s*;`, "i");
      expect(pattern.test(themeBlock)).toBe(true);
    }

    // Skissens av-bryterfarge (#8C9EA5) skal aldri brukes i globals.css.
    expect(css.toLowerCase()).not.toContain(
      REJECTED_SKETCH_SWITCH_HEX.toLowerCase(),
    );
  });

  it("passes WCAG 2.2 contrast for every Spec 12 text (>= 4.5:1) and control (>= 3.0:1) pair", () => {
    expect(SPEC_CONTRAST_REQUIREMENTS.length).toBeGreaterThanOrEqual(10);

    for (const req of SPEC_CONTRAST_REQUIREMENTS) {
      const ratio = getContrastRatio(req.foreground, req.background);
      expect(
        meetsContrast(req.foreground, req.background, req.minRatio),
        `${req.id} (${req.label}): ${ratio.toFixed(2)}:1 < ${req.minRatio}:1`,
      ).toBe(true);
    }

    // Verifiser at skissefargen #8C9EA5 faktisk bryter 3:1-kravet mot hvit.
    expect(
      getContrastRatio(REJECTED_SKETCH_SWITCH_HEX, COLOR_TOKENS.surface),
    ).toBeLessThan(WCAG_MIN_CONTROL_CONTRAST);
  });

  it("passes WCAG 4.5:1 for all DANGER_LEVEL_META badges using Spec 12 foreground rules", () => {
    const levels: readonly AvalancheDangerLevel[] = [1, 2, 3, 4, 5];

    for (const level of levels) {
      const meta = DANGER_LEVEL_META[level];
      const fg = level <= 3 ? COLOR_TOKENS.ink : COLOR_TOKENS.surface;
      const ratio = getContrastRatio(fg, meta.bgHex);
      expect(
        ratio,
        `Danger level ${level} (${meta.label}): ${ratio.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(WCAG_MIN_TEXT_CONTRAST);
    }

    // Faregrad 0 / tom tilstand bruker fill-strong + ink i DangerBadge.
    expect(
      getContrastRatio(COLOR_TOKENS.ink, COLOR_TOKENS.fillStrong),
    ).toBeGreaterThanOrEqual(WCAG_MIN_TEXT_CONTRAST);
    // Eksisterende DANGER_LEVEL_META[0] har også >= 4.5:1.
    expect(
      getContrastRatio(
        DANGER_LEVEL_META[0].textHex,
        DANGER_LEVEL_META[0].bgHex,
      ),
    ).toBeGreaterThanOrEqual(WCAG_MIN_TEXT_CONTRAST);
  });

  it("keeps /dev/ui dynamically guarded by APP_ENV=production in page and Cloud Run deploy workflow", () => {
    const devUiPage = fs.readFileSync(
      path.join(ROOT, "src/app/dev/ui/page.tsx"),
      "utf8",
    );
    expect(devUiPage).toContain('export const dynamic = "force-dynamic"');
    expect(devUiPage).toContain('process.env.APP_ENV === "production"');
    expect(devUiPage).toContain("notFound()");

    const deployWorkflow = fs.readFileSync(
      path.join(ROOT, ".github/workflows/deploy-cloud-run.yml"),
      "utf8",
    );
    expect(deployWorkflow).toMatch(/^\s*APP_ENV=production\s*$/m);
  });

  it("loads Schibsted Grotesk via next/font/google while preserving dark body colors for task-020", () => {
    const layout = fs.readFileSync(
      path.join(ROOT, "src/app/layout.tsx"),
      "utf8",
    );
    expect(layout).toContain("Schibsted_Grotesk");
    expect(layout).toContain('from "next/font/google"');
    expect(layout).toContain("bg-slate-950 text-slate-100");
  });

  it("keeps LayerSwitch backed by a real checkbox input without role=switch", () => {
    const layerSwitch = fs.readFileSync(
      path.join(ROOT, "src/components/ui/LayerSwitch.tsx"),
      "utf8",
    );
    const codeOnly = layerSwitch
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*$/gm, "");
    expect(codeOnly).toContain('type="checkbox"');
    expect(codeOnly).not.toMatch(/\brole\s*=\s*["']switch["']/);
  });
});
