import {
  KARTVERKET_STEDSNAVN_BASE_URL,
  PLACES_ATTRIBUTION,
  PLACES_CACHE_MAX_ENTRIES,
  PLACES_CACHE_TTL_MS,
  PLACES_DEDUP_RADIUS_KM,
  PLACES_HITS_PER_MUNICIPALITY,
  PLACES_MAX_QUERY_LENGTH,
  PLACES_MAX_RESULTS,
  PLACES_MIN_QUERY_LENGTH,
  PLACES_UPSTREAM_TIMEOUT_MS,
  PLACES_USER_AGENT_FALLBACK,
  SOGNDAL_SEARCH_MUNICIPALITIES,
  isAllowedPlaceType,
  isPriorityPeakType,
} from "@/config/places";
import { SOGNDAL_SKI_SPOTS, type SkiSpot } from "@/config/ski-spots";
import { SOGNDAL_BBOX, isWithinBbox, type BoundingBox } from "@/config/sogndal";
import { MemoryCache } from "@/lib/cache";
import { distanceKm } from "@/lib/geo";

export interface PlaceResult {
  readonly id: string; // "spot:togga" eller "ssr:<stedsnummer>"
  readonly name: string;
  readonly type: string; // navneobjekttype, f.eks. "Fjell"
  readonly municipality: string | null;
  readonly lat: number;
  readonly lon: number;
  readonly elevationM: number | null; // kun kjent for egne skisteder
}

export interface PlaceSearchResponse {
  readonly query: string;
  readonly results: readonly PlaceResult[]; // maks 8
  readonly stale: boolean;
  readonly degraded?: boolean;
  readonly attribution: string;
}

export type PlaceCacheStatus = "HIT" | "MISS" | "STALE" | "FALLBACK" | "PARTIAL";

export interface PlaceSearchOutcome {
  readonly data: PlaceSearchResponse;
  readonly cacheStatus: PlaceCacheStatus;
}

export class PlacesUpstreamError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlacesUpstreamError";
  }
}

export interface KartverketNavnEntry {
  readonly skrivemåte?: unknown;
  readonly skrivemate?: unknown;
  readonly skrivemåtestatus?: unknown;
  readonly navnestatus?: unknown;
  readonly navneobjekttype?: unknown;
  readonly stedsnummer?: unknown;
  readonly stedstatus?: unknown;
  readonly kommuner?: ReadonlyArray<{
    readonly kommunenavn?: unknown;
    readonly kommunenummer?: unknown;
  }>;
  readonly representasjonspunkt?: {
    readonly nord?: unknown;
    readonly øst?: unknown;
    readonly ost?: unknown;
    readonly koordsys?: unknown;
  };
}

interface InternalPlaceCandidate {
  readonly place: PlaceResult;
  readonly nameRank: number; // 0 = spot, 1 = hovednavn+prioritert, 2 = hovednavn, 3 = øvrig
}

const EXCLUDED_STED_STATUS = new Set(["historisk", "utgått", "slettet"]);
const EXCLUDED_SPELLING_STATUS = new Set(["avslått", "historisk", "feilført"]);
const STRIPPED_QUERY_CHARS = /[*?&\u0000-\u001f\u007f]+/g;
const HAS_LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;

export const placesCache = new MemoryCache<readonly InternalPlaceCandidate[]>(
  PLACES_CACHE_MAX_ENTRIES,
);

export function clearPlacesCache(): void {
  placesCache.clear();
}

export function getPlaceSpotId(place: Pick<PlaceResult, "id">): string | null {
  return place.id.startsWith("spot:") ? place.id.slice(5) : null;
}

export function resolvePlacesUserAgent(
  envValue: string | undefined = process.env.MET_USER_AGENT,
): string {
  const trimmed = envValue?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : PLACES_USER_AGENT_FALLBACK;
}

export type QueryValidationResult =
  | { readonly ok: true; readonly query: string; readonly normalizedKey: string }
  | { readonly ok: false; readonly error: string };

/**
 * Validerer og renser søketekst fra `?q=`:
 * - trimmer og komprimerer mellomrom
 * - fjerner `*`, `?`, `&` og kontrolltegn
 * - krever 2–60 tegn og minst én bokstav eller ett siffer (støtter `æøå`)
 */
