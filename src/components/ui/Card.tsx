import {
  getCardClassName,
  type CardPadding,
  type CardVariant,
} from "@/lib/ui/primitives";

export type { CardPadding, CardVariant };

export interface CardProps {
  readonly as?: "div" | "section" | "article" | "aside";
  readonly variant?: CardVariant;
  readonly padding?: CardPadding;
  readonly ariaLabel?: string;
  readonly className?: string;
  readonly children: React.ReactNode;
}

/**
 * Gjenbrukbar kortflate (Spec 12) med radius og skygge via designtokens.
 */
export function Card({
  as = "div",
  variant = "panel",
  padding = "md",
  ariaLabel,
  className,
  children,
}: CardProps) {
  const Component = as;
  return (
    <Component
      aria-label={ariaLabel}
      className={getCardClassName(variant, padding, className)}
    >
      {children}
    </Component>
  );
}
