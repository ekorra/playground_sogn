/**
 * Geografisk konfigurasjon for Sogndal-området.
 * Brukes som felles kilde for kartvisning, værstasjoner, kameraer og skredobservasjoner.
 */
export interface BoundingBox {
  readonly minLon: number;
  readonly minLat: number;
  readonly maxLon: number;
  readonly maxLat: number;
}

export const SOGNDAL_CENTER = {
  lng: 7.097,
  lat: 61.229,
  zoom: 10.5,
} as const;

export const SOGNDAL_BBOX: BoundingBox = {
  minLon: 6.45,
  minLat: 61.05,
  maxLon: 7.85,
  maxLat: 61.55,
};

/**
 * Sjekker om et koordinatpunkt ligger innenfor en gitt bounding box.
 */
export function isWithinBbox(
  lon: number,
  lat: number,
  bbox: BoundingBox = SOGNDAL_BBOX,
): boolean {
  return (
    lon >= bbox.minLon &&
    lon <= bbox.maxLon &&
    lat >= bbox.minLat &&
    lat <= bbox.maxLat
  );
}
