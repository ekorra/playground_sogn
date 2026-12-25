# Spec 02: Værvarsel (MET / Yr) og live målestasjoner (Frost)

**Status:** Implemented  
**Fase:** 1 (MVP)  
**Backlog:** `task-003`

## Mål
Gi skikjørere i Sogndal høydekorrigert **timesvarsel fra MET Norway / Yr** — både via hurtigvalg for kjente skisteder/topper og ved fritt klikk hvor som helst i kartet — samt **live måledata** (lufttemperatur, vind/vindkast, snødybde og nedbør) fra nærliggende værstasjoner direkte i `SogndalMap`.

## Verifiserte datakilder (gratis)
1. **MET Norway Locationforecast 2.0 (`https://api.met.no/weatherapi/locationforecast/2.0/complete`)**
   - Krever identifiserende `User-Agent`-header (`MET_USER_AGENT` fra miljøvariabel, med trygg server-fallback `playground-sogn/0.1 (https://github.com/ekorra/playground_sogn)`; generiske nettleser-/curl-strenger er ikke tillatt).
   - Krever maks 4 desimaler i `lat`/`lon` og **minimum 30 minutters caching** for nordiske koordinater (samt respekt for oppstrøms `Expires`-header dersom den angir lengre levetid).
   - Støtter heltallsparameteren `altitude` (moh.) for betydelig mer nøyaktig temperatur- og nedbørsvarsel i bratt vestlandsterreng.
   - Bruker `complete`-varianten for å få vindkast (`wind_speed_of_gust`), som typisk dekker de første ~60 timene i Norden (deretter er `null` riktig). Kun normalisert `PointWeatherForecast` caches — ikke rårespons.
   - Lisens / kreditering: CC BY 4.0 — *Data fra MET Norway / Yr*.
2. **Kartverket Høydedata API (`https://ws.geonorge.no/hoydedata/v1/punkt`)**
   - Åpent API uten autentisering (`?nord=<lat>&ost=<lon>&koordsys=4258`), brukt på serversiden til å slå opp eksakt terrenghøyde (`punkter[0].z` i meter NN2000, klampet til `>= 0`) når `altitude` ikke er eksplisitt oppgitt.
   - Ved nettverksfeil/timeout (`2.5 s`) eller manglende verdi faller `GET /api/weather` sømløst tilbake til METs innebygde modellhøyde (`geometry.coordinates[2]`) uten å feile forespørselen.
   - Lisens / kreditering: CC BY 4.0 — *Høyde: © Kartverket*.
3. **MET Frost API v0 (`https://frost.met.no`)**
   - Autentiseres kun på serversiden via `FROST_CLIENT_ID` med HTTP Basic Auth (`Authorization: Basic base64("${clientId}:")`). `FROST_CLIENT_ID` skal aldri eksponeres til klient eller i logger/feilmeldinger.
   - Stasjonskatalog: `GET /sources/v0.jsonld?types=SensorSystem&geometry=POLYGON((minLon minLat, minLon maxLat, maxLon maxLat, maxLon minLat, minLon minLat))&validtime=now&fields=id,name,geometry,masl`.
   - Siste målinger: `GET /observations/v0.jsonld?sources=<id1,id2,...>&referencetime=latest&elements=air_temperature,wind_speed,wind_from_direction,max(wind_speed_of_gust%20PT1H),surface_snow_thickness,sum(precipitation_amount%20PT1H)`.
   - Merk: Frost returnerer HTTP `412` (eller `404`) dersom ingen av de forespurte stasjonene har data for elementkombinasjonen. Dette skal håndteres som en tom observasjonsliste (`[]`), ikke som oppstrømsfeil. Parallelle sensorer på samme stasjon dedupliseres (foretrekk `timeSeriesId === 0` og nyeste `referenceTime`).
   - Dersom `FROST_CLIENT_ID` ikke er satt i miljøet (f.eks. lokal dev eller CI), skal `GET /api/stations` returnere HTTP `200` med `{ configured: false, stale: false, stations: [], ... }` slik at kartet og UI fungerer feilfritt.
   - Lisens / kreditering: CC BY 4.0 — *Måledata fra MET Norway Frost API*.

