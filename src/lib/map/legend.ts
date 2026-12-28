import {
  RUNOUT_LEGEND,
  STEEPNESS_LEGEND,
  type OverlayLayerId,
} from "@/config/map-layers";
import {
  SENORGE_SDFSW_LEGEND,
  SENORGE_SD_LEGEND,
} from "@/config/snow-layers";
import type { SnowLayerTheme } from "@/types/snow";

export type LegendLayerId = OverlayLayerId | "snow";

export interface LegendSwatchItem {
  readonly color: string;
  /** Kort etikett på smal mobilskjerm (grenseverdi eller kort ord). */
  readonly shortLabel: string;
  /** Full etikett på brede skjermer (bevarer bl.a. «27–30°» og «Kort utløp»). */
  readonly fullLabel: string;
  /** Skjermlesernavn når symboltegnet bør leses ut (f.eks. «mer enn 50°»). */
  readonly screenReaderLabel?: string;
}

export interface LegendEntry {
  readonly id: LegendLayerId;
  readonly label: string;
  readonly accessibleName: string;
  readonly removeLabel: string;
  readonly swatches: readonly LegendSwatchItem[];
  readonly unit?: string;
}

const STEEPNESS_TICKS: readonly string[] = ["27°", "30°", "35°", "40°", "45°", "50°"];
const RUNOUT_SHORT_LABELS: readonly string[] = ["Kort", "Middels", "Langt"];
const SNOW_SD_TICKS: readonly string[] = [
  "0",
  "1",
  "25",
  "50",
  "100",
  "150",
  "200",
  "300",
];
const SNOW_SDFSW_TICKS: readonly string[] = [
  "0",
  "0,5",
  "2",
  "5",
  "10",
  "25",
  "50",
  "100",
];

/**
 * Bygger kompakte vannrette tegnforklaringer for aktive rasterlag med delte
 * fargeskalaer fra `map-layers.ts` og `snow-layers.ts`.
 */
export function buildLegendEntries(params: {
  readonly activeLayers: readonly OverlayLayerId[];
  readonly snowEnabled: boolean;
  readonly snowTheme: SnowLayerTheme;
}): LegendEntry[] {
  const { activeLayers, snowEnabled, snowTheme } = params;
  const entries: LegendEntry[] = [];

  if (snowEnabled) {
    const isFreshSnow = snowTheme === "sdfsw";
    const source = isFreshSnow ? SENORGE_SDFSW_LEGEND : SENORGE_SD_LEGEND;
    const ticks = isFreshSnow ? SNOW_SDFSW_TICKS : SNOW_SD_TICKS;
    entries.push({
      id: "snow",
      label: isFreshSnow ? "Nysnø, cm" : "Snødybde, cm",
      accessibleName: isFreshSnow
        ? "Nysnø 1 døgn (seNorge)"
        : "Snødybde (seNorge)",
      removeLabel: "Slå av snøkart",
      unit: "cm",
      swatches: source.map((item, idx) => ({
        color: item.color,
        shortLabel: ticks[idx] ?? item.label,
        fullLabel: ticks[idx] ?? item.label,
        screenReaderLabel: item.label,
      })),
    });
  }

  if (activeLayers.includes("steepness")) {
    entries.push({
      id: "steepness",
      label: "Bratthet",
      accessibleName: "Bratthetskart (NVE)",
      removeLabel: "Slå av bratthetskart",
      swatches: STEEPNESS_LEGEND.map((item, idx) => ({
        color: item.color,
        shortLabel: STEEPNESS_TICKS[idx] ?? item.label,
        fullLabel: item.label,
        screenReaderLabel: item.label === ">50°" ? "mer enn 50°" : item.label,
      })),
    });
  }

  if (activeLayers.includes("runout")) {
    entries.push({
      id: "runout",
      label: "Utløp",
      accessibleName: "Utløpssoner (KAST)",
      removeLabel: "Slå av utløpssoner",
      swatches: RUNOUT_LEGEND.map((item, idx) => ({
        color: item.color,
        shortLabel: RUNOUT_SHORT_LABELS[idx] ?? item.label,
        fullLabel: item.label,
        screenReaderLabel: item.label,
      })),
    });
  }

  return entries;
}

const LEGEND_CONTAINER_BASE_CLASS =
  "pointer-events-auto max-w-full rounded-control border border-line bg-surface/95 px-3 py-1.5 text-xs text-ink shadow-map-control backdrop-blur-sm";

/**
 * Returnerer CSS-klasser for `<aside>` i `MapLegend` uten `calc(100%-...)`-fratrekk:
 * alle monteringssteder (`DesktopMapOverlays`, `MobileShell`) begrenser ytterbredden selv.
 */
export function getLegendContainerClassName(collapsible: boolean): string {
  return `${LEGEND_CONTAINER_BASE_CLASS} ${collapsible ? "w-full sm:w-fit" : "w-fit"}`;
}

/**
 * Beregner grid- og breddeklasser for fargeskalaen slik at desktop får romslige
 * kolonner (bl.a. `0,5`, `200`, `300` og `Kort utløp`) uten fast `min-w` på mobil/landskap.
 */
export function getLegendScaleLayout(
  swatchCount: number,
  collapsible: boolean,
): {
  readonly gridClass: string;
  readonly barWidthClass: string;
} {
  if (swatchCount === 3) {
    return {
      gridClass: "grid-cols-3",
      barWidthClass: collapsible ? "min-w-0 flex-1" : "lg:min-w-[276px]",
    };
  }
  if (swatchCount === 6) {
    return {
      gridClass: "grid-cols-6",
      barWidthClass: collapsible ? "min-w-0 flex-1" : "lg:min-w-[312px]",
    };
  }
  return {
    gridClass: "grid-cols-8",
    barWidthClass: collapsible ? "min-w-0 flex-1" : "lg:min-w-[272px]",
  };
}
