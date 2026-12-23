export interface WeatherSymbolMeta {
  readonly icon: string;
  readonly label: string;
}

const COMPASS_POINTS = ["N", "NØ", "Ø", "SØ", "S", "SV", "V", "NV"] as const;
export type CompassDirection = (typeof COMPASS_POINTS)[number];

const BASE_SYMBOL_MAP: Record<string, WeatherSymbolMeta> = {
  clearsky: { icon: "☀️", label: "Klarvær" },
  fair: { icon: "🌤️", label: "Lettskyet" },
  partlycloudy: { icon: "⛅", label: "Delvis skyet" },
  cloudy: { icon: "☁️", label: "Skyet" },
  fog: { icon: "🌫️", label: "Tåke" },
  lightrain: { icon: "🌦️", label: "Lett regn" },
  rain: { icon: "🌧️", label: "Regn" },
  heavyrain: { icon: "🌧️", label: "Kraftig regn" },
  lightrainshowers: { icon: "🌦️", label: "Lette regnbyger" },
  rainshowers: { icon: "🌦️", label: "Regnbyger" },
  heavyrainshowers: { icon: "🌧️", label: "Kraftige regnbyger" },
  lightrainandthunder: { icon: "⛈️", label: "Lett regn og torden" },
  rainandthunder: { icon: "⛈️", label: "Regn og torden" },
  heavyrainandthunder: { icon: "⛈️", label: "Kraftig regn og torden" },
  lightrainshowersandthunder: { icon: "⛈️", label: "Lette regnbyger og torden" },
  rainshowersandthunder: { icon: "⛈️", label: "Regnbyger og torden" },
  heavyrainshowersandthunder: { icon: "⛈️", label: "Kraftige regnbyger og torden" },
  lightsleet: { icon: "🌨️", label: "Lett sludd" },
  sleet: { icon: "🌨️", label: "Sludd" },
  heavysleet: { icon: "🌨️", label: "Kraftig sludd" },
  lightsleetshowers: { icon: "🌨️", label: "Lette sluddbyger" },
  sleetshowers: { icon: "🌨️", label: "Sluddbyger" },
  heavysleetshowers: { icon: "🌨️", label: "Kraftige sluddbyger" },
  lightsleetandthunder: { icon: "⛈️", label: "Lett sludd og torden" },
  sleetandthunder: { icon: "⛈️", label: "Sludd og torden" },
  heavysleetandthunder: { icon: "⛈️", label: "Kraftig sludd og torden" },
  lightsleetshowersandthunder: { icon: "⛈️", label: "Lette sluddbyger og torden" },
  sleetshowersandthunder: { icon: "⛈️", label: "Sluddbyger og torden" },
  heavysleetshowersandthunder: { icon: "⛈️", label: "Kraftige sluddbyger og torden" },
  lightsnow: { icon: "🌨️", label: "Lett snø" },
  snow: { icon: "❄️", label: "Snø" },
  heavysnow: { icon: "❄️", label: "Kraftig snø" },
  lightsnowshowers: { icon: "🌨️", label: "Lette snøbyger" },
  snowshowers: { icon: "❄️", label: "Snøbyger" },
  heavysnowshowers: { icon: "❄️", label: "Kraftige snøbyger" },
  lightsnowandthunder: { icon: "⛈️", label: "Lett snø og torden" },
  snowandthunder: { icon: "⛈️", label: "Snø og torden" },
  heavysnowandthunder: { icon: "⛈️", label: "Kraftig snø og torden" },
  lightsnowshowersandthunder: { icon: "⛈️", label: "Lette snøbyger og torden" },
  snowshowersandthunder: { icon: "⛈️", label: "Snøbyger og torden" },
  heavysnowshowersandthunder: { icon: "⛈️", label: "Kraftige snøbyger og torden" },
};

/**
 * Oversetter MET Norway `symbol_code` (f.eks. `snowshowers_day`, `clearsky_night`)
 * til norsk værbeskrivelse og ikon.
 */
export function describeWeatherSymbol(symbolCode: string | null | undefined): WeatherSymbolMeta {
  if (!symbolCode) {
    return { icon: "🌡️", label: "Ukjent vær" };
  }

  const normalized = symbolCode.trim().toLowerCase();
  const isNight = normalized.endsWith("_night");
  const baseCode = normalized.replace(/_(day|night|polartwilight)$/, "");
  const match = BASE_SYMBOL_MAP[baseCode];

  if (!match) {
    return { icon: "🌡️", label: "Ukjent vær" };
  }

  if (isNight && baseCode === "clearsky") {
    return { icon: "🌙", label: match.label };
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
