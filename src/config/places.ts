/**
 * Konfigurasjon for stedssøk via Kartverkets åpne Stedsnavn-API (Spec 15, task-030).
 *
 * Endepunktet ble flyttet fra `ws.geonorge.no/stedsnavn/v1` til
 * `api.kartverket.no/stedsnavn/v1` medio desember 2023 (verifisert via
 * Kartverkets Swagger-dokumentasjon). Direkte kall til `api.kartverket.no`
 * kunne ikke kjøres i remote VM (tillatelsestimeout), så typelisten bør
 * dobbeltsjekkes mot `GET /stedsnavn/v1/navneobjekttyper` etter deploy.
 */

export const KARTVERKET_STEDSNAVN_BASE_URL =
  "https://api.kartverket.no/stedsnavn/v1/navn";

export const PLACES_ATTRIBUTION = "Stedsnavn: © Kartverket";
export const PLACES_USER_AGENT_FALLBACK =
  "playground-sogn/0.1 (https://github.com/ekorra/playground_sogn; place-search)";

export const PLACES_MIN_QUERY_LENGTH = 2;
export const PLACES_MAX_QUERY_LENGTH = 60;
export const PLACES_MAX_RESULTS = 8;
export const PLACES_DEDUP_RADIUS_KM = 0.3;
export const PLACES_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 timer
export const PLACES_CACHE_MAX_ENTRIES = 500;
export const PLACES_UPSTREAM_TIMEOUT_MS = 4000;
export const PLACES_HITS_PER_MUNICIPALITY = 100;

export interface SearchMunicipality {
  readonly code: string;
  readonly name: string;
}

/**
 * Kommuner i Vestland (fylke 46) som overlapper `SOGNDAL_BBOX`
 * (`6.45–7.85°Ø`, `61.05–61.55°N`). Kommunenummer er kontrollert mot
 * Kartverket/Regjeringen/SNL for 2024–2026-inndelingen. Alle treff filtreres
 * til slutt strengt mot `SOGNDAL_BBOX`.
 */
export const SOGNDAL_SEARCH_MUNICIPALITIES: readonly SearchMunicipality[] = [
  { code: "4640", name: "Sogndal" }, // inkl. tidl. Leikanger og Balestrand
  { code: "4644", name: "Luster" }, // Hafslo, Gaupne, Jostedalen, Turtagrø
  { code: "4639", name: "Vik" }, // Vikøyri, Vangsnes, Fresvik, Feios
  { code: "4642", name: "Lærdal" }, // Lærdalsøyri og nordre Lærdal
  { code: "4643", name: "Årdal" }, // Årdalstangen og Øvre Årdal
  { code: "4641", name: "Aurland" }, // nordligste grense mot Sognefjorden/Lærdal
  { code: "4647", name: "Sunnfjord" }, // Kjøsnesfjorden / østre Jølster
  { code: "4638", name: "Høyanger" }, // vestlig grense mot Balestrand/Vik
] as const;

/**
 * Tillatte `navneobjekttype`-verdier (hviteliste) etter kategoriene i Spec 15:
 * fjell, topper, egger, rygger, botner, daler, skar, breer, vann, støler,
 * hytter, skisteder og tettsteder.
 *
 * Eiendom, gårdsnavn (`Bruk`, `Gård`, `Gardsbruk`, `Eiendom`, `Teig`) og
 * adresser (`Adresse`, `Gate`, `Veg`) er bevisst utelatt.
 *
 * Verifisert ordrett mot Geonorge Objektkatalog / Spec 15-kontroll:
 * `Botn`, `topp`, `tjern`, `turisthytte`, `skiheis`, `tettsted`.
 * Øvrige verdier følger SSR/SOSI-terminologi og matches uavhengig av stor/liten bokstav.
 */
export const ALLOWED_PLACE_TYPES: readonly string[] = [
  // Fjell og topper
  "Fjell",
  "Fjelltopp",
  "Topp",
  "Tind",
  "Nut",
  "Berg",
  "Høyde",
  "Hø",
  "Varde",
  "Utsiktspunkt",
  // Egger og rygger
  "Egg",
  "Rygg",
  "Kam",
  // Botner, daler og skar
  "Botn",
  "Dal",
  "Dalføre",
  "Skar",
  "Pass",
  // Breer
  "Bre",
  "Isbre",
  "Bretunge",
  // Vann
  "Innsjø",
  "Vann",
  "Vatn",
  "Tjern",
  // Støler og hytter
  "Seter",
  "Støl",
  "Turisthytte",
  "Hytte",
  "Fjellstue",
  // Skisteder
  "Skianlegg",
  "Skisenter",
  "Alpinanlegg",
  "Skiheis",
  "Skibakke",
  // Tettsteder og bygder
  "Tettsted",
  "By",
  "Bygd",
  "Grend",
  "Tettbebyggelse",
] as const;

/** Typer som rangeres foran øvrige typer (fjell, topper, egger og rygger). */
export const PRIORITY_PEAK_TYPES: readonly string[] = [
  "Fjell",
  "Fjelltopp",
  "Topp",
  "Tind",
  "Nut",
  "Egg",
  "Rygg",
  "Kam",
] as const;

const ALLOWED_PLACE_TYPE_SET = new Set(
  ALLOWED_PLACE_TYPES.map((value) => value.toLocaleLowerCase("nb")),
);

const PRIORITY_PEAK_TYPE_SET = new Set(
  PRIORITY_PEAK_TYPES.map((value) => value.toLocaleLowerCase("nb")),
);

export function isAllowedPlaceType(rawType: string | null | undefined): boolean {
  if (!rawType) return false;
  const normalized = rawType.trim().toLocaleLowerCase("nb");
  return ALLOWED_PLACE_TYPE_SET.has(normalized);
}

export function isPriorityPeakType(rawType: string | null | undefined): boolean {
  if (!rawType) return false;
  const normalized = rawType.trim().toLocaleLowerCase("nb");
  return PRIORITY_PEAK_TYPE_SET.has(normalized);
}