## Kuraterte skisteder / topper (`src/config/ski-spots.ts`)
Hurtigvalg innenfor `SOGNDAL_BBOX` med forhåndskjent høyde (`elevationM`), slik at hurtigvalg sender `altitude` direkte uten ekstra oppslag (kontrollert mot Kartverket 2026-12-25, se Spec 11; Hodlekve beholdt på skisenteret):
- **Hodlekve** (Sogndal Skisenter — `61.2850°N, 6.9930°E`, `475 moh.`)
- **Rindabotn** (Sogndalsdalen — `61.2918°N, 6.9646°E`, `644 moh.`, Kartverket «Rindabotnen»)
- **Togga** (Anestølsvatnet / Sogndalsdalen — `61.3351°N, 6.8930°E`, `1203 moh.`)
- **Storehaugfjellet** (Kaupanger / Sogndal — `61.1728°N, 7.1207°E`, `1146 moh.`)
- **Anestølen** (Anestølsvatnet / Sogndalsdalen — `61.3654°N, 6.9080°E`, `444 moh.`)
- **Gunvordalsbreen** (Sogndalsdalen / Jostedalsbreen — `61.3110°N, 6.8010°E`, `1548 moh.`)
- **Frudalshesten** (Frudalen / Anestølsvatnet — `61.3582°N, 6.8230°E`, `1550 moh.`)

## API-endepunkter (server-side proxy)
- `GET /api/weather?lat=<lat>&lon=<lon>[&altitude=<0..3000>][&label=<navn>]`
  - Validerer `lat` (`[-85, 85]`), `lon` (`[-180, 180]`), valgfri heltalls-`altitude` (`[0, 3000]`) og valgfri `label` (maks 80 tegn). Ugyldige parametere gir `400` med `Cache-Control: no-store`.
  - Avrunder `lat` og `lon` til **3 desimaler** (~110 m rutenett) for høy cache-treffrate og etterlevelse av METs desimalgrense.
  - Slår opp terrenghøyde fra Kartverket Høydedata (`24 timer` in-memory TTL per avrundet koordinat) når `altitude` ikke er oppgitt.
  - Returnerer `PointWeatherForecast` med `location` (inkl. `elevationM`, `elevationSource: "provided" | "kartverket" | "met-model" | "unknown"`, `label`), `current`, de neste **24 timestegene** i `hourly` (temperatur, vind, vindretning, vindkast der tilgjengelig / `null` etter ~60 t, nedbør 1t/6t og `symbolCode`), flerdagersoversikten `days` (opptil 10 dager fra i dag i `Europe/Oslo`, beregnet via `src/lib/weather/daily.ts` uten dobbelttelling av nedbør i overgangen 1t→6t; se [Spec 13](13-dagvelger-og-flerdagersvarsel.md)), `updatedAt`, `fetchedAt`, `stale` og `attribution`.
  - Caching: minimum **30 min** in-memory TTL (`MemoryCache`, eller lengre hvis MET `Expires` tilsier det), `Cache-Control: public, max-age=300, stale-while-revalidate=1800`, `X-Cache: HIT|MISS|STALE`.
  - Stale-fallback: returnerer `200` med `stale: true` og `X-Cache: STALE` ved oppstrømsfeil dersom utløpt verdi finnes i cache; `502` med `Cache-Control: no-store` kun når cache er tom.
