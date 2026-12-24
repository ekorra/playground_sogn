export interface SkiSpot {
  readonly id: string;
  readonly name: string;
  readonly area: string;
  readonly lat: number;
  readonly lon: number;
  readonly elevationM: number;
}

/**
 * Kuraterte skisteder og toppturmål innenfor SOGNDAL_BBOX med forhåndskjent høyde (moh.),
 * slik at hurtigvalg kan sende `altitude` direkte til /api/weather uten ekstra høydeoppslag.
 */
export const SOGNDAL_SKI_SPOTS: readonly SkiSpot[] = [
  {
    id: "hodlekve",
    name: "Hodlekve",
    area: "Sogndal Skisenter",
    lat: 61.285,
    lon: 6.993,
    elevationM: 475,
  },
  {
    id: "rindabotn",
    name: "Rindabotn",
    area: "Sogndalsdalen",
    lat: 61.3045,
    lon: 6.9685,
    elevationM: 1020,
  },
  {
    id: "togga",
    name: "Togga",
    area: "Sogndal",
    lat: 61.2533,
    lon: 7.0181,
    elevationM: 1189,
  },
  {
    id: "storehaugfjellet",
    name: "Storehaugfjellet",
    area: "Kaupanger / Sogndal",
    lat: 61.2981,
    lon: 7.2119,
    elevationM: 1169,
  },
  {
    id: "anestolen",
    name: "Anestølen",
    area: "Sogndalsdalen",
    lat: 61.3414,
    lon: 7.0436,
    elevationM: 450,
  },
  {
    id: "gunvordalsbreen",
    name: "Gunvordalsbreen",
    area: "Sogndalsdalen / Jostedalsbreen",
    lat: 61.343,
    lon: 6.924,
    elevationM: 1460,
  },
  {
    id: "frudalshesten",
    name: "Frudalshesten",
    area: "Fjærland / Sogndal",
    lat: 61.1836,
    lon: 6.7917,
    elevationM: 1527,
  },
] as const;
