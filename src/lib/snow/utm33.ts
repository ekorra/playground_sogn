const WGS84_A = 6378137.0;
const WGS84_F = 1 / 298.257223563;
const WGS84_E2 = 2 * WGS84_F - WGS84_F * WGS84_F;
const WGS84_EP2 = WGS84_E2 / (1 - WGS84_E2);
const UTM_K0 = 0.9996;
const UTM33_CENTRAL_MERIDIAN_RAD = (15.0 * Math.PI) / 180;
const UTM_FALSE_EASTING = 500000.0;
const UTM_FALSE_NORTHING = 0.0;

export interface Utm33Coords {
  readonly x: number;
  readonly y: number;
}

/**
 * Konverterer WGS84 bredde-/lengdegrad til UTM sone 33N (EPSG:25833)
 * med ren TypeScript Transverse Mercator-projeksjon (ingen eksterne avhengigheter).
 */
export function wgs84ToUtm33(lat: number, lon: number): Utm33Coords {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    throw new RangeError(`Ugyldige koordinater: lat=${lat}, lon=${lon}`);
  }
  if (lat < -80 || lat > 84 || lon < -180 || lon > 180) {
    throw new RangeError(
      `Koordinater utenfor gyldig UTM33N-område: lat=${lat}, lon=${lon}`,
    );
  }

  const latRad = (lat * Math.PI) / 180;
  const lonRad = (lon * Math.PI) / 180;

  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);
  const tanLat = Math.tan(latRad);

  const n = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinLat * sinLat);
  const t = tanLat * tanLat;
  const c = WGS84_EP2 * cosLat * cosLat;
  const a = cosLat * (lonRad - UTM33_CENTRAL_MERIDIAN_RAD);

  const e4 = WGS84_E2 * WGS84_E2;
  const e6 = e4 * WGS84_E2;

  const m =
    WGS84_A *
    ((1 - WGS84_E2 / 4 - (3 * e4) / 64 - (5 * e6) / 256) * latRad -
      ((3 * WGS84_E2) / 8 + (3 * e4) / 32 + (45 * e6) / 1024) * Math.sin(2 * latRad) +
      ((15 * e4) / 256 + (45 * e6) / 1024) * Math.sin(4 * latRad) -
      ((35 * e6) / 3072) * Math.sin(6 * latRad));

  const a2 = a * a;
  const a3 = a2 * a;
  const a4 = a2 * a2;
  const a5 = a4 * a;
  const a6 = a4 * a2;

  const easting =
    UTM_FALSE_EASTING +
    UTM_K0 *
      n *
      (a +
        ((1 - t + c) * a3) / 6 +
        ((5 - 18 * t + t * t + 72 * c - 58 * WGS84_EP2) * a5) / 120);

  const northing =
    UTM_FALSE_NORTHING +
    UTM_K0 *
      (m +
        n *
          tanLat *
          (a2 / 2 +
            ((5 - t + 9 * c + 4 * c * c) * a4) / 24 +
            ((61 - 58 * t + t * t + 600 * c - 330 * WGS84_EP2) * a6) / 720));

  return {
    x: Math.round(easting),
    y: Math.round(northing),
  };
}

/**
 * Avrunder UTM 33N-koordinat til stabil 1 × 1 km cache-nøkkel (samme oppløsning som seNorge).
 */
export function utm33GridCellKey(x: number, y: number): string {
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new RangeError(`Ugyldige UTM33N-koordinater: x=${x}, y=${y}`);
  }
  return `${Math.floor(x / 1000)}:${Math.floor(y / 1000)}`;
}
