# Spec 09: Snøkartlag (aggregert snø og snø fremover) med tidsslider, periodevelger og punkt-snødybde

**Status:** Implemented  
**Fase:** 1 / 2 (Kartutvidelse — gratis-først)  
**Backlog:** `task-012`

## Mål
Gi brukeren interaktive snøkartlag rett i `SogndalMap` (uten eksterne lenker eller betalte værtjenester) med:
1. **Aggregert snø (snødybde & nysnø):** Kartlag og punktdata for total snødybde og akkumulert nysnø over valgt periode.
2. **Snø fremover (prognose):** Kartlag og punktdata for forventet snødybde og kommende nysnø fremover i tid.
3. **10-dagers tidsslider + fri `fra`–`til`-periodevelger:** Rask 10-dagers slider for begge modus, samt mulighet til å velge en vilkårlig `fra`–`til`-periode slik at brukeren kan hente så lang periode de ønsker (f.eks. siste 30 dager, hele sesongen eller historikk + prognose).
4. **Klikk i kart for snødybde:** Klikk på et hvilket som helst punkt i kartet viser modellert snødybde (`cm`), akkumulert nysnø (`cm`), netto endring (`Δ cm`) og dag-for-dag utvikling for både aggregert snø og snø fremover.

## Verifiserte datakilder (100 % gratis, åpen NLOD / CC BY 3.0)
1. **NVE seNorge Snø og klima WMS (`https://kart.nve.no/enterprise/services/seNorgeGrid_png/ImageServer/WMSServer`)**
   - Åpent OGC WMS-endepunkt uten autentisering (NLOD), 1 × 1 km høydekorrigert rutenett over hele Norge (samme grunnlag som `senorge.no` og `xgeo.no`).
   - Leverer daglige rasterkart for snødybde (`sd`) og nysnø (`sdfsw` / `sdfsw3d` / `sdfsw7d`) inkludert prognosedager.
   - *Verifiserte endepunktdetaljer:* Se `## Verifiserte endepunktdetaljer (2026-12-23)` og `src/config/snow-layers.ts` for eksakte WMS-lagnavn (`sd`, `sdfsw`), `TIME`-format og fargeskalaer.
   - Kalles via vår egen server-side flisproxy (`/api/tiles/senorge/[theme]/[date]/[z]/[x]/[y]`) med `MemoryCache` (samme arkitekturmønster som `/api/tiles/nve-runout/[z]/[x]/[y]`).
2. **NVE GridTimeSeries API — GTS (`https://gts.nve.no/api`)**
   - Åpent REST-API uten autentisering (NLOD / CC BY 3.0):
     `GET /GridTimeSeries/{x}/{y}/{startdato}/{sluttdato}/{temalag}.json`
   - Tar `x`, `y` i **UTM sone 33N (`EPSG:25833`)** og datoer på format `YYYY-MM-DD`.
   - Verifiserte temalag:
     - `sd` — **Snødybde** (`cm`, total/aggregert snødybde per døgn, inkl. historikk tilbake til 1957 og prognose opptil +9 dager fremover).
     - `sdfsw` — **Nysnødybde (1 døgn)** (`cm`, nysnø per døgn; summeres over vilkårlig `fra`–`til`-periode for å gi eksakt akkumulert nysnø for perioden).
     - Valgfrie tilleggslag ved behov: `swe` (snømengde i mm vannekvivalent) og `lwc` (snøtilstand / tørr–våt snø).
   - Returnerer `Altitude` (gjennomsnittlig moh. for 1 × 1 km-gridcellen), `Unit`, `NoDataValue`, `StartDate`, `EndDate` og `Data[]`.
   - **Prognosehorisont:** NVE seNorge/xGeo leverer opptil **9 dager fremover** fra i dag (`Dag 0 = i dag` t.o.m. `Dag +9` = **10 dager** på prognose-slideren).

## Delte datakontrakter (`src/types/snow.ts`)
- `SnowMapMode = "aggregated" | "forecast"`
- `SnowLayerTheme = "sd" | "sdfsw"` (Snødybde / Nysnø)
- `SnowDailyPoint`:
  - `date: string` (`YYYY-MM-DD`)
  - `snowDepthCm: number | null` (`sd`)
  - `freshSnowCm: number | null` (`sdfsw`)
  - `isForecast: boolean` (`date > todayEuropeOslo`)
