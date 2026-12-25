import { DANGER_LEVEL_META } from "@/config/avalanche";
import { resolveDangerBadge, type DangerBadgeSize } from "@/lib/ui/primitives";
import type { AvalancheDangerLevel } from "@/types/avalanche";

export type { DangerBadgeSize };

export interface DangerBadgeProps {
  /** Skredfaregrad 0–5, eller `null`/`undefined` for tom tilstand («–»). */
  readonly level: AvalancheDangerLevel | null | undefined;
  readonly size?: DangerBadgeSize;
  readonly className?: string;
}

/**
 * Faregrad-merke (Spec 12) bygget på `DANGER_LEVEL_META`.
 * Tilgjengelig navn følger formatet «Faregrad N: Navn» (f.eks. «Faregrad 3: Betydelig»).
 */
export function DangerBadge({ level, size = 48, className }: DangerBadgeProps) {
  const meta =
    level !== null && level !== undefined
      ? DANGER_LEVEL_META[level]
      : undefined;

  const resolved = resolveDangerBadge({
    level,
    levelLabel: meta?.label,
    bgHex: meta?.bgHex,
    size,
    className,
  });

  return (
    <span
      role="img"
      aria-label={resolved.ariaLabel}
      style={{
        backgroundColor: resolved.backgroundColor,
        color: resolved.color,
      }}
      className={resolved.className}
    >
      <span aria-hidden="true">{resolved.text}</span>
    </span>
  );
}
