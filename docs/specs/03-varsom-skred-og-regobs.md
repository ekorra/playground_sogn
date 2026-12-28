# Spec 03: Skredvarsel (Varsom) og observasjoner (Regobs)

**Status:** Done (PR #6 merget til main)  
**Fase:** 1 (MVP)  
**Backlog:** `task-004`

## Mål
Vise oppdatert **skredvarsel fra Varsom** for Sogndal / **Indre Sogn (`RegionId = 3029`)**, og plotte ferske **Regobs-observasjoner** direkte på kartet slik at de kan vurderes sammen med bratthetskart og utløpssoner.

## Verifiserte datakilder (gratis, åpent API)
1. **Varsom Avalanche Forecast API v6.3.2** (`https://api01.nve.no/hydrology/forecast/avalanche/v6.3.2/api`)
   - Region: **Indre Sogn** (`RegionId = 3029`, `TypeId = 10`, `TypeName = "A"`).
   - Endepunkt: `GET /AvalancheWarningByRegion/Detail/{regionId}/1/{fromDate}/{toDate}` med 3 dagers vindu (`i dag` til `i dag + 2` i `Europe/Oslo`-tid).
   - Merknader om datakontrakt:
     - `DangerLevel` på rotnivå er streng (`"0"`–`"5"`), mens `AvalancheProblems[].DangerLevel` er tall (`0`–`5`).
     - `ValidFrom`/`ValidTo` er lokale norske tidspunkter uten tidssone (`YYYY-MM-DDTHH:mm:ss`) og må vurderes i `Europe/Oslo`.
     - Tendensvarsler (`IsTendency: true`) returnerer `AvalancheProblems: null` og `AvalancheAdvices: null`.
     - `TriggerSenitivityPropagationDestuctiveSizeText` er feilstavet i NVE-API-et (vi leser begge stavemåter), og enkelte felter inneholder `\r\n` som trimmes.
     - `EmergencyWarning: "Ikke gitt"` normaliseres til `null`.
   - Lisens / kreditering: NLOD / CC BY 3.0 — *Varsler fra Snøskredvarslingen i Norge og www.varsom.no*.
2. **Regobs API v5** (`https://api.regobs.no/v5/Search`, `POST`)
   - Filtreres på snøskred (`SelectedGeoHazards: [10]`), norsk bokmål (`LangKey: 1`), `FromDtObsTime` / `ToDtObsTime`, `NumberOfRecords: 100`, `OrderBy: "DtObsTime"`, `AscendingOrder: false`.
   - Geografisk avgrensning via `Extent` (`TopLeft` / `BottomRight`) basert på `SOGNDAL_BBOX` fra `src/config/sogndal.ts`.
   - `Summaries[].RegistrationTID` og utfylte observasjonsblokker mappes til kategoriene `avalanche_activity`, `danger_sign`, `snow_cover`, `weather` og `general`.
   - `SnowSurfaceObservation.SnowDepth` og `NewSnowDepth24` er i **meter** og vises i hele centimeter (kontrollert mot 162 observasjoner 2026-12-28: snødybde 0,05–4, nysnø 0–0,3).
   - Kun `https://`-bilde-URL-er fra `UrlFormats` / `Url` godtas.
   - Lisens / kreditering: NLOD / CC BY 4.0 — *Observasjoner fra Varsom Regobs (regobs.no)* samt observatør (`NickName`), kompetansenivå, gruppe og evt. fotograf/copyright.

## API-endepunkter (server-side proxy)
> Skredvarsel og Regobs har en reserveløsning i nettleseren når serveren ikke får svar, se [Spec 25](25-skredvarsel-reserve-fra-nettleser.md).

- `GET /api/avalanche/forecast?regionId=<3001..3099>`
  - Standard `regionId`: `3029` (Indre Sogn). Ugyldig verdi gir `400` med `Cache-Control: no-store`.
  - Returnerer `AvalancheForecastResponse` med faregrad (`0`–`5`), hovedbudskap, gyldighetsperiode, utløpt-/tendens-status, skredproblemer (himmelretninger, høydebånd, utløserfølsomhet, størrelse, utbredelse), ferdselsråd, kreditering, ansvarsfraskrivelse og lenke til `varsom.no`.
  - Caching: 20 min in-memory TTL (`MemoryCache`), nøkkel per `(regionId, Oslo-dato)`, `Cache-Control: public, max-age=900, s-maxage=1200, stale-while-revalidate=3600` (avkortes mot midnatt i `Europe/Oslo` via `buildForecastCacheControl` i `src/lib/avalanche/validity.ts`, og `no-store` det siste sekundet før midnatt), `X-Cache: HIT|MISS|STALE`. Klienten oppdaterer ved datoskifte (`cache: "no-store"`), synlig fane (>30 min) og `online`, og vurderer utløp i klienten via `getForecastFreshness`.
  - Stale-fallback ved oppstrømsfeil (`200` + `stale: true` + `X-Cache: STALE`); `502` med `Cache-Control: no-store` dersom cache er tom.
- `GET /api/avalanche/observations?days=<1..14>&category=<all|avalanche_activity|danger_sign|snow_cover|weather|general>`
  - Standard: `days=3`, `category=all`. Ugyldige parametere gir `400` med `Cache-Control: no-store`.
  - Returnerer GeoJSON `FeatureCollection` (`RegobsObservationsResponse`) for Sogndal-regionen med `meta` (`days`, `category`, `totalCount`, `filteredCount`, `fetchedAt`, `stale`, `bbox`, `attribution`, `disclaimer`).
  - Caching: 7 min in-memory TTL per `days`-vindu (ufiltrert råsett caches slik at kategoribytte gjenbruker varm cache), `Cache-Control: public, max-age=300, s-maxage=420, stale-while-revalidate=1800`, `X-Cache: HIT|MISS|STALE`.
  - Stale-fallback ved oppstrømsfeil (`200` + `meta.stale: true` + `X-Cache: STALE`); `502` med `Cache-Control: no-store` dersom cache er tom.

## UI-arkitektur (integrert i `SogndalMap` på `/`)
- **Oppdatert i `task-022` (Spec 12 — Skred-tema):**
  - `src/components/themes/AvalancheTheme.tsx` og `src/hooks/useAvalancheForecast.ts` erstatter `AvalancheForecastCard` og `RegobsLayerControls` i både web- og mobilskallet (tidligere filer beholdes til opprydding i `task-032`).
  - Rekkefølge: nødvarsel → dagfaner (`role="tab"` til `task-028`) → `DangerBadge` (64 px; «?» for faregrad 0) → full `mainText` → åpne skredproblemer med `describeExpositions` (`src/lib/avalanche/expositions.ts`) og `AspectCompass` (utsatte sektorer vises i rødt `--color-aspect-danger` / `#DC2626` som hos Varsom, `aria-label` matcher synlig tekst; `causeName`/`summaryText` bak «Mer om problemet») → ferdselsråd → sammenfoldede «Svake lag og snødekke» → `varsom.no`-lenke → «Vis i kartet» (Bratthet, Utløpssoner med opasitet, Regobs) → direkte Regobs-liste → `RegobsDetailPanel` med «Tilbake» → ansvarsfraskrivelse.
  - På desktop i Skred-temaet vises `RegobsDetailPanel` inne i panelet (ikke som duplikat over kartet); i andre temaer vises det fortsatt via `MapDetailPanel`.
- **Lagrekkefølge (z-order):** Bakgrunnskart → Utløpssoner (KAST) → Bratthetskart → Regobs GeoJSON-punkter/clustere (`getFirstRegobsLayerId`, som inngår i felles `getFirstPointOverlayLayerId` i `SogndalMap` sammen med senere punktlag).
- **Regobs-kartlag (`regobs-map-layer.ts`, `RegobsDetailPanel`):**
  - Togglebart GeoJSON-punktlag med clustering (`clusterMaxZoom: 12`, `clusterRadius: 42`) og kategorifarger. Cluster-tallslag legges kun til når kartstilen har `glyphs`.
  - **Alder vises som gjennomsiktighet (`task-055`, `src/lib/avalanche/observation-age.ts`):** Fargen viser fortsatt type, mens dekkevnen avtar jevnt fra 100 % (ny) til 55 % (3 døgn) og 25 % (7 døgn eller eldre). Alderen er absolutt og uavhengig av valgt tidsrom. En klynge følger sin nyeste observasjon. Listen og detaljvisningen tones ikke ned, og en kort forklaring står under «Tidsrom».
  - Filter for tidsrom (**Siste 24t / 3 dager / 7 dager**) og observasjonstype (**Alle / Snøskredaktivitet / Faretegn / Snødekke / Vær / Generelt**), med tom-tilstand «Prøv 7 dager» når det er 0 treff.
  - Klikk på observasjon (i kartet eller direkte i listen) åpner detaljvisning med sammendrag, strukturerte detaljer, bilder (med fotograf/copyright), observatørkreditering og lenke til `https://www.regobs.no/Registration/{regId}`.
- **Alltid synlig ansvarsfraskrivelse:** *Alltid sjekk offisielt varsel på varsom.no og gjør egne vurderinger i fjellet.*

## Akseptansekriterier
- [x] Normaliserte typer i `src/types/avalanche.ts` og konfigurasjon i `src/config/avalanche.ts`.
- [x] `GET /api/avalanche/forecast` og `GET /api/avalanche/observations` med inputvalidering, caching og stale-fallback.
- [x] Kompakt skredvarsel-kort med faregrad (0–5), utvidbare detaljer og lenke til `varsom.no`.
- [x] Regobs-observasjoner plottet direkte i `SogndalMap` (over bratthetskart og utløpssoner) med clustering, tids-/kategorifilter, liste og detaljvisning med bilder og kreditering.
- [x] Gjenbrukbar MapLibre-lagmodul (`src/lib/avalanche/regobs-map-layer.ts`) med `getFirstRegobsLayerId` for konsistent lagrekkefølge.
- [x] Ansvarsfraskrivelse synlig for brukeren.
- [x] Enhetstester for mapping av faregrad, eksposisjon, høydebånd, utløpte varsler, Regobs-kategorier, koordinatvalidering og GeoJSON-konvertering.
- [x] Integrasjonstester for API-ruter med mockede Varsom/Regobs-svar (validering, caching, stale-fallback, feilhåndtering).
- [x] Godkjent Playwright E2E-test (`e2e/tests/avalanche.spec.ts`) med deterministisk mocking av Varsom, Regobs og API-validering.
