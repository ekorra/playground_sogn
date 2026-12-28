/**
 * Rene hjelpefunksjoner (klasser, tilgjengelige navn og tilstander) for
 * UI-primitivene i `src/components/ui/`. Uten React-avhengighet slik at
 * oppførselen kan enhetstestes direkte i Vitest (Node-miljø).
 */

import { COLOR_TOKENS } from "./tokens";

export function joinClasses(
  ...parts: readonly (string | false | null | undefined)[]
): string {
  return parts
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(" ");
}

/* -------------------------------------------------------------------------- */
/* Icon                                                                       */
/* -------------------------------------------------------------------------- */

export const SPEC_ICON_PATHS = {
  avalanche: "M2.5 20 10 5l4 7 2-3 5.5 11zM10 5l1.5 6-3 3 2.5 6",
  snow: "M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5",
  weather: "M7 19h10.5a4 4 0 0 0 .5-8 6 6 0 0 0-11.6-1.5A4.8 4.8 0 0 0 7 19z",
  cameras: "M3 7h4l2-3h6l2 3h4v13H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  layers: "m12 3 9 5-9 5-9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5",
  location: "M20.5 3.5 3.5 10.5l7 3 3 7z",
} as const;

export const EXTRA_ICON_PATHS = {
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  close: "M6 6l12 12M18 6 6 18",
  "chevron-left": "m15 6-6 6 6 6",
  "chevron-down": "m6 9 6 6 6-6",
  check: "m5 12.5 4.5 4.5L19 7.5",
  alert:
    "M12 9v4M12 16.5v.01M10.3 4.3 2.7 18a2 2 0 0 0 1.7 3h15.2a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0z",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8v.01",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0",
  compass:
    "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.8 8.2l-2.1 5.5-5.5 2.1 2.1-5.5z",
  cube: "m12 3 8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12 4 7.5",
  route:
    "M6 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM18 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM8.5 18.5H16a3.25 3.25 0 0 0 0-6.5H8a3.25 3.25 0 0 1 0-6.5h7.5",
  undo: "M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11",
  redo: "m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  maximize: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  minimize: "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5",
} as const;

export const ICON_PATHS = {
  ...SPEC_ICON_PATHS,
  ...EXTRA_ICON_PATHS,
} as const;

export type IconName = keyof typeof ICON_PATHS;

export function getIconA11yProps(
  label?: string,
):
  | { readonly "aria-hidden": true }
  | { readonly role: "img"; readonly "aria-label": string } {
  const trimmed = label?.trim();
  if (trimmed) {
    return { role: "img", "aria-label": trimmed };
  }
  return { "aria-hidden": true };
}

/* -------------------------------------------------------------------------- */
/* IconButton                                                                 */
/* -------------------------------------------------------------------------- */

export type IconButtonSize = 40 | 48;
export type IconButtonVariant = "surface" | "ghost" | "ink" | "on-ink";

export interface IconButtonStyleOptions {
  readonly size?: IconButtonSize;
  readonly variant?: IconButtonVariant;
  readonly pressed?: boolean;
  readonly className?: string;
}

export function getIconButtonClassName({
  size = 40,
  variant = "surface",
  pressed = false,
  className,
}: IconButtonStyleOptions): string {
  const sizeClass = size === 48 ? "h-12 w-12" : "h-10 w-10";
  const focusClass =
    variant === "on-ink" ? "ui-focus-ring-on-ink" : "ui-focus-ring";

  let colorClass: string;
  switch (variant) {
    case "ghost":
      colorClass = pressed
        ? "bg-ink text-surface border border-ink"
        : "bg-transparent text-ink border border-transparent hover:bg-fill active:bg-fill-strong";
      break;
    case "ink":
      colorClass = pressed
        ? "bg-surface text-ink border-2 border-ink"
        : "bg-ink text-surface border border-ink hover:opacity-90 active:opacity-80";
      break;
    case "on-ink":
      colorClass = pressed
        ? "bg-surface text-ink border border-surface"
        : "bg-transparent text-on-ink-muted border border-transparent hover:bg-surface/10 hover:text-surface active:bg-surface/20";
      break;
    case "surface":
    default:
      colorClass = pressed
        ? "bg-ink text-surface border border-ink shadow-map-control"
        : "bg-surface text-ink border border-line shadow-map-control hover:bg-fill active:bg-fill-strong";
      break;
  }

  return joinClasses(
    "inline-flex shrink-0 items-center justify-center rounded-button transition-colors motion-reduce:transition-none",
    "cursor-pointer disabled:cursor-not-allowed disabled:opacity-50",
    sizeClass,
    focusClass,
    colorClass,
    className,
  );
}

