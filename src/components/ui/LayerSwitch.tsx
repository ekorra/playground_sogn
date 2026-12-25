import { useId } from "react";
import {
  getLayerSwitchVisualState,
  joinClasses,
  resolveLayerSwitchA11y,
} from "@/lib/ui/primitives";

export interface LayerSwitchProps {
  readonly id?: string;
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  /** Synlig navn på bryteren. */
  readonly label: string;
  /** Eget tilgjengelig navn dersom synlig tekst er kortere (f.eks. «Bratthetskart» for synlig «Bratthet»). */
  readonly accessibleName?: string;
  /** Valgfri hjelpetekst koblet via `aria-describedby` uten å forlenge det tilgjengelige navnet. */
  readonly description?: string;
  readonly disabled?: boolean;
  /** Valgfritt fargesymbol foran teksten (dekorativt). */
  readonly swatch?: React.ReactNode;
  readonly className?: string;
}

/**
 * Lagbryter (Spec 12): ekte `<input type="checkbox">` (aldri `role="switch"`),
 * stylet som synlig av/på-bryter med `--color-outline` (#6F838B) i av-stilling.
 */
export function LayerSwitch({
  id,
  checked,
  onChange,
  label,
  accessibleName,
  description,
  disabled = false,
  swatch,
  className,
}: LayerSwitchProps) {
  const generatedId = useId();
  const inputId = id ?? `layer-switch-${generatedId}`;
  const a11y = resolveLayerSwitchA11y({ inputId, accessibleName, description });
  const visualState = getLayerSwitchVisualState(checked, disabled);

  return (
    <div
      className={joinClasses(
        "group flex min-h-11 items-center justify-between gap-3 rounded-control px-1.5 py-1.5 transition-colors motion-reduce:transition-none lg:min-h-9",
        visualState.rowClassName,
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        {swatch ? (
          <span className="mt-1 shrink-0" aria-hidden="true">
            {swatch}
          </span>
        ) : null}
        <div className="min-w-0 flex-1">
          <label
            htmlFor={inputId}
            className={joinClasses(
              "block text-[15px] font-medium leading-snug text-ink select-none",
              disabled ? "cursor-not-allowed" : "cursor-pointer",
            )}
          >
            {label}
          </label>
          {description && a11y.descriptionId ? (
            <p
              id={a11y.descriptionId}
              className="mt-0.5 text-[13px] leading-snug text-muted"
            >
              {description}
            </p>
          ) : null}
        </div>
      </div>

      <span className="relative inline-flex h-7 w-12 shrink-0 items-center">
        <input
          id={inputId}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-label={a11y.ariaLabel}
          aria-describedby={a11y.ariaDescribedBy}
          onChange={(event) => onChange(event.target.checked)}
          className="peer absolute inset-0 m-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        />
        <span
          aria-hidden="true"
          className={joinClasses(
            "ui-switch-track pointer-events-none inline-flex h-7 w-12 items-center rounded-full border-2 px-0.5 transition-colors motion-reduce:transition-none",
            visualState.trackClassName,
          )}
        >
          <span
            className={joinClasses(
              "h-5 w-5 rounded-full transition-transform motion-reduce:transition-none",
              visualState.thumbClassName,
            )}
          />
        </span>
      </span>
    </div>
  );
}
