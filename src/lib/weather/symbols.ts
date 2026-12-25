export const WEATHER_ICON_IDS = [
  "sun",
  "moon",
  "sun-cloud",
  "moon-cloud",
  "cloud",
  "fog",
  "rain",
  "heavy-rain",
  "sleet",
  "snow",
  "heavy-snow",
  "thunder",
  "unknown",
] as const;

export type WeatherIconId = (typeof WEATHER_ICON_IDS)[number];

export interface WeatherSymbolMeta {
  readonly iconId: WeatherIconId;
  readonly label: string;
}

const COMPASS_POINTS = ["N", "NØ", "Ø", "SØ", "S", "SV", "V", "NV"] as const;
export type CompassDirection = (typeof COMPASS_POINTS)[number];

export const BASE_SYMBOL_MAP: Readonly<Record<string, WeatherSymbolMeta>> = {
  clearsky: { iconId: "sun", label: "Klarvær" },
  fair: { iconId: "sun-cloud", label: "Lettskyet" },
  partlycloudy: { iconId: "sun-cloud", label: "Delvis skyet" },
  cloudy: { iconId: "cloud", label: "Skyet" },
  fog: { iconId: "fog", label: "Tåke" },
  lightrain: { iconId: "rain", label: "Lett regn" },
  rain: { iconId: "rain", label: "Regn" },
  heavyrain: { iconId: "heavy-rain", label: "Kraftig regn" },
  lightrainshowers: { iconId: "rain", label: "Lette regnbyger" },
  rainshowers: { iconId: "rain", label: "Regnbyger" },
  heavyrainshowers: { iconId: "heavy-rain", label: "Kraftige regnbyger" },
  lightrainandthunder: { iconId: "thunder", label: "Lett regn og torden" },
  rainandthunder: { iconId: "thunder", label: "Regn og torden" },
  heavyrainandthunder: { iconId: "thunder", label: "Kraftig regn og torden" },
  lightrainshowersandthunder: { iconId: "thunder", label: "Lette regnbyger og torden" },
  rainshowersandthunder: { iconId: "thunder", label: "Regnbyger og torden" },
  heavyrainshowersandthunder: { iconId: "thunder", label: "Kraftige regnbyger og torden" },
  lightsleet: { iconId: "sleet", label: "Lett sludd" },
  sleet: { iconId: "sleet", label: "Sludd" },
  heavysleet: { iconId: "sleet", label: "Kraftig sludd" },
  lightsleetshowers: { iconId: "sleet", label: "Lette sluddbyger" },
  sleetshowers: { iconId: "sleet", label: "Sluddbyger" },
  heavysleetshowers: { iconId: "sleet", label: "Kraftige sluddbyger" },
  lightsleetandthunder: { iconId: "thunder", label: "Lett sludd og torden" },
  sleetandthunder: { iconId: "thunder", label: "Sludd og torden" },
  heavysleetandthunder: { iconId: "thunder", label: "Kraftig sludd og torden" },
  lightsleetshowersandthunder: { iconId: "thunder", label: "Lette sluddbyger og torden" },
  sleetshowersandthunder: { iconId: "thunder", label: "Sluddbyger og torden" },
  heavysleetshowersandthunder: { iconId: "thunder", label: "Kraftige sluddbyger og torden" },
  lightsnow: { iconId: "snow", label: "Lett snø" },
  snow: { iconId: "snow", label: "Snø" },
  heavysnow: { iconId: "heavy-snow", label: "Kraftig snø" },
  lightsnowshowers: { iconId: "snow", label: "Lette snøbyger" },
  snowshowers: { iconId: "snow", label: "Snøbyger" },
  heavysnowshowers: { iconId: "heavy-snow", label: "Kraftige snøbyger" },
  lightsnowandthunder: { iconId: "thunder", label: "Lett snø og torden" },
  snowandthunder: { iconId: "thunder", label: "Snø og torden" },
  heavysnowandthunder: { iconId: "thunder", label: "Kraftig snø og torden" },
  lightsnowshowersandthunder: { iconId: "thunder", label: "Lette snøbyger og torden" },
  snowshowersandthunder: { iconId: "thunder", label: "Snøbyger og torden" },
  heavysnowshowersandthunder: { iconId: "thunder", label: "Kraftige snøbyger og torden" },
};

/**
 * Oversetter MET Norway `symbol_code` (f.eks. `snowshowers_day`, `clearsky_night`)
 * til norsk værbeskrivelse og SVG-ikon-ID.
 */
export function describeWeatherSymbol(symbolCode: string | null | undefined): WeatherSymbolMeta {
  if (!symbolCode) {
    return { iconId: "unknown", label: "Ukjent vær" };
  }

  const normalized = symbolCode.trim().toLowerCase();
  const isNight = normalized.endsWith("_night") || normalized.endsWith("_polartwilight");
  const baseCode = normalized.replace(/_(day|night|polartwilight)$/, "");
  const match = Object.hasOwn(BASE_SYMBOL_MAP, baseCode) ? BASE_SYMBOL_MAP[baseCode] : undefined;

  if (!match) {
    return { iconId: "unknown", label: "Ukjent vær" };
  }

  if (isNight) {
    if (baseCode === "clearsky") {
      return { iconId: "moon", label: match.label };
    }
    if (baseCode === "fair" || baseCode === "partlycloudy") {
      return { iconId: "moon-cloud", label: match.label };
    }
  }

  return match;
}

/**
 * Konverterer vindretning i grader (0–360, retning vinden kommer fra) til 8-punkts norsk himmelretning.
 */
export function degreesToCompass(deg: number | null | undefined): CompassDirection | null {
  if (deg === null || deg === undefined || !Number.isFinite(deg)) {
    return null;
  }
  const normalized = ((deg % 360) + 360) % 360;
  const index = Math.round(normalized / 45) % COMPASS_POINTS.length;
  return COMPASS_POINTS[index];
}

/**
 * Bygger direkte lenke til Yr sitt værvarsel for en gitt koordinat.
 */
export function buildYrForecastUrl(lat: number, lon: number): string {
  return `https://www.yr.no/nb/v%C3%A6rvarsel/daglig-tabell/${lat.toFixed(4)},${lon.toFixed(4)}`;
}