/* -------------------------------------------------------------------------- */
/* SegmentedControl                                                           */
/* -------------------------------------------------------------------------- */

export type SegmentedControlSize = "md" | "lg";

export interface SegmentedOptionStyleOptions {
  readonly selected: boolean;
  readonly fullWidth?: boolean;
  readonly size?: SegmentedControlSize;
}

export function getSegmentedControlContainerClassName(
  fullWidth?: boolean,
  className?: string,
): string {
  return joinClasses(
    fullWidth ? "flex w-full" : "inline-flex",
    "items-center gap-1 rounded-control bg-fill p-1",
    className,
  );
}

export function getSegmentedOptionClassName({
  selected,
  fullWidth = false,
  size = "md",
}: SegmentedOptionStyleOptions): string {
  const heightClass = size === "lg" ? "min-h-11" : "min-h-11 lg:min-h-9";
  return joinClasses(
    "inline-flex items-center justify-center rounded-control-sm px-3 text-[14px] font-semibold leading-none transition-colors motion-reduce:transition-none",
    "cursor-pointer disabled:cursor-not-allowed disabled:opacity-50",
    "ui-focus-ring",
    heightClass,
    fullWidth && "flex-1",
    selected
      ? "bg-ink text-surface"
      : "bg-transparent text-ink hover:bg-fill-strong active:bg-fill-strong",
  );
}

/* -------------------------------------------------------------------------- */
/* LayerSwitch                                                                */
/* -------------------------------------------------------------------------- */

export interface LayerSwitchA11yOptions {
  readonly inputId: string;
  readonly accessibleName?: string;
  readonly description?: string;
}

export interface LayerSwitchA11yResult {
  readonly ariaLabel?: string;
  readonly descriptionId?: string;
  readonly ariaDescribedBy?: string;
}

export function resolveLayerSwitchA11y({
  inputId,
  accessibleName,
  description,
}: LayerSwitchA11yOptions): LayerSwitchA11yResult {
  const trimmedName = accessibleName?.trim();
  const hasDescription = Boolean(description && description.trim().length > 0);
  const descriptionId = hasDescription ? `${inputId}-description` : undefined;

  return {
    ariaLabel: trimmedName ? trimmedName : undefined,
    descriptionId,
    ariaDescribedBy: descriptionId,
  };
}

export function getLayerSwitchVisualState(
  checked: boolean,
  disabled = false,
): {
  readonly trackClassName: string;
  readonly thumbClassName: string;
  readonly rowClassName: string;
} {
  return {
    trackClassName: checked
      ? "border-ink bg-ink"
      : disabled
        ? "border-outline bg-surface"
        : "border-outline bg-surface group-hover:border-ink",
    thumbClassName: checked
      ? "translate-x-5 bg-surface"
      : disabled
        ? "translate-x-0 bg-outline"
        : "translate-x-0 bg-outline group-hover:bg-ink",
    rowClassName: disabled
      ? "cursor-not-allowed opacity-60"
      : "cursor-pointer hover:bg-fill/70",
  };
}

/* -------------------------------------------------------------------------- */
/* DangerBadge                                                                */
/* -------------------------------------------------------------------------- */

export type DangerBadgeSize = 26 | 30 | 48 | 64;
export const DANGER_BADGE_SIZES: readonly DangerBadgeSize[] = [26, 30, 48, 64];

const DANGER_BADGE_SIZE_CLASS: Record<DangerBadgeSize, string> = {
  26: "h-[26px] w-[26px] rounded-control-sm text-[13px]",
  30: "h-[30px] w-[30px] rounded-control-sm text-[15px]",
  48: "h-12 w-12 rounded-button text-2xl",
  64: "h-16 w-16 rounded-button text-[32px]",
};

export interface DangerBadgeInput {
  readonly level: 0 | 1 | 2 | 3 | 4 | 5 | null | undefined;
  /** Navn fra `DANGER_LEVEL_META[level].label` (f.eks. «Betydelig»). */
  readonly levelLabel?: string;
  /** Bakgrunnsfarge fra `DANGER_LEVEL_META[level].bgHex`. */
  readonly bgHex?: string;
  readonly size?: DangerBadgeSize;
  readonly className?: string;
}

