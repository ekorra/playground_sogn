import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  SNOW_BARS_MAX_BUTTONS,
  buildSnowBarAriaLabel,
  computeSnowBarLayout,
  evaluateSnowAutoEnable,
  formatNorwegianWeekdayDate,
  formatSnowCm,
  formatSnowCoord,
  formatSnowDeltaCm,
  getNextSnowBarIndex,
  getSnowPeriodKind,
  isAllZeroSnowPeriod,
  resolveActiveSnowBarIndex,
} from "@/lib/snow/snow-ui";
import type { SnowDailyPoint } from "@/types/snow";

const ROOT = process.cwd();

function makeDay(
  date: string,
  snowDepthCm: number | null,
  freshSnowCm: number | null,
  isForecast = false,
): SnowDailyPoint {
  return { date, snowDepthCm, freshSnowCm, isForecast };
}

describe("snow-ui formatting and labels", () => {
  it("formats cm values with Norwegian comma and never turns null into zero", () => {
    expect(formatSnowCm(null)).toBe("—");
    expect(formatSnowCm(Number.NaN)).toBe("—");
    expect(formatSnowCm(0)).toBe("0 cm");
    expect(formatSnowCm(-0.04)).toBe("0 cm");
    expect(formatSnowCm(88)).toBe("88 cm");
    expect(formatSnowCm(88.5)).toBe("88,5 cm");
    expect(formatSnowCm(88, { decimals: 1 })).toBe("88,0 cm");
    expect(formatSnowCm(88.5, { unit: false })).toBe("88,5");
  });

  it("formats snow depth deltas with plus sign and true minus sign", () => {
    expect(formatSnowDeltaCm(null)).toBe("—");
    expect(formatSnowDeltaCm(12)).toBe("+12 cm");
    expect(formatSnowDeltaCm(12, { decimals: 1 })).toBe("+12,0 cm");
    expect(formatSnowDeltaCm(-4.5)).toBe("−4,5 cm");
    expect(formatSnowDeltaCm(-0.04)).toBe("0 cm");
    expect(formatSnowDeltaCm(0)).toBe("0 cm");
  });

  it("formats coordinates with Norwegian comma and cardinal direction", () => {
    expect(formatSnowCoord(61.29176, "N", "S")).toBe("61,292°N");
    expect(formatSnowCoord(6.9646, "Ø", "V")).toBe("6,965°Ø");
  });

  it("builds accessible Norwegian button labels matching Spec/task-023", () => {
    expect(formatNorwegianWeekdayDate("2026-12-27")).toBe("søndag 27. desember");
    expect(buildSnowBarAriaLabel(makeDay("2026-12-27", 88, 22, true))).toBe(
      "søndag 27. desember, 88 cm, 22 cm nysnø, prognose",
    );
    expect(buildSnowBarAriaLabel(makeDay("2026-12-25", 66, 4.5, false))).toBe(
      "fredag 25. desember, 66 cm, 4,5 cm nysnø, beregnet",
    );
    expect(buildSnowBarAriaLabel(makeDay("2026-12-26", null, null, false))).toBe(
      "lørdag 26. desember, snødybde mangler, nysnø mangler, beregnet",
    );
  });
});

