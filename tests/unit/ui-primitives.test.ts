import { describe, expect, it } from "vitest";
import { DANGER_LEVEL_META } from "@/config/avalanche";
import {
  DANGER_BADGE_SIZES,
  SPEC_ICON_PATHS,
  STATUS_NOTE_TONES,
  getCardClassName,
  getIconA11yProps,
  getIconButtonClassName,
  getLayerSwitchVisualState,
  getSegmentedControlContainerClassName,
  getSegmentedOptionClassName,
  getStatusNoteMeta,
  resolveDangerBadge,
  resolveLayerSwitchA11y,
} from "@/lib/ui/primitives";
import { COLOR_TOKENS } from "@/lib/ui/tokens";
import type { AvalancheDangerLevel } from "@/types/avalanche";

describe("UI primitive helpers", () => {
  it("keeps exact Spec 12 SVG paths and handles decorative vs labeled icons", () => {
    expect(SPEC_ICON_PATHS).toEqual({
      avalanche: "M2.5 20 10 5l4 7 2-3 5.5 11zM10 5l1.5 6-3 3 2.5 6",
      snow: "M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5",
      weather:
        "M7 19h10.5a4 4 0 0 0 .5-8 6 6 0 0 0-11.6-1.5A4.8 4.8 0 0 0 7 19z",
      cameras: "M3 7h4l2-3h6l2 3h4v13H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
      layers: "m12 3 9 5-9 5-9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5",
      location: "M20.5 3.5 3.5 10.5l7 3 3 7z",
    });

    expect(getIconA11yProps()).toEqual({ "aria-hidden": true });
    expect(getIconA11yProps("   ")).toEqual({ "aria-hidden": true });
    expect(getIconA11yProps("Skred")).toEqual({
      role: "img",
      "aria-label": "Skred",
    });
  });

  it("builds IconButton classes with correct sizes, pressed state, and focus ring tone", () => {
    const surfaceNormal = getIconButtonClassName({
      size: 40,
      variant: "surface",
    });
    expect(surfaceNormal).toContain("h-10 w-10");
    expect(surfaceNormal).toContain("ui-focus-ring");
    expect(surfaceNormal).toContain("bg-surface text-ink");

    const surfacePressed = getIconButtonClassName({
      size: 48,
      variant: "surface",
      pressed: true,
    });
    expect(surfacePressed).toContain("h-12 w-12");
    expect(surfacePressed).toContain("bg-ink text-surface");

    const onInk = getIconButtonClassName({ variant: "on-ink" });
    expect(onInk).toContain("ui-focus-ring-on-ink");
    expect(onInk).toContain("text-on-ink-muted");

    const onInkPressed = getIconButtonClassName({
      variant: "on-ink",
      pressed: true,
    });
    expect(onInkPressed).toContain("bg-surface text-ink");
  });

  it("builds SegmentedControl classes with ink selection and touch-friendly heights", () => {
    expect(getSegmentedControlContainerClassName(false)).toContain(
      "inline-flex",
    );
    expect(getSegmentedControlContainerClassName(true)).toContain(
      "flex w-full",
    );

    const selected = getSegmentedOptionClassName({
      selected: true,
      fullWidth: true,
    });
    expect(selected).toContain("bg-ink text-surface");
    expect(selected).toContain("flex-1");
    expect(selected).toContain("min-h-11 lg:min-h-9");

    const unselectedLarge = getSegmentedOptionClassName({
      selected: false,
      size: "lg",
    });
    expect(unselectedLarge).toContain("bg-transparent text-ink");
    expect(unselectedLarge).toContain("min-h-11");
    expect(unselectedLarge).not.toContain("lg:min-h-9");
  });

  it("resolves LayerSwitch accessible names, descriptions, and outline-based off state", () => {
    expect(resolveLayerSwitchA11y({ inputId: "sw-1" })).toEqual({
      ariaLabel: undefined,
      descriptionId: undefined,
      ariaDescribedBy: undefined,
    });

    expect(
      resolveLayerSwitchA11y({
        inputId: "sw-2",
        accessibleName: "  Bratthetskart  ",
        description: "Viser helning 30–50 grader",
      }),
    ).toEqual({
      ariaLabel: "Bratthetskart",
      descriptionId: "sw-2-description",
      ariaDescribedBy: "sw-2-description",
    });

    expect(
      resolveLayerSwitchA11y({
        inputId: "sw-3",
        accessibleName: "   ",
        description: "   ",
      }),
    ).toEqual({
      ariaLabel: undefined,
      descriptionId: undefined,
      ariaDescribedBy: undefined,
    });

    const off = getLayerSwitchVisualState(false, false);
    expect(off.trackClassName).toContain("border-outline");
    expect(off.thumbClassName).toContain("bg-outline");
    expect(off.thumbClassName).toContain("translate-x-0");

    const on = getLayerSwitchVisualState(true, false);
    expect(on.trackClassName).toContain("bg-ink");
    expect(on.thumbClassName).toContain("bg-surface");
    expect(on.thumbClassName).toContain("translate-x-5");

    const disabledOff = getLayerSwitchVisualState(false, true);
    expect(disabledOff.rowClassName).toContain("cursor-not-allowed");
    expect(disabledOff.trackClassName).not.toContain("group-hover:");
  });

  it("resolves DangerBadge labels, empty state, sizes, and Spec 12 foreground colors", () => {
    expect(DANGER_BADGE_SIZES).toEqual([26, 30, 48, 64]);

    const emptyNull = resolveDangerBadge({ level: null, size: 30 });
    expect(emptyNull.text).toBe("–");
    expect(emptyNull.isEmpty).toBe(true);
    expect(emptyNull.ariaLabel).toBe("Faregrad ikke tilgjengelig");
    expect(emptyNull.backgroundColor).toBe(COLOR_TOKENS.fillStrong);
    expect(emptyNull.color).toBe(COLOR_TOKENS.ink);
    expect(emptyNull.className).toContain("h-[30px] w-[30px]");

    const emptyUndef = resolveDangerBadge({ level: undefined, size: 26 });
    expect(emptyUndef.text).toBe("–");
    expect(emptyUndef.isEmpty).toBe(true);
    expect(emptyUndef.className).toContain("h-[26px] w-[26px]");

    const level0 = resolveDangerBadge({
      level: 0,
      levelLabel: DANGER_LEVEL_META[0].label,
      bgHex: DANGER_LEVEL_META[0].bgHex,
      size: 48,
    });
    expect(level0.text).toBe("0");
    expect(level0.isEmpty).toBe(true);
    expect(level0.ariaLabel).toBe("Faregrad 0: Ikke vurdert");
    expect(level0.backgroundColor).toBe(COLOR_TOKENS.fillStrong);
    expect(level0.color).toBe(COLOR_TOKENS.ink);

    const levels: readonly AvalancheDangerLevel[] = [1, 2, 3, 4, 5];
    for (const level of levels) {
      const meta = DANGER_LEVEL_META[level];
      const badge = resolveDangerBadge({
        level,
        levelLabel: meta.label,
        bgHex: meta.bgHex,
        size: 64,
      });
      expect(badge.text).toBe(String(level));
      expect(badge.isEmpty).toBe(false);
      expect(badge.ariaLabel).toBe(`Faregrad ${level}: ${meta.label}`);
      expect(badge.backgroundColor).toBe(meta.bgHex);
      expect(badge.color).toBe(
        level <= 3 ? COLOR_TOKENS.ink : COLOR_TOKENS.surface,
      );
      expect(badge.className).toContain("h-16 w-16");
    }

    expect(
      resolveDangerBadge({
        level: 3,
        levelLabel: DANGER_LEVEL_META[3].label,
        bgHex: DANGER_LEVEL_META[3].bgHex,
      }).ariaLabel,
    ).toBe("Faregrad 3: Betydelig");
  });

  it("maps every StatusNote tone to its ARIA role and default action label", () => {
    expect(STATUS_NOTE_TONES).toEqual([
      "loading",
      "error",
      "stale",
      "empty",
      "unconfigured",
    ]);

    expect(getStatusNoteMeta("loading")).toEqual({
      role: "status",
      ariaLive: "polite",
      ariaBusy: true,
      icon: null,
    });
    expect(getStatusNoteMeta("error")).toEqual({
      role: "alert",
      icon: "alert",
      defaultActionLabel: "Prøv igjen",
    });
    expect(getStatusNoteMeta("stale")).toEqual({
      role: "status",
      ariaLive: "polite",
      icon: "clock",
    });
    expect(getStatusNoteMeta("empty")).toEqual({ icon: "info" });
    expect(getStatusNoteMeta("unconfigured")).toEqual({ icon: "info" });
  });

  it("builds Card class names across variants and paddings", () => {
    expect(getCardClassName("panel", "md")).toBe(
      "bg-surface text-ink rounded-card border border-line p-4",
    );
    expect(getCardClassName("floating", "lg", "max-w-md")).toBe(
      "bg-surface text-ink rounded-card shadow-map-card p-5 max-w-md",
    );
    expect(getCardClassName("subtle", "none")).toBe(
      "bg-fill text-ink rounded-control",
    );
  });
});