- `SnowPointResponse`:
  - `location: { lat: number; lon: number; utm33X: number; utm33Y: number; gridAltitudeM: number | null }`
  - `period: { from: string; to: string; days: number }`
  - `summary`:
    - `startSnowDepthCm: number | null`
    - `endSnowDepthCm: number | null`
    - `snowDepthChangeCm: number | null`
    - `totalFreshSnowCm: number | null` (sum av `sdfsw` over hele `from..to`)
    - `forecastFreshSnowCm: number | null` (sum av `sdfsw` for `isForecast === true` i perioden)
    - `maxSnowDepthCm: number | null`
  - `daily: readonly SnowDailyPoint[]`
  - `fetchedAt: string`, `stale: boolean`, `attribution: string`

## API-endepunkter (server-side proxy & caching)
1. **`GET /api/tiles/senorge/[theme]/[date]/[z]/[x]/[y]`**
   - Validerer `theme` (`sd` | `sdfsw`), `date` (`YYYY-MM-DD`, innenfor gyldig seNorge-intervall fra 1960 til `i dag + 9`), samt `z/x/y` (samme validering som `map-tiles.ts`).
   - Konverterer `{z}/{x}/{y}` til WebMercator-`BBOX` (`EPSG:3857`) og henter 256×256 transparent PNG fra NVE `seNorgeGrid_png` WMS med `TIME=<date>`.
   - Caching:
     - Historiske datoer (`date < today`): lang cache (**24 timer** in-memory + `Cache-Control: public, max-age=43200`).
     - Dagens dato og prognosedager (`date >= today`): **30 minutter** in-memory + `Cache-Control: public, max-age=900, stale-while-revalidate=1800`.
2. **`GET /api/snow/point?lat=<lat>&lon=<lon>&from=<YYYY-MM-DD>&to=<YYYY-MM-DD>`**
   - Validerer `lat` (`[57, 72]`), `lon` (`[4, 32]`, Norge), og datointervall (`from <= to`, `to <= today + 9 dager`, maks spenn f.eks. **366 dager** per enkeltspørring for stabil ytelse; ugyldige parametere gir `400` med `Cache-Control: no-store`).
   - Konverterer WGS84 `(lat, lon)` → **UTM 33N (`EPSG:25833`)** via ren TypeScript-projeksjonsfunksjon (`src/lib/snow/utm33.ts`, ingen eksterne binærpakker).
   - Henter `sd` og `sdfsw` parallelt fra `https://gts.nve.no/api/GridTimeSeries/{x}/{y}/{from}/{to}/{theme}.json`, filtrerer ut `NoDataValue` (`65535` / negativ sentinel) og beregner sammendraget (`summary` + `daily[]`).
   - Caching: `MemoryCache` per avrundet UTM33-celle (`1000 m`-grid) + `from/to` (**15 min** hvis perioden inkluderer i dag/prognose, **6 timer** for ren historikk), med `stale: true`-fallback ved oppstrømsfeil.

## UI-krav (integrert i `SogndalMap` uten Windy-lenke)
- **Snølag-kontroll (av som standard):**
  - Togglebart kartlag for **Snøkart (NVE seNorge)** i kartkontrollene (med opasitetskontroll og tegnforklaring i `MapLegend` når aktivt).
  - **Modusvelger:**
    - **Aggregert snø** (standard: total snødybde `sd` + akkumulert nysnø over valgt periode)
    - **Snø fremover** (prognose for kommende snødybde og nysnø)
  - **10-dagers tidsslider (for begge modus):**
    - I **Aggregert snø**: 10-dagers slider bakover fra sluttdato (f.eks. `i dag - 9` til `i dag`) med tydelig datovisning og spill/pause eller steg-knapper (`←` / `→`).
    - I **Snø fremover**: 10-dagers slider fremover (`i dag` til `i dag + 9`) med tydelig merking av prognosedager.
    - Drag/endring av slideren oppdaterer kartflisene (debouncet) og fremhever valgt dag i punkt-panelet dersom et punkt er valgt.
  - **Fri `fra`–`til`-periodevelger:**
    - To datovelgere (`Fra dato` og `Til dato`) pluss hurtigvalg (f.eks. `10 d`, `30 d`, `Sesong`, `+10 d fremover`) slik at brukeren kan velge en så lang periode de vil (innenfor gyldig område fra 1960 til `i dag + 9`).