describe("SnowBars layout and keyboard navigation helpers", () => {
  it("scales heights from 0 to max value, distinguishes missing from zero, and handles fresh-snow-only days", () => {
    const daily: SnowDailyPoint[] = [
      makeDay("2026-12-23", 0, 0, false),
      makeDay("2026-12-24", null, null, false),
      makeDay("2026-12-25", 50, 10, false),
      makeDay("2026-12-26", 100, 25, true),
      makeDay("2026-12-27", 0, 10, true),
    ];

    const layout = computeSnowBarLayout(daily);
    expect(layout.scaleMax).toBe(100);
    expect(layout.maxDepthCm).toBe(100);
    expect(layout.maxFreshCm).toBe(25);
    expect(layout.maxLabel).toBe("100 cm");
    expect(layout.useSliderFallback).toBe(false);
    expect(layout.periodKind).toBe("mixed");
    expect(layout.allZero).toBe(false);
    expect(layout.hasMissingDepth).toBe(true);

    expect(layout.bars[0].isZeroDepth).toBe(true);
    expect(layout.bars[0].isMissing).toBe(false);
    expect(layout.bars[0].heightPercent).toBe(0);

    expect(layout.bars[1].isMissing).toBe(true);
    expect(layout.bars[1].isZeroDepth).toBe(false);
    expect(layout.bars[1].heightPercent).toBe(0);

    expect(layout.bars[2].heightPercent).toBe(50);
    expect(layout.bars[2].freshHeightPercent).toBe(10);
    expect(layout.bars[2].isForecast).toBe(false);

    expect(layout.bars[3].heightPercent).toBe(100);
    expect(layout.bars[3].freshHeightPercent).toBe(25);
    expect(layout.bars[3].isForecast).toBe(true);

    expect(layout.bars[4].heightPercent).toBe(0);
    expect(layout.bars[4].freshHeightPercent).toBe(10);
  });

  it("handles all-zero and all-missing periods without inventing fake bars", () => {
    const allZero = [
      makeDay("2026-07-01", 0, 0, false),
      makeDay("2026-07-02", 0, 0, true),
    ];
    expect(isAllZeroSnowPeriod(allZero)).toBe(true);
    const zeroLayout = computeSnowBarLayout(allZero);
    expect(zeroLayout.allZero).toBe(true);
    expect(zeroLayout.maxLabel).toBe("0 cm");
    expect(zeroLayout.bars.every((b) => !b.isMissing && b.heightPercent === 0)).toBe(
      true,
    );

    const allMissing = [
      makeDay("2026-07-01", null, null, false),
      makeDay("2026-07-02", null, null, true),
    ];
    expect(isAllZeroSnowPeriod(allMissing)).toBe(false);
    const missingLayout = computeSnowBarLayout(allMissing);
    expect(missingLayout.maxLabel).toBe("—");
    expect(missingLayout.bars.every((b) => b.isMissing)).toBe(true);
  });

  it("switches to slider fallback only when period exceeds 40 days", () => {
    const makeSeries = (count: number) =>
      Array.from({ length: count }, (_, idx) =>
        makeDay(`2026-11-${String((idx % 28) + 1).padStart(2, "0")}`, idx, 0, false),
      );

    expect(SNOW_BARS_MAX_BUTTONS).toBe(40);
    expect(computeSnowBarLayout(makeSeries(40)).useSliderFallback).toBe(false);
    expect(computeSnowBarLayout(makeSeries(41)).useSliderFallback).toBe(true);
    expect(getSnowPeriodKind([])).toBe("empty");
    expect(getSnowPeriodKind([makeDay("2026-12-20", 10, 0, false)])).toBe("past-only");
    expect(getSnowPeriodKind([makeDay("2026-12-28", 10, 0, true)])).toBe("forecast-only");
  });

  it("supports roving tabindex index resolution and arrow/Home/End navigation", () => {
    const daily = [
      makeDay("2026-12-24", 10, 0, false),
      makeDay("2026-12-25", 20, 5, false),
      makeDay("2026-12-26", 30, 10, true),
    ];

    expect(resolveActiveSnowBarIndex([], "2026-12-25")).toBe(0);
    expect(resolveActiveSnowBarIndex(daily, "2026-12-25")).toBe(1);
    expect(resolveActiveSnowBarIndex(daily, "2026-12-30")).toBe(2);

    expect(getNextSnowBarIndex(0, "ArrowLeft", 3)).toBe(0);
    expect(getNextSnowBarIndex(1, "ArrowLeft", 3)).toBe(0);
    expect(getNextSnowBarIndex(1, "ArrowRight", 3)).toBe(2);
    expect(getNextSnowBarIndex(2, "ArrowRight", 3)).toBe(2);
    expect(getNextSnowBarIndex(2, "Home", 3)).toBe(0);
    expect(getNextSnowBarIndex(0, "End", 3)).toBe(2);
    expect(getNextSnowBarIndex(1, "Enter", 3)).toBeNull();
    expect(getNextSnowBarIndex(0, "ArrowRight", 0)).toBeNull();
  });
});