- `GET /api/weather/spots`
  - Henter dagsvarsel (`WeatherDaySummary[]`) for alle steder i `SOGNDAL_SKI_SPOTS` i samme rekkefølge via `Promise.allSettled`, og gjenbruker `fetchPointWeatherForecast` og felles `weatherCache` (ingen klientparametere, maks sju MET-kall per 30 min).
  - Returnerer `SpotWeatherResponse` (se [Spec 13](13-dagvelger-og-flerdagersvarsel.md)). Enkeltsteder som feiler returneres med `status: "error"`, `days: []` og trygg feilmelding i valgfritt `error`-felt uten å felle øvrige steder; `502` med `Cache-Control: no-store` returneres bare når alle steder feiler.
  - Setter `Cache-Control: public, max-age=300, stale-while-revalidate=1800` og `X-Cache: HIT` når alle steder kom fra cache, ellers `MISS`.
- `GET /api/stations[?bbox=<minLon,minLat,maxLon,maxLat>]`
  - Standard `bbox`: `SOGNDAL_BBOX` fra `src/config/sogndal.ts`. Validerer format, `min < max` og maks `4.0°` spenn i bredde/lengde (`400` ved ugyldig `bbox`).
  - Returnerer `StationsApiResponse` (`bbox`, `configured`, `stale`, `fetchedAt`, `attribution`, `stations: WeatherStationObservation[]`).
  - To-trinns caching i `MemoryCache`:
    1. Stasjonskatalog (`sources`): **12 timer** TTL per normalisert `bbox`.
    2. Siste observasjoner (`observations`): **10 minutter** TTL per normalisert `bbox`.
  - Setter `Cache-Control: public, max-age=120, stale-while-revalidate=600` og `X-Cache: HIT|MISS|STALE|UNCONFIGURED`.
  - Stale-fallback med `stale: true` ved oppstrømsfeil; `502` kun dersom `FROST_CLIENT_ID` er satt, Frost feiler og ingen cache finnes.

## Delte datakontrakter (`src/types/weather.ts`)
- `ElevationSource`, `WeatherHourlyEntry`, `PointWeatherForecast`, `WeatherStationObservation` og `StationsApiResponse`.
- Flerdagers- og stedslistetyper (definert i [Spec 13](13-dagvelger-og-flerdagersvarsel.md), del A): `WeatherDaySummary`, `WeatherDay`, `SpotWeather` (inkl. valgfritt `error`-felt ved feil) og `SpotWeatherResponse`.
- Hjelpefunksjoner i `src/lib/weather/daily.ts` for døgnaggregering i `Europe/Oslo` og i `src/lib/weather/symbols.ts` for norske værbeskrivelser/ikoner fra MET `symbolCode` og omregning fra grader til himmelretning (`N`, `NØ`, `Ø`, `SØ`, `S`, `SV`, `V`, `NV`).

## UI-arkitektur (integrert i `SogndalMap` på `/`)
Tilpasses eksisterende kartoppsett på `main` (etter `task-002`, `task-004` og `task-007`):
- **Vær-tema (`WeatherTheme`, `task-024`):**
  - Erstatter `SkiSpotBar` i Vær-temaet (regionen beholder navnet *«Hurtigvalg for skisteder og topper»*).
  - Henter `GET /api/weather/spots` **lazy** først når Vær-temaet åpnes (ingen kall på standard `/` ved last).
  - Viser alle sju stedene i `SOGNDAL_SKI_SPOTS` sortert **høyest først**, med `WeatherIcon`, avrundet temperatur, vind/retning og vindkast (kun når kast er `>= 3 m/s` over middelvinden). Enkeltsteder som feiler viser *«Ikke tilgjengelig»* uten å skjule øvrige steder.
  - Samler `LayerSwitch`-brytere for **Værstasjoner (Frost)** og **Vegvær** under *«Vis i kartet»*. Når Frost er slått på, vises en inline liste (*«Liste over Frost-målestasjoner»*) med målt temperatur, vind, snødybde og måletid (*«Målt kl. HH:mm»*), tydelig skilt fra *«Varsel fra MET»*. Valg velger stasjonen og panorerer kartet dit (`handleSelectStationFromList`). Dersom `configured === false`, vises infoteksten uten feilmelding.
  - Fritt klikk på kartflaten setter punkt-markør og henter `/api/weather?lat=<lat>&lon=<lon>` (med `AbortController` ved raske klikk), men **ignorerer** klikk utenfor kart-canvas (`target !== map.getCanvas()`, f.eks. Frost-stasjonsmarkører) og treff i `INTERACTIVE_MARKER_LAYER_IDS` (Regobs, Vegvesen/lokale kameraer og vegvær via `queryRenderedFeatures`). Når NVE seNorge snøkart er aktivt, går fritt kartklikk til punkt-snødybde (`/api/snow/point`) i stedet for `/api/weather`.
  - Frost-markører tegnes som tilgjengelige DOM-knappmarkører der `<button type="button" data-testid="station-marker-<id>" aria-label="Værstasjon <navn>: ...">` (med `block`) er pakket inn i en ren ytre `<div>`-wrapper som sendes til `new maplibregl.Marker({ element: wrapper })`. Dette hindrer at Tailwind v4 `hover:scale-105` multipliserer MapLibres inline `transform: translate(...)` ved hover og at MapLibre overskriver `aria-label` på knappen.
