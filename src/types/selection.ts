/**
 * Én felles, gjensidig utelukkende valgmodell for kartet.
 * Kun ett objekt eller punkt kan være valgt om gangen.
 */
export type MapSelection =
  | { readonly kind: "none" }
  | {
      readonly kind: "point";
      readonly lat: number;
      readonly lng: number;
      readonly altitudeM: number | null; // kun når høyden er kjent på forhånd
      readonly label: string | null;
      readonly spotId: string | null;
    }
  | { readonly kind: "observation"; readonly regId: number }
  | { readonly kind: "station"; readonly stationId: string }
  | { readonly kind: "roadStation"; readonly stationId: string }
  | { readonly kind: "camera"; readonly cameraId: string };

export type PointSelection = Extract<MapSelection, { readonly kind: "point" }>;

export const EMPTY_SELECTION: MapSelection = { kind: "none" };

/**
 * Slår opp valgt entitet etter ID i gjeldende datasett.
 * Hvis ID-en midlertidig mangler i nytt datasett, beholdes forrige objekt
 * så lenge det har samme ID (`?? current`).
 */
export function resolveSelectedEntity<T>(
  selectedId: string | number | null,
  items: readonly T[],
  getId: (item: T) => string | number,
  previous: T | null,
): T | null {
  if (selectedId === null) {
    return null;
  }
  const match = items.find((item) => getId(item) === selectedId);
  if (match) {
    return match;
  }
  if (previous !== null && getId(previous) === selectedId) {
    return previous;
  }
  return null;
}
