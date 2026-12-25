import { Icon, type IconName } from "@/components/ui/Icon";
import {
  getIconButtonClassName,
  type IconButtonSize,
  type IconButtonVariant,
} from "@/lib/ui/primitives";

export type { IconButtonSize, IconButtonVariant };

export interface IconButtonProps {
  /** Påkrevd tilgjengelig navn (blir `aria-label`). */
  readonly label: string;
  readonly icon: IconName;
  readonly onClick?: () => void;
  readonly pressed?: boolean;
  readonly size?: IconButtonSize;
  readonly variant?: IconButtonVariant;
  readonly disabled?: boolean;
  readonly type?: "button" | "submit" | "reset";
  readonly title?: string;
  readonly className?: string;
  readonly testId?: string;
}

/**
 * Ikonknapp (Spec 12) med påkrevd `label`, valgfri `pressed` og størrelse 40 eller 48 px.
 */
export function IconButton({
  label,
  icon,
  onClick,
  pressed,
  size = 40,
  variant = "surface",
  disabled = false,
  type = "button",
  title,
  className,
  testId,
}: IconButtonProps) {
  const iconSize = size === 48 ? 22 : 20;

  return (
    <button
      type={type}
      aria-label={label}
      aria-pressed={pressed}
      title={title ?? label}
      disabled={disabled}
      onClick={onClick}
      data-testid={testId}
      className={getIconButtonClassName({
        size,
        variant,
        pressed: pressed === true,
        className,
      })}
    >
      <Icon name={icon} size={iconSize} />
    </button>
  );
}