- **Klikk i kart for snødybde (begge modus):**
  - Når snølaget er aktivt og brukeren klikker på kartet (uten å treffe Regobs-/Vegvesen-/kamera- eller Frost-stasjonsmarkører), har punkt-snødybde (`/api/snow/point`) prioritet over fritt værklikk (`/api/weather`): en punktmarkør plasseres og `GET /api/snow/point` hentes for valgt `fra`–`til`-periode. (Når snølaget er avslått, går fritt kartklikk til `/api/weather`.)
  - Kompakt **Snødybde-detaljpanel (`SnowPointDetailPanel`)** viser:
    - Koordinater og grid-høyde (`moh.` fra NVE seNorge)
    - **Snødybde på valgt slider-dag (`cm`)** + evt. forskjell fra startdato (`Δ cm`)
    - **Aggregert nysnø i valgt `fra`–`til`-periode (`cm`)** (og separat linje for **forventet nysnø fremover** når perioden dekker prognosedager)
    - Kompakt dag-for-dag stolpe-/linjevisning med tydelig skille mellom observert/modellert historikk og prognose
    - Kreditering: *Snødata: © NVE / seNorge (NLOD)*.
  - Koordineres med øvrige detaljpaneler i `SogndalMap` (Regobs, Vegvesen, Vær) slik at UI-et forblir ryddig.

## Verifiserte endepunktdetaljer (2026-12-23)
- **NVE seNorge WMS (`GetCapabilities` + `GetMap`):** WMS `1.3.0`, lagnavn `sd` (snødybde) og `sdfsw` (nysnødybde 1 døgn), `CRS=EPSG:3857` fungerer direkte i `GetMap`, `TIME=YYYY-MM-DD` (ISO8601 `P1D`), `FORMAT=image/png`, `TRANSPARENT=TRUE` (256×256 RGBA PNG).
- **Fargeskalaer (`SENORGE_SD_LEGEND` / `SENORGE_SDFSW_LEGEND`):** Verifisert mot live WMS-fliser og matchet mot GTS-punktverdier i `src/config/snow-layers.ts`.
- **NVE GTS (`GridTimeSeries`):** `PrognoseStartDate` kan returnere `null`, så prognosedager klassifiseres strengt via `date > todayEuropeOslo`. Prognosehorisonten er bekreftet til `i dag + 9 dager` (fra dag +10 returneres `NoDataValue: 65535`). Koordinater uten gridcelle (vann/fjord) gir HTTP `400` med `"No cell exists"` og mappes til HTTP `404` med norsk brukermelding i `/api/snow/point`.

## Akseptansekriterier og testkrav
- [x] Delte typer i `src/types/snow.ts` og ren WGS84 → UTM33N-konvertering i `src/lib/snow/utm33.ts`.
- [x] `GET /api/tiles/senorge/[theme]/[date]/[z]/[x]/[y]` med parametervalidering, caching og feilhåndtering.
- [x] `GET /api/snow/point` mot NVE GTS (`sd` og `sdfsw`) med `fra`–`til`-validering, aggregering, caching og `stale: true`-fallback.
- [x] Interaktivt snølag i `SogndalMap` (av som standard) med modus (**Aggregert snø** / **Snø fremover**), **10-dagers slider**, fri **`fra`–`til`-periodevelger**, tegnforklaring og klikk-i-kartet for snødybde i begge modus.
- [x] Ingen eksterne Windy-lenker eller betalte API-nøkler.
- [x] Enhets- og integrasjonstester i `tests/unit/` og `tests/integration/` (UTM33-projeksjon, dato-/periodevalidering, GTS-parsing og summering av `sdfsw`/`NoDataValue`, flisproxy-cache og stale-fallback).
- [x] `e2e/` holdes urørt uten eksplisitt godkjenning, og `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og `npm run test:e2e` passerer grønt.

*Oppdatert i `task-023` (Spec 12):* UI-et bruker `src/components/themes/SnowTheme.tsx`, `src/components/ui/SnowBars.tsx` og `src/components/snow/SnowDailyTable.tsx` med standard blandet periode `-9..+6` dager og «beregnet» ordbruk; `SnowPointDetailPanel` gjenbruker de samme graf-/tabellkomponentene frem til `task-029`, og `e2e/tests/snow.spec.ts` dekker flyten (godkjent av bruker).
