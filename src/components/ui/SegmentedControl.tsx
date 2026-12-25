import {
  getSegmentedControlContainerClassName,
  getSegmentedOptionClassName,
  type SegmentedControlSize,
} from "@/lib/ui/primitives";

export interface SegmentedOption<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly disabled?: boolean;
}

export interface SegmentedControlProps<T extends string> {
  /** Blir `aria-label` på gruppen (`role="group"`). */
  readonly label: string;
  readonly options: readonly SegmentedOption<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly disabled?: boolean;
  readonly fullWidth?: boolean;
  readonly size?: SegmentedControlSize;
  readonly className?: string;
}

/**
 * Segmentert knapperekke (Spec 12): `role="group"` med `aria-label`, knapper med `aria-pressed`.
 * Valgt alternativ vises i `ink` med hvit tekst.
 */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
  fullWidth = false,
  size = "md",
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={getSegmentedControlContainerClassName(fullWidth, className)}
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        const isDisabled = disabled || option.disabled === true;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={isSelected}
            disabled={isDisabled}
            onClick={() => {
              if (!isDisabled) {
                onChange(option.value);
              }
            }}
            className={getSegmentedOptionClassName({
              selected: isSelected,
              fullWidth,
              size,
            })}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
