"use client";

import {
  RUNOUT_LEGEND,
  STEEPNESS_LEGEND,
  type OverlayLayerId,
} from "@/config/map-layers";
import {
  SENORGE_SDFSW_LEGEND,
  SENORGE_SD_LEGEND,
  SNOW_THEME_META,
} from "@/config/snow-layers";
import type { SnowLayerTheme } from "@/types/snow";

interface MapLegendProps {
  readonly activeLayers: readonly OverlayLayerId[];
  readonly snowEnabled?: boolean;
  readonly snowTheme?: SnowLayerTheme;
}

export function MapLegend({
  activeLayers,
  snowEnabled = false,
  snowTheme = "sd",
}: MapLegendProps) {
  const showSteepness = activeLayers.includes("steepness");
  const showRunout = activeLayers.includes("runout");
  const snowLegend = snowTheme === "sdfsw" ? SENORGE_SDFSW_LEGEND : SENORGE_SD_LEGEND;

  if (!showSteepness && !showRunout && !snowEnabled) {
    return null;
  }

  return (
    <aside
      role="region"
      aria-label="Tegnforklaring"
      className="pointer-events-auto max-w-[16rem] rounded-card border border-line bg-surface/95 p-3 text-xs text-ink shadow-map-card backdrop-blur-sm"
    >
      <div className="space-y-3">
        {showSteepness ? (
          <div className="space-y-1.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-ink">
              Bratthetskart (NVE)
            </h2>
            <ul className="space-y-1">
              {STEEPNESS_LEGEND.map((item) => (
                <li key={item.label} className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-3 w-4 shrink-0 rounded-sm border border-ink/20"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-xs font-semibold text-ink">{item.label}</span>
                  {item.detail ? (
                    <span className="truncate text-xs text-muted">{item.detail}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {showRunout ? (
          <div className={`space-y-1.5 ${showSteepness ? "border-t border-line pt-2" : ""}`}>
            <h2 className="text-xs font-bold uppercase tracking-wider text-ink">
              Utløpssoner (KAST)
            </h2>
            <ul className="space-y-1">
              {RUNOUT_LEGEND.map((item) => (
                <li key={item.label} className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-3 w-4 shrink-0 rounded-sm border border-ink/20"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-xs font-semibold text-ink">{item.label}</span>
                  {item.detail ? (
                    <span className="truncate text-xs text-muted">{item.detail}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {snowEnabled ? (
          <div
            className={`space-y-1.5 ${showSteepness || showRunout ? "border-t border-line pt-2" : ""}`}
          >
            <h2 className="text-xs font-bold uppercase tracking-wider text-ink">
              {SNOW_THEME_META[snowTheme].legendTitle}
            </h2>
            <ul className="space-y-1">
              {snowLegend.map((item) => (
                <li key={item.label} className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-3 w-4 shrink-0 rounded-sm border border-ink/20"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-xs font-semibold text-ink">{item.label}</span>
                  {item.detail ? (
                    <span className="truncate text-xs text-muted">{item.detail}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <p className="border-t border-line pt-2 text-xs leading-snug text-muted">
          Støttekart for friluftsferdsel. Sjekk alltid offisielt skredvarsel på{" "}
          <a
            href="https://www.varsom.no"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-ink underline decoration-outline underline-offset-2 hover:text-muted"
          >
            varsom.no
          </a>
          .
        </p>
      </div>
    </aside>
  );
}
