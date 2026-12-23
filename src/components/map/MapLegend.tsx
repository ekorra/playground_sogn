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
      className="pointer-events-auto max-w-[16rem] rounded-xl border border-slate-700/80 bg-slate-900/92 p-3 text-xs text-slate-100 shadow-xl backdrop-blur"
    >
      <div className="space-y-3">
        {showSteepness && (
          <div className="space-y-1.5">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Bratthetskart (NVE)
            </h2>
            <ul className="space-y-1">
              {STEEPNESS_LEGEND.map((item) => (
                <li key={item.label} className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-3 w-4 shrink-0 rounded-sm border border-white/20"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="font-mono text-[11px] font-medium text-slate-100">
                    {item.label}
                  </span>
                  {item.detail && (
                    <span className="truncate text-[11px] text-slate-400">
                      {item.detail}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {showRunout && (
          <div className={`space-y-1.5 ${showSteepness ? "border-t border-slate-800 pt-2" : ""}`}>
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Utløpssoner (KAST)
            </h2>
            <ul className="space-y-1">
              {RUNOUT_LEGEND.map((item) => (
                <li key={item.label} className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-3 w-4 shrink-0 rounded-sm border border-white/20"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-[11px] font-medium text-slate-100">
                    {item.label}
                  </span>
                  {item.detail && (
                    <span className="truncate text-[11px] text-slate-400">
                      {item.detail}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {snowEnabled && (
          <div
            className={`space-y-1.5 ${showSteepness || showRunout ? "border-t border-slate-800 pt-2" : ""}`}
          >
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              {SNOW_THEME_META[snowTheme].legendTitle}
            </h2>
            <ul className="space-y-1">
              {snowLegend.map((item) => (
                <li key={item.label} className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-3 w-4 shrink-0 rounded-sm border border-white/20"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="font-mono text-[11px] font-medium text-slate-100">
                    {item.label}
                  </span>
                  {item.detail && (
                    <span className="truncate text-[11px] text-slate-400">
                      {item.detail}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        <p className="border-t border-slate-800 pt-2 text-[10px] leading-snug text-slate-400">
          Støttekart for friluftsferdsel. Sjekk alltid offisielt skredvarsel på{" "}
          <a
            href="https://www.varsom.no"
            target="_blank"
            rel="noopener noreferrer"
            className="text-sky-300 underline decoration-sky-500/60 hover:text-sky-200"
          >
            varsom.no
          </a>
          .
        </p>
      </div>
    </aside>
  );
}
