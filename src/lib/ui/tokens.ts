/**
 * Designtokens og WCAG 2.2-kontrastberegning for Playground Sogn (Spec 12).
 * Verdiene speiler `@theme` i `src/app/globals.css`.
 */

export const COLOR_TOKENS = {
  ink: "#12242B",
  surface: "#FFFFFF",
  ground: "#F3F6F7",
  fill: "#EDF2F3",
  fillStrong: "#DCE5E8",
  line: "#D9E1E4",
  outline: "#6F838B",
  muted: "#4E626A",
  onInkMuted: "#C9D6DA",
  snowPast: "#2C8FBF",
  snowForecast: "#DDF1FA",
  aspectDanger: "#DC2626",
} as const;

export type ColorTokenName = keyof typeof COLOR_TOKENS;

export const TOKEN_CSS_VARS: Record<ColorTokenName, string> = {
  ink: "--color-ink",
  surface: "--color-surface",
  ground: "--color-ground",
  fill: "--color-fill",
  fillStrong: "--color-fill-strong",
  line: "--color-line",
  outline: "--color-outline",
  muted: "--color-muted",
  onInkMuted: "--color-on-ink-muted",
  snowPast: "--color-snow-past",
  snowForecast: "--color-snow-forecast",
  aspectDanger: "--color-aspect-danger",
};

/**
 * Tekstkrav i Spec 12: 4,5:1 for vanlig tekst, 3,0:1 for ikke-tekstlige kontroller.
 */
export const WCAG_MIN_TEXT_CONTRAST = 4.5;
export const WCAG_MIN_CONTROL_CONTRAST = 3.0;

/**
 * Konverterer 3- eller 6-sifret hex-farge til RGB-kanaler (0–255).
 */