export function normalizePlaceQuery(rawQuery: string | null | undefined): QueryValidationResult {
  if (typeof rawQuery !== "string") {
    return { ok: false, error: "Søkeparameteren q mangler." };
  }

  const trimmed = rawQuery.trim();
  if (trimmed.length > PLACES_MAX_QUERY_LENGTH) {
    return {
      ok: false,
      error: `Søket kan være maks ${PLACES_MAX_QUERY_LENGTH} tegn.`,
    };
  }

  const cleaned = trimmed
    .replace(STRIPPED_QUERY_CHARS, "")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length < PLACES_MIN_QUERY_LENGTH) {
    return {
      ok: false,
      error: `Søket må være minst ${PLACES_MIN_QUERY_LENGTH} tegn.`,
    };
  }

  if (cleaned.length > PLACES_MAX_QUERY_LENGTH) {
    return {
      ok: false,
      error: `Søket kan være maks ${PLACES_MAX_QUERY_LENGTH} tegn.`,
    };
  }

  if (!HAS_LETTER_OR_DIGIT.test(cleaned)) {
    return {
      ok: false,
      error: "Søket må inneholde bokstaver eller tall.",
    };
  }

  return {
    ok: true,
    query: cleaned,
    normalizedKey: cleaned.toLocaleLowerCase("nb"),
  };
}

export function skiSpotToPlaceResult(spot: SkiSpot): PlaceResult {
  return {
    id: `spot:${spot.id}`,
    name: spot.name,
    type: "Turmål",
    municipality: spot.area,
    lat: spot.lat,
    lon: spot.lon,
    elevationM: spot.elevationM,
  };
}

export function getDefaultSkiSpotPlaces(): readonly PlaceResult[] {
  return SOGNDAL_SKI_SPOTS.map(skiSpotToPlaceResult);
}

/**
 * Matcher kuraterte skisteder lokalt slik at de alltid er søkbare,
 * også når Kartverket ikke svarer.
 */
export function searchLocalSkiSpots(normalizedQuery: string): readonly PlaceResult[] {
  const q = normalizedQuery.trim().toLocaleLowerCase("nb");
  if (!q) return getDefaultSkiSpotPlaces();
  return SOGNDAL_SKI_SPOTS.filter((spot) =>
    spot.name.toLocaleLowerCase("nb").includes(q),
  ).map(skiSpotToPlaceResult);
}

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function getKartverketEntryPriority(entry: KartverketNavnEntry): number {
  const nameStatus = asNonEmptyString(entry.navnestatus)?.toLocaleLowerCase("nb") ?? "";
  const spellingStatus =
    asNonEmptyString(entry.skrivemåtestatus)?.toLocaleLowerCase("nb") ?? "";

  if (nameStatus === "hovednavn" && spellingStatus.includes("prioritert")) {
    return 1;
  }
  if (nameStatus === "hovednavn") {
    return 2;
  }
  return 3;
}

/**
 * Tolker respons fra Kartverket Stedsnavn `/v1/navn`, filtrerer mot
 * `ALLOWED_PLACE_TYPES` og `bbox`, og utelater historiske/avslåtte skrivemåter.
 */
export function parseKartverketCandidates(
  payload: unknown,
  bbox: BoundingBox = SOGNDAL_BBOX,
): InternalPlaceCandidate[] {
  if (!payload || typeof payload !== "object") {
    return [];
  }
  const rawList = (payload as { navn?: unknown }).navn;
  if (!Array.isArray(rawList)) {
    return [];
  }

  const results: InternalPlaceCandidate[] = [];

  for (const item of rawList) {
    if (!item || typeof item !== "object") continue;
    const entry = item as KartverketNavnEntry;

    const stedStatus = asNonEmptyString(entry.stedstatus)?.toLocaleLowerCase("nb");
    if (stedStatus && EXCLUDED_STED_STATUS.has(stedStatus)) continue;

    const spellingStatus = asNonEmptyString(entry.skrivemåtestatus)?.toLocaleLowerCase("nb");
    if (spellingStatus && EXCLUDED_SPELLING_STATUS.has(spellingStatus)) continue;

    const name = asNonEmptyString(entry.skrivemåte) ?? asNonEmptyString(entry.skrivemate);
    const type = asNonEmptyString(entry.navneobjekttype);
    if (!name || !type || !isAllowedPlaceType(type)) continue;

    const rep = entry.representasjonspunkt;
    const lat = asFiniteNumber(rep?.nord);
    const lon = asFiniteNumber(rep?.øst ?? rep?.ost);
    if (lat === null || lon === null || !isWithinBbox(lon, lat, bbox)) continue;

    const rawMunicipality = Array.isArray(entry.kommuner) ? entry.kommuner[0] : undefined;
    const municipality = asNonEmptyString(rawMunicipality?.kommunenavn);

    const stedsnummer =
      typeof entry.stedsnummer === "number" && Number.isFinite(entry.stedsnummer)
        ? String(entry.stedsnummer)
        : asNonEmptyString(entry.stedsnummer);

    const id = stedsnummer
      ? `ssr:${stedsnummer}`
      : `ssr:${name.toLocaleLowerCase("nb")}:${lat.toFixed(4)}:${lon.toFixed(4)}`;

    results.push({
      place: {
        id,
        name,
        type,
        municipality,
        lat,
        lon,
        elevationM: null,
      },
      nameRank: getKartverketEntryPriority(entry),
    });
  }

  return results;
}

