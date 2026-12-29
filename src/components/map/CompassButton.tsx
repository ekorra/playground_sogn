import { getIconButtonClassName, joinClasses } from "@/lib/ui/primitives";

interface CompassButtonProps {
  readonly bearing: number;
  readonly onResetNorth: () => void;
}

/** Kompassnål som peker mot nord. Trykk dreier kartet tilbake til nord opp. */
export function CompassButton({ bearing, onResetNorth }: CompassButtonProps) {
  return (
    <button
      type="button"
      aria-label="Tilbakestill nord opp"
      title="Pek nord opp (N)"
      onClick={onResetNorth}
      className={joinClasses(
        getIconButtonClassName({ size: 48, variant: "surface" }),
        "pointer-events-auto",
      )}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        width={22}
        height={22}
        style={{ transform: `rotate(${-bearing}deg)` }}
        className="transition-transform motion-reduce:transition-none"
      >
        <path d="M12 4l4 8H8l4-8z" fill="#12242b" />
        <path d="M12 20l4-8H8l4 8z" fill="#dce5e8" stroke="#4e626a" strokeWidth={1} />
      </svg>
    </button>
  );
}
