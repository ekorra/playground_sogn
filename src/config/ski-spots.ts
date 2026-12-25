export interface SkiSpot {
  readonly id: string;
  readonly name: string;
  readonly area: string;
  readonly lat: number;
  readonly lon: number;
  readonly elevationM: number;
  readonly sourceNote: string;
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
    sourceNote:
      "Sogndal Skisenter (samme punkt som kameraet hodlekve-skisenter), beholdt uendret (2026-12-25).",
  },
  {
    id: "rindabotn",
    name: "Rindabotn",
    area: "Sogndalsdalen",
    lat: 61.29176,
    lon: 6.9646,
    elevationM: 644,
    sourceNote:
      "Kartverket stedsnavn «Rindabotnen» og høydedata (2026-12-25).",
  },
  {
    id: "togga",
    name: "Togga",
    area: "Anestølsvatnet / Sogndalsdalen",
    lat: 61.33508,
    lon: 6.89296,
    elevationM: 1203,
    sourceNote:
      "Kartverket stedsnavn og høydedata (2026-12-25); topokart viser toppunkt 1205 moh.",
  },
  {
    id: "storehaugfjellet",
    name: "Storehaugfjellet",
    area: "Kaupanger / Sogndal",
    lat: 61.17275,
    lon: 7.12073,
    elevationM: 1146,
    sourceNote: "Kartverket stedsnavn og høydedata (2026-12-25).",
  },
  {
    id: "anestolen",
    name: "Anestølen",
    area: "Anestølsvatnet / Sogndalsdalen",
    lat: 61.36539,
    lon: 6.90802,
    elevationM: 444,
    sourceNote: "Kartverket stedsnavn og høydedata (2026-12-25).",
  },
  {
    id: "gunvordalsbreen",
    name: "Gunvordalsbreen",
    area: "Sogndalsdalen / Jostedalsbreen",
    lat: 61.31104,
    lon: 6.80099,
    elevationM: 1548,
    sourceNote: "Kartverket stedsnavn og høydedata (2026-12-25).",
  },
  {
    id: "frudalshesten",
    name: "Frudalshesten",
    area: "Frudalen / Anestølsvatnet",
    lat: 61.35819,
    lon: 6.82303,
    elevationM: 1550,
    sourceNote: "Kartverket stedsnavn og høydedata (2026-12-25).",
  },
] as const;

/** Standard referansested for nysnø i felles dagstripe når intet punkt er valgt (Spec 13, task-028). */
export const DAY_STRIP_REFERENCE_SPOT_ID = "rindabotn" as const;

export function getDayStripReferenceSpot(): SkiSpot {
  return (
    SOGNDAL_SKI_SPOTS.find((spot) => spot.id === DAY_STRIP_REFERENCE_SPOT_ID) ??
    SOGNDAL_SKI_SPOTS[0]
  );
}