describe("evaluateSnowAutoEnable", () => {
  it("auto-enables snow on first UI visit to Snø from default theme", () => {
    const initial = evaluateSnowAutoEnable({
      event: "initial-url",
      nextTheme: "avalanche",
      snowEnabled: false,
      alreadyHandled: false,
    });
    expect(initial).toEqual({ shouldEnable: false, nextHandled: false });

    const toWeather = evaluateSnowAutoEnable({
      event: "theme-change",
      nextTheme: "weather",
      snowEnabled: false,
      alreadyHandled: initial.nextHandled,
    });
    expect(toWeather).toEqual({ shouldEnable: false, nextHandled: false });

    const firstSnowVisit = evaluateSnowAutoEnable({
      event: "theme-change",
      nextTheme: "snow",
      snowEnabled: false,
      alreadyHandled: toWeather.nextHandled,
    });
    expect(firstSnowVisit).toEqual({ shouldEnable: true, nextHandled: true });
  });

  it("never re-enables snow after the user explicitly turns it off", () => {
    const afterOff = evaluateSnowAutoEnable({
      event: "user-toggle-off",
      nextTheme: "snow",
      snowEnabled: false,
      alreadyHandled: true,
    });
    expect(afterOff).toEqual({ shouldEnable: false, nextHandled: true });

    const revisitSnow = evaluateSnowAutoEnable({
      event: "theme-change",
      nextTheme: "snow",
      snowEnabled: false,
      alreadyHandled: afterOff.nextHandled,
    });
    expect(revisitSnow).toEqual({ shouldEnable: false, nextHandled: true });
  });

  it("respects URL opening tema=sno without snow in layers and does not override on revisit", () => {
    const urlLoad = evaluateSnowAutoEnable({
      event: "initial-url",
      nextTheme: "snow",
      snowEnabled: false,
      alreadyHandled: false,
    });
    expect(urlLoad).toEqual({ shouldEnable: false, nextHandled: true });

    const revisit = evaluateSnowAutoEnable({
      event: "theme-change",
      nextTheme: "snow",
      snowEnabled: false,
      alreadyHandled: urlLoad.nextHandled,
    });
    expect(revisit).toEqual({ shouldEnable: false, nextHandled: true });
  });

  it("handles initial URLs that already enable snow", () => {
    expect(
      evaluateSnowAutoEnable({
        event: "initial-url",
        nextTheme: "avalanche",
        snowEnabled: true,
        alreadyHandled: false,
      }),
    ).toEqual({ shouldEnable: false, nextHandled: true });

    expect(
      evaluateSnowAutoEnable({
        event: "theme-change",
        nextTheme: "snow",
        snowEnabled: true,
        alreadyHandled: false,
      }),
    ).toEqual({ shouldEnable: false, nextHandled: true });
  });
});

describe("Snow theme design-token and wording contracts", () => {
  it("uses design tokens, >=12px text, real checkboxes, iOS-safe date inputs, and says beregnet instead of målt", () => {
    const filesToCheck = [
      "src/lib/snow/snow-ui.ts",
      "src/hooks/useSnowAutoEnable.ts",
      "src/components/ui/SnowBars.tsx",
      "src/components/snow/SnowDailyTable.tsx",
      "src/components/snow/SnowPointDetailPanel.tsx",
      "src/components/themes/SnowTheme.tsx",
    ];

    for (const relPath of filesToCheck) {
      const content = fs.readFileSync(path.join(ROOT, relPath), "utf8");
      expect(content, `${relPath} must not contain sub-12px classes`).not.toMatch(
        /text-\[(?:9|10|11)px\]/,
      );
      expect(content, `${relPath} must not use slate-*`).not.toMatch(
        /\b(?:bg|text|border|ring|divide|decoration)-slate-/,
      );
      expect(content, `${relPath} must not use sky-*`).not.toMatch(
        /\b(?:bg|text|border|ring|divide|decoration)-sky-/,
      );
      expect(content, `${relPath} must not use role="switch"`).not.toMatch(
        /role\s*=\s*["']switch["']/,
      );
      expect(content, `${relPath} must say beregnet, never målt`).not.toMatch(
        /\bmålt\b/i,
      );
    }

    const snowThemeSource = fs.readFileSync(
      path.join(ROOT, "src/components/themes/SnowTheme.tsx"),
      "utf8",
    );
    expect(snowThemeSource).toContain("Beregnet for ruter på 1 × 1 km.");
    expect(snowThemeSource).toMatch(/text-base\s+text-ink\s+lg:min-h-9\s+lg:text-xs/);
  });
});
