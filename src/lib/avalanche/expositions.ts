import { COMPASS_DIRECTIONS } from "@/config/avalanche";
import type { CompassDirection } from "@/types/avalanche";

const DIRECTION_NAME_NB: Record<CompassDirection, string> = {
  N: "nord",
  NØ: "nordøst",
  Ø: "øst",
  SØ: "sørøst",
  S: "sør",
  SV: "sørvest",
  V: "vest",
  NV: "nordvest",
};

const DIRECTION_COUNT = COMPASS_DIRECTIONS.length;

function joinNorwegianList(items: readonly string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} og ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} og ${items[items.length - 1]}`;
}

/**
 * Beskriver utsatte himmelretninger på naturlig norsk:
 * - ingen -> «ingen spesifikke himmelretninger»
 * - alle åtte -> «alle himmelretninger»
 * - sammenhengende sektor på 3–7 retninger (inkl. over nord, f.eks. NV, N, NØ) -> «fra nordvest til nordøst»
 * - 1 retning -> «nord»
 * - 2 retninger eller usammenhengende -> liste med «,» og «og»
 */
export function describeExpositions(exposed: readonly CompassDirection[]): string {
  const indexSet = new Set<number>();
  for (const direction of exposed) {
    const idx = COMPASS_DIRECTIONS.indexOf(direction);
    if (idx >= 0) {
      indexSet.add(idx);
    }
  }

  const count = indexSet.size;
  if (count === 0) {
    return "ingen spesifikke himmelretninger";
  }
  if (count === DIRECTION_COUNT) {
    return "alle himmelretninger";
  }

  const sortedIndices = Array.from(indexSet).sort((a, b) => a - b);
  if (count === 1) {
    return DIRECTION_NAME_NB[COMPASS_DIRECTIONS[sortedIndices[0]]];
  }

  // Finn unik start på sammenhengende bue på 8-retningers ring (tåler wrap over N)
  const arcStarts = sortedIndices.filter(
    (idx) => !indexSet.has((idx + DIRECTION_COUNT - 1) % DIRECTION_COUNT),
  );

  if (arcStarts.length === 1) {
    const startIdx = arcStarts[0];
    const endIdx = (startIdx + count - 1) % DIRECTION_COUNT;
    const startName = DIRECTION_NAME_NB[COMPASS_DIRECTIONS[startIdx]];
    const endName = DIRECTION_NAME_NB[COMPASS_DIRECTIONS[endIdx]];

    if (count === 2) {
      return `${startName} og ${endName}`;
    }
    return `fra ${startName} til ${endName}`;
  }

  const names = sortedIndices.map((idx) => DIRECTION_NAME_NB[COMPASS_DIRECTIONS[idx]]);
  return joinNorwegianList(names);
}

/**
 * Formaterer ISO-tidspunkt som `HH:mm` i `Europe/Oslo` (alltid kolon).
 */
export function formatOsloClockTime(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Oslo",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const hour = parts.find((part) => part.type === "hour")?.value;
  const minute = parts.find((part) => part.type === "minute")?.value;
  if (!hour || !minute) {
    return null;
  }
  return `${hour}:${minute}`;
}

/**
 * Formaterer kalenderdato fra NVE sin `validFrom` (`YYYY-MM-DD...`) som f.eks. «fredag 25. des».
 * Bruker UTC på ren kalenderdato for å unngå tidssoneskift rundt midnatt.
 */
export function formatForecastDate(validFrom: string): string {
  const datePart = validFrom.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) {
    return datePart;
  }

  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return datePart;
  }

  const weekday = new Intl.DateTimeFormat("nb-NO", {
    timeZone: "UTC",
    weekday: "long",
  }).format(date);
  const monthShort = new Intl.DateTimeFormat("nb-NO", {
    timeZone: "UTC",
    month: "short",
  })
    .format(date)
    .replace(/\.$/, "");

  return `${weekday} ${day}. ${monthShort}`;
}