export interface DangerBadgeResolved {
  readonly text: string;
  readonly ariaLabel: string;
  readonly isEmpty: boolean;
  readonly backgroundColor: string;
  readonly color: string;
  readonly className: string;
}

/**
 * Spec 12: tekst på faregrad 1–3 er `ink`, på 4–5 hvit (`surface`).
 * Faregrad 0 og tom tilstand («–») bruker `fill-strong` med `ink`.
 */
export function resolveDangerBadge({
  level,
  levelLabel,
  bgHex,
  size = 48,
  className,
}: DangerBadgeInput): DangerBadgeResolved {
  const sizeClass = DANGER_BADGE_SIZE_CLASS[size];
  const baseClass = joinClasses(
    "inline-flex shrink-0 items-center justify-center font-extrabold leading-none select-none",
    sizeClass,
    className,
  );

  if (level === null || level === undefined) {
    return {
      text: "–",
      ariaLabel: "Faregrad ikke tilgjengelig",
      isEmpty: true,
      backgroundColor: COLOR_TOKENS.fillStrong,
      color: COLOR_TOKENS.ink,
      className: baseClass,
    };
  }

  const resolvedLabel = levelLabel?.trim() || "Ikke vurdert";

  if (level === 0) {
    return {
      text: "0",
      ariaLabel: `Faregrad 0: ${resolvedLabel}`,
      isEmpty: true,
      backgroundColor: COLOR_TOKENS.fillStrong,
      color: COLOR_TOKENS.ink,
      className: baseClass,
    };
  }

  const useLightText = level >= 4;
  return {
    text: String(level),
    ariaLabel: `Faregrad ${level}: ${resolvedLabel}`,
    isEmpty: false,
    backgroundColor: bgHex ?? COLOR_TOKENS.fillStrong,
    color: useLightText ? COLOR_TOKENS.surface : COLOR_TOKENS.ink,
    className: baseClass,
  };
}

/* -------------------------------------------------------------------------- */
/* StatusNote                                                                 */
/* -------------------------------------------------------------------------- */

export type StatusNoteTone =
  "loading" | "error" | "stale" | "empty" | "unconfigured";

export const STATUS_NOTE_TONES: readonly StatusNoteTone[] = [
  "loading",
  "error",
  "stale",
  "empty",
  "unconfigured",
];

export interface StatusNoteMeta {
  readonly role?: "alert" | "status";
  readonly ariaLive?: "polite";
  readonly ariaBusy?: true;
  readonly icon: IconName | null;
  readonly defaultActionLabel?: string;
}

export function getStatusNoteMeta(tone: StatusNoteTone): StatusNoteMeta {
  switch (tone) {
    case "loading":
      return {
        role: "status",
        ariaLive: "polite",
        ariaBusy: true,
        icon: null,
      };
    case "error":
      return {
        role: "alert",
        icon: "alert",
        defaultActionLabel: "Prøv igjen",
      };
    case "stale":
      return {
        role: "status",
        ariaLive: "polite",
        icon: "clock",
      };
    case "empty":
      return {
        icon: "info",
      };
    case "unconfigured":
      return {
        icon: "info",
      };
  }
}

/* -------------------------------------------------------------------------- */
/* Card                                                                       */
/* -------------------------------------------------------------------------- */

export type CardVariant = "panel" | "floating" | "subtle";
export type CardPadding = "none" | "sm" | "md" | "lg";

const CARD_VARIANT_CLASS: Record<CardVariant, string> = {
  panel: "bg-surface text-ink rounded-card border border-line",
  floating: "bg-surface text-ink rounded-card shadow-map-card",
  subtle: "bg-fill text-ink rounded-control",
};

const CARD_PADDING_CLASS: Record<CardPadding, string> = {
  none: "",
  sm: "p-3",
  md: "p-4",
  lg: "p-5",
};

export function getCardClassName(
  variant: CardVariant = "panel",
  padding: CardPadding = "md",
  className?: string,
): string {
  return joinClasses(
    CARD_VARIANT_CLASS[variant],
    CARD_PADDING_CLASS[padding],
    className,
  );
}