/**
 * Fjerner doble treff med samme navn (case-insensitive `nb`) innenfor 300 m.
 * Lokale skisteder og prioriterte hovednavn beholdes først.
 */
export function deduplicateCandidates(
  candidates: readonly InternalPlaceCandidate[],
  radiusKm: number = PLACES_DEDUP_RADIUS_KM,
): InternalPlaceCandidate[] {
  const ordered = [...candidates].sort((a, b) => a.nameRank - b.nameRank);
  const kept: InternalPlaceCandidate[] = [];

  for (const candidate of ordered) {
    const candidateNameLower = candidate.place.name.toLocaleLowerCase("nb");
    const duplicate = kept.some((existing) => {
      if (existing.place.id === candidate.place.id) return true;
      if (existing.place.name.toLocaleLowerCase("nb") !== candidateNameLower) {
        return false;
      }
      return (
        distanceKm(
          existing.place.lat,
          existing.place.lon,
          candidate.place.lat,
          candidate.place.lon,
        ) <= radiusKm
      );
    });
    if (!duplicate) {
      kept.push(candidate);
    }
  }

  return kept;
}

/**
 * Rangering etter Spec 15:
 * 1) egne skisteder (`spot:`)
 * 2) navn som starter med søketeksten
 * 3) fjell og topper foran andre typer
 * 4) alfabetisk på norsk (`nb`)
 */
export function rankPlaces(
  places: readonly PlaceResult[],
  normalizedQuery: string,
  maxResults: number = PLACES_MAX_RESULTS,
): PlaceResult[] {
  const q = normalizedQuery.trim().toLocaleLowerCase("nb");

  return [...places]
    .sort((a, b) => {
      const aIsSpot = a.id.startsWith("spot:");
      const bIsSpot = b.id.startsWith("spot:");
      if (aIsSpot !== bIsSpot) return aIsSpot ? -1 : 1;

      const aStarts = a.name.toLocaleLowerCase("nb").startsWith(q);
      const bStarts = b.name.toLocaleLowerCase("nb").startsWith(q);
      if (aStarts !== bStarts) return aStarts ? -1 : 1;

      const aIsPeak = isPriorityPeakType(a.type);
      const bIsPeak = isPriorityPeakType(b.type);
      if (aIsPeak !== bIsPeak) return aIsPeak ? -1 : 1;

      return a.name.localeCompare(b.name, "nb");
    })
    .slice(0, maxResults);
}

export function buildKartverketSearchUrl(
  normalizedQuery: string,
  municipalityCode: string,
): string {
  const url = new URL(KARTVERKET_STEDSNAVN_BASE_URL);
  // Spec 15: bruk fuzzy=false med jokertegn * på slutten for å bevare kommunefilteret.
  url.searchParams.set("sok", `${normalizedQuery}*`);
  url.searchParams.set("fuzzy", "false");
  url.searchParams.set("utkoordsys", "4258");
  url.searchParams.set("treffPerSide", String(PLACES_HITS_PER_MUNICIPALITY));
  url.searchParams.set("side", "1");
  url.searchParams.set("kommunenummer", municipalityCode);
  return url.toString();
}

export function mergeAndRankPlaces(
  localSpots: readonly PlaceResult[],
  remoteCandidates: readonly InternalPlaceCandidate[],
  normalizedQuery: string,
  maxResults: number = PLACES_MAX_RESULTS,
): PlaceResult[] {
  const spotCandidates: InternalPlaceCandidate[] = localSpots.map((place) => ({
    place,
    nameRank: 0,
  }));
  const deduped = deduplicateCandidates([...spotCandidates, ...remoteCandidates]);
  return rankPlaces(
    deduped.map((item) => item.place),
    normalizedQuery,
    maxResults,
  );
}

export interface SearchPlacesOptions {
  readonly fetchFn?: typeof fetch;
  readonly now?: number;
  readonly timeoutMs?: number;
  readonly bbox?: BoundingBox;
  readonly municipalities?: readonly { readonly code: string }[];
}

