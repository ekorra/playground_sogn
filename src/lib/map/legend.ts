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
  /** Skjermlesernavn når symboltegnet bør leses ut (f.eks. «mer enn 45°»). */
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

const STEEPNESS_TICKS: readonly string[] = ["27°", "30°", "35°", "40°", "45°"];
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
        screenReaderLabel: item.label === ">45°" ? "mer enn 45°" : item.label,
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
