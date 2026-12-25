import { Icon } from "@/components/ui/Icon";
import {
  getStatusNoteMeta,
  joinClasses,
  type StatusNoteTone,
} from "@/lib/ui/primitives";

export type { StatusNoteTone };

export interface StatusNoteProps {
  readonly tone: StatusNoteTone;
  readonly title?: string;
  readonly children: React.ReactNode;
  /** Knappetekst for valgfri handling (standard «Prøv igjen» for `tone="error"`). */
  readonly actionLabel?: string;
  readonly onAction?: () => void;
  readonly actionDisabled?: boolean;
  readonly className?: string;
}

/**
 * Statusvisning (Spec 12) for lasting, feil, utdaterte data, tom tilstand og
 * manglende konfigurasjon. Bruker `fill`-flate med ikon og tekst (aldri fargede
 * flater som kan forveksles med faregrader). Feil bruker `role="alert"`.
 */
export function StatusNote({
  tone,
  title,
  children,
  actionLabel,
  onAction,
  actionDisabled = false,
  className,
}: StatusNoteProps) {
  const meta = getStatusNoteMeta(tone);
  const resolvedActionLabel = actionLabel?.trim() || meta.defaultActionLabel;

  return (
    <div
      role={meta.role}
      aria-live={meta.ariaLive}
      aria-busy={meta.ariaBusy}
      className={joinClasses(
        "flex items-start gap-3 rounded-control border border-line bg-fill p-3.5 text-ink",
        className,
      )}
    >
      {tone === "loading" ? (
        <span
          aria-hidden="true"
          className="mt-0.5 h-5 w-5 shrink-0 rounded-full border-2 border-outline border-t-ink motion-safe:animate-spin"
        />
      ) : meta.icon ? (
        <Icon name={meta.icon} size={20} className="mt-0.5 text-ink" />
      ) : null}

      <div className="min-w-0 flex-1 space-y-1">
        {title ? (
          <p className="text-[15px] font-bold leading-snug text-ink">{title}</p>
        ) : null}
        <div className="text-[14px] leading-relaxed text-muted">{children}</div>
        {onAction && resolvedActionLabel ? (
          <div className="pt-1.5">
            <button
              type="button"
              disabled={actionDisabled}
              onClick={onAction}
              className="ui-focus-ring inline-flex min-h-11 cursor-pointer items-center justify-center rounded-button border border-outline bg-surface px-3.5 text-[14px] font-semibold text-ink transition-colors hover:bg-fill-strong active:bg-fill-strong disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none lg:min-h-9"
            >
              {resolvedActionLabel}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
