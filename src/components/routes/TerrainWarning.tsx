import { Icon } from "@/components/ui/Icon";
import { StatusNote } from "@/components/ui/StatusNote";
import type { TerrainCheckState } from "@/hooks/useTerrainCheck";
import { formatNumber } from "@/lib/format";
import {
  TERRAIN_HITS_NOTE,
  TERRAIN_NO_HITS_TEXT,
  TERRAIN_MARK_COLOR,
  describeTerrain,
  type TerrainMark,
} from "@/lib/routes/terrain-check";
import { joinClasses } from "@/lib/ui/primitives";

/** Samme farger i kartet, varselet og høydeprofilen. Stiplet betyr ikke kontrollert. */
export function terrainMarkBackground(mark: TerrainMark): string {
  return mark === "unchecked"
    ? "repeating-linear-gradient(90deg, var(--color-ink) 0 5px, var(--color-surface) 5px 9px)"
    : TERRAIN_MARK_COLOR[mark];
}

/** Hele titalls meter, siden kartene ikke er mer nøyaktige enn det. */
function formatMeters(meters: number): string {
  if (meters < 10) return "under 10 m";
  return formatNumber(Math.round(meters / 10) * 10, 0, "m");
}

/** Varsel om skredterreng og utløpssoner langs ruta (Spec 23, del 7). */
export function TerrainWarning({
  terrain,
  onShowForecast,
}: {
  readonly terrain: TerrainCheckState;
  /** Åpner dagens skredvarsel. Utelates under tegning. */
  readonly onShowForecast?: () => void;
}) {
  const { status, result, retry } = terrain;
  if (status === "idle") return null;
  const findings = result ? describeTerrain(result) : [];
  const hit = result !== null && result.steepM + result.runoutM > 0;

  return (
    <section
      data-testid="route-terrain"
      aria-label="Skredterreng langs ruta"
      aria-busy={status === "loading"}
      className={joinClasses(
        "space-y-2 rounded-control border p-3",
        hit ? "border-ink bg-surface" : "border-line bg-fill",
      )}
    >
      <div role="status" className="space-y-2">
        {status === "loading" ? (
          <p className="text-sm text-muted">Kontrollerer ruta mot NVEs kart …</p>
        ) : null}
        {hit ? (
          <p className="flex items-center gap-2 text-sm font-bold text-ink">
            <Icon name="alert" size={18} />
            Skredterreng
          </p>
        ) : null}
        {findings.length > 0 ? (
          <ul className="space-y-1.5">
            {findings.map(({ mark, text, meters }) => (
              <li key={mark} className="flex items-start gap-2 text-sm text-ink">
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-2.5 w-6 shrink-0 rounded-full border border-ink"
                  style={{ background: terrainMarkBackground(mark) }}
                />
                <span className="min-w-0 flex-1 leading-snug">{text}</span>
                <span className="shrink-0 font-semibold">{formatMeters(meters)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {result ? (
          <p className="text-[13px] leading-snug text-muted">
            {hit || result.uncheckedM > 0 ? TERRAIN_HITS_NOTE : TERRAIN_NO_HITS_TEXT}
          </p>
        ) : null}
      </div>
      {status === "unavailable" ? (
        <StatusNote tone="unconfigured" actionLabel="Prøv igjen" onAction={retry}>
          Ruta er ikke kontrollert for skredterreng.
        </StatusNote>
      ) : null}
      {(result && result.uncheckedM > 0) || (result && onShowForecast) ? (
        <div className="flex flex-wrap gap-x-4">
          {result.uncheckedM > 0 ? (
            <button type="button" onClick={retry} className={LINK}>
              Prøv igjen
            </button>
          ) : null}
          {onShowForecast ? (
            <button type="button" onClick={onShowForecast} className={LINK}>
              Se skredvarselet
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

const LINK =
  "ui-focus-ring inline-flex min-h-11 cursor-pointer items-center rounded-control-sm text-sm font-semibold text-ink underline underline-offset-2 lg:min-h-9";