- **Delt norsk tall- og tidsformat (`src/lib/format.ts`):**
  - Bruker norsk desimalkomma (`,`), ekte minustegn (`−`, U+2212), normaliserer `-0.04` til `0`, returnerer tankestrek (`–`) for manglende verdier (fabrikerer aldri `0`), og bruker terskelen `>= 3 m/s` over middelvind for vindkast i `WeatherTheme`, `WeatherDetailPanel`, `VegvesenWeatherDetailPanel` og Frost-markørene.
- **Detaljpanel (`WeatherDetailPanel`):**
  - Vises i nedre detaljområde (eller `embedded` i mobilarket) og koordineres med øvrige nedre paneler (`RegobsDetailPanel`, `VegvesenWeatherDetailPanel` og `SnowPointDetailPanel`) slik at kun ett detaljpanel er åpent om gangen.
  - **Punkt-varsel:** Merker tydelig med *«Varsel fra MET»*, viser stedsnavn/koordinater, høydebadge (`moh.` + kilde), `stale`-indikator ved cache-fallback, nåværende vær (ikon, temp, vind/kast + retning, nedbør), rullbar 24-timers oversikt, direkte lenke til Yr for koordinaten og kreditering. Tåler eldre responser/fixtures uten `days[]`.
  - **Målestasjon:** Merker tydelig med *«Målt kl. HH:mm»*, viser stasjonsnavn, stasjons-ID, høyde, temperatur, vind/kast + retning, snødybde (`cm`) og 1t nedbør (`mm`), samt knapp **«Vis Yr-varsel her»** for å hente timesvarsel på stasjonens posisjon og høyde.
- **Kildekreditering:** Oppdater kartkreditering nederst til høyre til også å inkludere `MET Norway`.

## Akseptansekriterier og testkrav
- [x] Normaliserte TypeScript-typer i `src/types/weather.ts` og kuraterte skisteder i `src/config/ski-spots.ts`.
- [x] `GET /api/weather` med koordinatvalidering/-avrunding, Kartverket høydeoppslag + fallback, gyldig `User-Agent`, minimum 30 min cache og `stale: true`-fallback.
- [x] `GET /api/stations` med `bbox`-validering, `FROST_CLIENT_ID` kun på server, `configured: false` uten nøkkel, håndtering av Frost HTTP `412`, to-trinns cache og `stale: true`-fallback.
- [x] Værstasjonslag (av som standard), hurtigvalg for skisteder, fritt kartklikk og `WeatherDetailPanel` integrert i `SogndalMap` uten konflikt med eksisterende skred-/Regobs-/auth-UI.
- [x] Enhets- og integrasjonstester i `tests/unit/` og `tests/integration/` med mockede MET-, Kartverket- og Frost-responser (inkl. feil-, `412`-, `configured: false`- og cache/stale-scenarioer).
- [x] Ny Playwright E2E-test i `e2e/tests/weather.spec.ts` (godkjent av bruker; ingen endringer i eksisterende filer i `e2e/`).
