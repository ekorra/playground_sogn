import {
  ICON_PATHS,
  getIconA11yProps,
  joinClasses,
  type IconName,
} from "@/lib/ui/primitives";

export type { IconName };

export interface IconProps {
  readonly name: IconName;
  readonly size?: number;
  /** Når satt blir ikonet annonsert med `role="img"` og `aria-label`. Ellers dekorativt (`aria-hidden`). */
  readonly label?: string;
  readonly className?: string;
}

/**
 * Felles inline SVG-ikonsett (Spec 12): `viewBox="0 0 24 24"`, strek 1,8, runde ender, `currentColor`.
 */
export function Icon({ name, size = 20, label, className }: IconProps) {
  const pathData = ICON_PATHS[name];
  const a11yProps = getIconA11yProps(label);

  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={joinClasses("shrink-0", className)}
      {...a11yProps}
    >
      <path d={pathData} />
    </svg>
  );
}