/**
 * Henter stedsnavn fra Kartverket (alle overlappende kommuner i parallell),
 * slår sammen med lokale skisteder og cacher vellykkede svar i 24 t (maks 500 nøkler).
 */
export async function searchPlaces(
  query: string,
  normalizedKey: string,
  options: SearchPlacesOptions = {},
): Promise<PlaceSearchOutcome> {
  const fetchFn = options.fetchFn ?? fetch;
  const now = options.now ?? Date.now();
  const timeoutMs = options.timeoutMs ?? PLACES_UPSTREAM_TIMEOUT_MS;
  const bbox = options.bbox ?? SOGNDAL_BBOX;
  const municipalities = options.municipalities ?? SOGNDAL_SEARCH_MUNICIPALITIES;

  const localSpots = searchLocalSkiSpots(normalizedKey);
  const cached = placesCache.get(normalizedKey, now);

  if (cached && !cached.stale) {
    return {
      data: {
        query,
        results: mergeAndRankPlaces(localSpots, cached.value, normalizedKey),
        stale: false,
        attribution: PLACES_ATTRIBUTION,
      },
      cacheStatus: "HIT",
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const userAgent = resolvePlacesUserAgent();

  try {
    const settled = await Promise.allSettled(
      municipalities.map(async (muni) => {
        const url = buildKartverketSearchUrl(normalizedKey, muni.code);
        const response = await fetchFn(url, {
          headers: {
            Accept: "application/json",
            "User-Agent": userAgent,
          },
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(`Kartverket HTTP ${response.status}`);
        }
        const payload = (await response.json()) as unknown;
        if (!payload || typeof payload !== "object" || !Array.isArray((payload as { navn?: unknown }).navn)) {
          throw new Error("Ugyldig JSON-format fra Kartverket");
        }
        return parseKartverketCandidates(payload, bbox);
      }),
    );

    const remoteCandidates: InternalPlaceCandidate[] = [];
    let succeededCount = 0;

    for (const entry of settled) {
      if (entry.status === "fulfilled") {
        succeededCount += 1;
        remoteCandidates.push(...entry.value);
      }
    }

    if (succeededCount === 0) {
      if (cached) {
        return {
          data: {
            query,
            results: mergeAndRankPlaces(localSpots, cached.value, normalizedKey),
            stale: true,
            attribution: PLACES_ATTRIBUTION,
          },
          cacheStatus: "STALE",
        };
      }
      if (localSpots.length > 0) {
        return {
          data: {
            query,
            results: rankPlaces(localSpots, normalizedKey),
            stale: true,
            degraded: true,
            attribution: PLACES_ATTRIBUTION,
          },
          cacheStatus: "FALLBACK",
        };
      }
      throw new PlacesUpstreamError("Kartverkets stedsnavn-API er utilgjengelig akkurat nå.");
    }

    const isPartial = succeededCount < municipalities.length;
    const dedupedRemote = deduplicateCandidates(remoteCandidates);

    if (!isPartial) {
      placesCache.set(normalizedKey, dedupedRemote, PLACES_CACHE_TTL_MS, now);
    }

    return {
      data: {
        query,
        results: mergeAndRankPlaces(localSpots, dedupedRemote, normalizedKey),
        stale: isPartial,
        ...(isPartial ? { degraded: true } : {}),
        attribution: PLACES_ATTRIBUTION,
      },
      cacheStatus: isPartial ? "PARTIAL" : "MISS",
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export interface MatchHighlightPart {
  readonly text: string;
  readonly match: boolean;
}

/**
 * Deler opp et stedsnavn slik at treffet kan fremheves med skriftvekt (ikke farge).
 */
export function splitMatchHighlight(
  text: string,
  query: string,
): MatchHighlightPart[] {
  const trimmed = query.trim();
  if (!trimmed) {
    return [{ text, match: false }];
  }

  const lowerText = text.toLocaleLowerCase("nb");
  const lowerQuery = trimmed.toLocaleLowerCase("nb");
  const index = lowerText.indexOf(lowerQuery);
  if (index === -1 || lowerText.length !== text.length) {
    return [{ text, match: false }];
  }

  const parts: MatchHighlightPart[] = [];
  if (index > 0) {
    parts.push({ text: text.slice(0, index), match: false });
  }
  parts.push({
    text: text.slice(index, index + trimmed.length),
    match: true,
  });
  const end = index + trimmed.length;
  if (end < text.length) {
    parts.push({ text: text.slice(end), match: false });
  }
  return parts;
}