export function parseHexColor(hex: string): readonly [number, number, number] {
  const normalized = hex.trim().replace(/^#/, "");
  const expanded =
    normalized.length === 3
      ? normalized
          .split("")
          .map((ch) => `${ch}${ch}`)
          .join("")
      : normalized;

  if (!/^[0-9a-fA-F]{6}$/.test(expanded)) {
    throw new Error(`Ugyldig hex-farge: "${hex}"`);
  }

  const r = Number.parseInt(expanded.slice(0, 2), 16);
  const g = Number.parseInt(expanded.slice(2, 4), 16);
  const b = Number.parseInt(expanded.slice(4, 6), 16);
  return [r, g, b];
}

function linearizeSrgbChannel(channel255: number): number {
  const srgb = channel255 / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
}

/**
 * Beregner relativ luminans iht. WCAG 2.2 (0 = svart, 1 = hvit).
 */
export function getRelativeLuminance(hex: string): number {
  const [r, g, b] = parseHexColor(hex);
  return (
    0.2126 * linearizeSrgbChannel(r) +
    0.7152 * linearizeSrgbChannel(g) +
    0.0722 * linearizeSrgbChannel(b)
  );
}

/**
 * Beregner kontrastforholdet mellom to hex-farger iht. WCAG 2.2.
 */
export function getContrastRatio(
  foregroundHex: string,
  backgroundHex: string,
): number {
  const l1 = getRelativeLuminance(foregroundHex);
  const l2 = getRelativeLuminance(backgroundHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function meetsContrast(
  foregroundHex: string,
  backgroundHex: string,
  minRatio: number,
): boolean {
  return getContrastRatio(foregroundHex, backgroundHex) >= minRatio;
}

export function formatContrastRatio(ratio: number): string {
  return `${ratio.toFixed(1).replace(".", ",")} : 1`;
}

export interface ContrastRequirement {
  readonly id: string;
  readonly label: string;
  readonly foreground: string;
  readonly background: string;
  readonly minRatio: number;
  readonly category: "text" | "control";
}

export const SPEC_CONTRAST_REQUIREMENTS: readonly ContrastRequirement[] = [
  {
    id: "ink-on-surface",
    label: "Hovedtekst (ink) på hvit flate (surface)",
    foreground: COLOR_TOKENS.ink,
    background: COLOR_TOKENS.surface,
    minRatio: WCAG_MIN_TEXT_CONTRAST,
    category: "text",
  },
  {
    id: "ink-on-ground",
    label: "Hovedtekst (ink) på sidebakgrunn (ground)",
    foreground: COLOR_TOKENS.ink,
    background: COLOR_TOKENS.ground,
    minRatio: WCAG_MIN_TEXT_CONTRAST,
    category: "text",
  },
  {
    id: "ink-on-fill",
    label: "Hovedtekst (ink) på sekundærflate (fill)",
    foreground: COLOR_TOKENS.ink,
    background: COLOR_TOKENS.fill,
    minRatio: WCAG_MIN_TEXT_CONTRAST,
    category: "text",
  },
  {
    id: "ink-on-fill-strong",
    label: "Hovedtekst (ink) på sterk fyllflate (fill-strong)",
    foreground: COLOR_TOKENS.ink,
    background: COLOR_TOKENS.fillStrong,
    minRatio: WCAG_MIN_TEXT_CONTRAST,
    category: "text",
  },
  {
    id: "surface-on-ink",
    label: "Lys tekst (surface) på mørk flate (ink)",
    foreground: COLOR_TOKENS.surface,
    background: COLOR_TOKENS.ink,
    minRatio: WCAG_MIN_TEXT_CONTRAST,
    category: "text",
  },
  {
    id: "on-ink-muted-on-ink",
    label: "Uvalgte temaer (on-ink-muted) på mørk meny (ink)",
    foreground: COLOR_TOKENS.onInkMuted,
    background: COLOR_TOKENS.ink,
    minRatio: WCAG_MIN_TEXT_CONTRAST,
    category: "text",
  },
  {
    id: "muted-on-surface",
    label: "Sekundærtekst (muted) på hvit flate (surface)",
    foreground: COLOR_TOKENS.muted,
    background: COLOR_TOKENS.surface,
    minRatio: WCAG_MIN_TEXT_CONTRAST,
    category: "text",
  },
  {
    id: "muted-on-ground",
    label: "Sekundærtekst (muted) på sidebakgrunn (ground)",
    foreground: COLOR_TOKENS.muted,
    background: COLOR_TOKENS.ground,
    minRatio: WCAG_MIN_TEXT_CONTRAST,
    category: "text",
  },
  {
    id: "muted-on-fill",
    label: "Sekundærtekst (muted) på sekundærflate (fill)",
    foreground: COLOR_TOKENS.muted,
    background: COLOR_TOKENS.fill,
    minRatio: WCAG_MIN_TEXT_CONTRAST,
    category: "text",
  },
  {
    id: "outline-on-surface",
    label: "Kant og av-bryter (outline) på hvit flate (surface)",
    foreground: COLOR_TOKENS.outline,
    background: COLOR_TOKENS.surface,
    minRatio: WCAG_MIN_CONTROL_CONTRAST,
    category: "control",
  },
  {
    id: "outline-on-fill",
    label: "Kant og av-bryter (outline) på sekundærflate (fill)",
    foreground: COLOR_TOKENS.outline,
    background: COLOR_TOKENS.fill,
    minRatio: WCAG_MIN_CONTROL_CONTRAST,
    category: "control",
  },
  {
    id: "snow-past-on-surface",
    label: "Beregnet snødybde-søyle (snow-past) på hvit flate (surface)",
    foreground: COLOR_TOKENS.snowPast,
    background: COLOR_TOKENS.surface,
    minRatio: WCAG_MIN_CONTROL_CONTRAST,
    category: "control",
  },
  {
    id: "snow-past-border-on-forecast",
    label: "Prognosesøyle-kant (snow-past) mot fyll (snow-forecast)",
    foreground: COLOR_TOKENS.snowPast,
    background: COLOR_TOKENS.snowForecast,
    minRatio: WCAG_MIN_CONTROL_CONTRAST,
    category: "control",
  },
  {
    id: "ink-focus-on-surface",
    label: "Fokusramme (ink) på hvit flate (surface)",
    foreground: COLOR_TOKENS.ink,
    background: COLOR_TOKENS.surface,
    minRatio: WCAG_MIN_CONTROL_CONTRAST,
    category: "control",
  },
  {
    id: "surface-focus-on-ink",
    label: "Fokusramme (surface) på mørk flate (ink)",
    foreground: COLOR_TOKENS.surface,
    background: COLOR_TOKENS.ink,
    minRatio: WCAG_MIN_CONTROL_CONTRAST,
    category: "control",
  },
  {
    id: "aspect-danger-on-surface",
    label: "Utsatt himmelretning (aspect-danger) på hvit flate (surface)",
    foreground: COLOR_TOKENS.aspectDanger,
    background: COLOR_TOKENS.surface,
    minRatio: WCAG_MIN_CONTROL_CONTRAST,
    category: "control",
  },
  {
    id: "aspect-danger-on-fill-strong",
    label: "Utsatt himmelretning (aspect-danger) mot ikke-utsatt sektor (fill-strong)",
    foreground: COLOR_TOKENS.aspectDanger,
    background: COLOR_TOKENS.fillStrong,
    minRatio: WCAG_MIN_CONTROL_CONTRAST,
    category: "control",
  },
];

/**
 * Skissens foreslåtte av-bryterfarge (#8C9EA5) er for lys (< 3:1 mot hvit).
 * Beholdt som referanse for regresjonstest i `tests/unit/design-tokens.test.ts`.
 */
export const REJECTED_SKETCH_SWITCH_HEX = "#8C9EA5";
