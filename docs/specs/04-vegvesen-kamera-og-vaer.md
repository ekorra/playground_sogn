# Spec 04: Statens vegvesen (vegkameraer og værstasjoner)

**Status:** Done (PR #8, `0691a02`)  
**Fase:** 1 (MVP)  
**Backlog:** `task-005`

## Mål
Vise relevante **vegkameraer** og **vegværstasjoner** fra Statens vegvesen på kartet rundt Sogndal (f.eks. Sogndalsfjøra, Fjærland, Sognefjellet/Turtagrø, Gaularfjellet, Hafslo, Lærdal) for rask vurdering av sikt, nedbør, snøgrense og kjøreforhold.

## Verifiserte datakilder (gratis, åpent API uten innlogging)
- Eldre `webkamera.atlas.vegvesen.no` er lagt ned, og rå DATEX II 3.1 XML krever registrering og Basic Auth.
- **Valgt kilde:** Statens vegvesen **OGC API Features** (`https://ogckart-sn1.atlas.vegvesen.no/ogc/features/v1`), åpent og nøkkelfritt under **NLOD**:
  1. **Vegkameraer:** `GET /collections/datex_3_1%3ACctvSimple_v2/items?f=application%2Fjson&limit=1000&bbox={minLon},{minLat},{maxLon},{maxLat}`
     - Verifiserte `UPPER_SNAKE_CASE`-felter: `CAMERA_ID`, `RECORD_ID`, `DESCRIPTION`, `ORIENTATION_DESCRIPTION`, `ROAD_NUMBER`, `STILL_IMAGE_URL`, `STILL_IMAGE_FORMAT`, `STILL_IMAGE_SERVICE_LEVEL`, `STATUS_STILL_IMAGE_SERVICE_LEVEL`, `STATUS_STILL_IMAGE_AVAILABILITY`, `PUBLICATION_TIME`, `LAST_UPDATE_TIME`, samt punktgeometri `[lon, lat]`.
     - Stillbilder hentes direkte i nettleser (`referrerPolicy="no-referrer"`, 0 kr bilde-egress over Cloud Run) fra tillatt opprinnelse `https://kamera.atlas.vegvesen.no/api/images/{cameraId}` (JPEG uten `ETag`/`Last-Modified`; manuell oppdatering legger på monotont `?cacheBuster=<timestamp>` via `Math.max(Date.now(), prev + 1)`).
     - Flere kameraretninger på samme punkt (`_1`, `_2`, ...) beholdes som egne kilder slik at brukeren kan bytte retning i kameramodalen.
  2. **Vegværstasjoner:** `GET /collections/datex_3_1%3AWeatherSimple_v2/items?f=application%2Fjson&limit=500&bbox={minLon},{minLat},{maxLon},{maxLat}`
     - Verifiserte `UPPER_SNAKE_CASE`-felter: `REFERENCE_ID`, `RECORD_ID`, `LOCATION_DESCRIPTION`, `ROAD_NUMBER`, `COUNTY`, `MEASUREMENT_TIME`, `VALID_AT_TIME`, `PUBLICATION_TIME`, `AIR_TEMPERATURE` (°C), `ROAD_SURFACE_TEMPERATURE` (°C), `WIND_SPEED` (m/s), `MAXIMUM_WIND_SPEED` (m/s), `WIND_DIRECTION_BEARING` (grader), `WIND_DIRECTION_COMPASS`, `PRECIPITATION_INTENSITY` (mm/t), `PRECIPITATION_TYPE`, `RELATIVE_HUMIDITY` (%), `DEW_POINT_TEMPERATURE` (°C), `DEPTH_OF_SNOW` (mm — Statens vegvesen leverer snødybde på veg i millimeter), `MINIMUM_VISIBILITY_DISTANCE` (m), samt punktgeometri `[lon, lat]`.
  - **Lisens / kreditering:** *Inneholder data under norsk lisens for offentlige data (NLOD) tilgjengeliggjort av Statens vegvesen*.
  - **Paginering & sikkerhet:** Klienten følger `links[rel="next"]` kun når URL-ens origin matcher `https://ogckart-sn1.atlas.vegvesen.no`, med maks 5 sider og 10 s timeout. Kun `https://kamera.atlas.vegvesen.no/api/images/{cameraId}` godtas som bilde-URL.

## Delt datamodell (kompatibel med Spec 05 / `task-006`)
Felles `CameraSource`-interface ble innført i `src/types/vegvesen.ts` i `task-005` og senere trukket ut til `src/types/cameras.ts` (re-eksportert fra `src/types/vegvesen.ts`) i `task-006`, med `provider: "vegvesen" | "local"`, `id`, `name`, `lat`, `lon`, `elevationM`, `orientation`, `roadNumber`, `roadLabel`, `imageUrl`, `pageUrl`, `updatedAt`, `publicationTime`, `status`, `rawAvailability`, `freshness`, `ageMinutes`, `attribution` og `embedAllowed`.

## API-endepunkter (server-side proxy)
- `GET /api/vegvesen/cameras?availableOnly=<true|false>`
  - Standard: `availableOnly=false`. Ugyldig verdi gir `400` med `Cache-Control: no-store`.
  - Filtrerer alltid på `SOGNDAL_BBOX` fra `src/config/sogndal.ts` (både i oppstrøms `bbox`-spørring og eksplisitt server-side med `isWithinBbox`).
  - Returnerer GeoJSON `FeatureCollection` (`VegvesenCamerasResponse`) med kameraer og metadata (`totalCount`, `availableCount`, `unavailableCount`, `staleCount`, `availableOnly`, `fetchedAt`, `stale`, `bbox`, `attribution`).
  - Caching: 5 min in-memory TTL (`MemoryCache`), `Cache-Control: public, max-age=180, s-maxage=300, stale-while-revalidate=900`, `X-Cache: HIT|MISS|STALE`.
  - Stale-fallback ved oppstrømsfeil (`200` + `meta.stale: true` + `X-Cache: STALE`); `502` med `Cache-Control: no-store` dersom cache er tom.
- `GET /api/vegvesen/weather`
  - Returnerer GeoJSON `FeatureCollection` (`VegvesenWeatherResponse`) med vegværstasjoner innenfor `SOGNDAL_BBOX` og metadata (`totalCount`, `freshCount`, `staleCount`, `fetchedAt`, `stale`, `bbox`, `attribution`).
  - Caching: 5 min in-memory TTL (`MemoryCache`), `Cache-Control: public, max-age=180, s-maxage=300, stale-while-revalidate=900`, `X-Cache: HIT|MISS|STALE`.
  - Stale-fallback ved oppstrømsfeil (`200` + `meta.stale: true` + `X-Cache: STALE`); `502` med `Cache-Control: no-store` dersom cache er tom.

## Ferskhetsterskler
- **Vegkameraer:**
  - `unavailable`: Rapportert feil/utilgjengelig status, manglende/ugyldig bilde-URL eller `serviceLevel !== 1` / `statusServiceLevel !== 1` / format annet enn JPEG.
  - `unknown`: Status mangler/er ukjent, eller tilgjengelig kamera mangler tidsstempel.
  - `stale`: Tilgjengelig kamera der siste metadata-oppdatering er eldre enn **60 minutter**.
  - `fresh`: Tilgjengelig kamera oppdatert innen siste **60 minutter**.
- **Vegværstasjoner:**
  - `unknown`: Mangler `MEASUREMENT_TIME`.
  - `stale`: Måling eldre enn **60 minutter**.
  - `fresh`: Måling innen siste **60 minutter**.
- Ved cache-hit og stale-fallback beregnes `ageMinutes` og `freshness` på nytt mot aktuelt tidspunkt.

## UI-arkitektur (integrert i `SogndalMap` på `/`)
- **Lazy loading:** Både **Webkameraer** og **Vegværstasjoner** starter avslått som kartlag ved første sidelast. Kameradata hentes lazy første gang **Kamera**-temaet åpnes eller kartlaget **Webkameraer** slås på (én gang automatisk, deretter kun ved manuell oppdatering).
- **Temapanel (`CameraTheme`, `task-025`):** Erstatter `VegvesenLayerControls` i **Kamera**-temaet (beholder regionnavnet `Kameraer og vegvær`). Viser åpent bildekort-rutenett i to kolonner med filter (`Type`: `Alle` / `Fjell` / `Veg`), bryteren `Skjul utilgjengelige`, gruppering av flere retninger (`N retninger`), nøytral status-/aldermerking og separat **Vis i kartet**-seksjon med inline liste over vegværstasjoner når laget er på.
- **Lagrekkefølge (z-order):** Bakgrunnskart → Utløpssoner (KAST) → Bratthetskart → Punktlag (Regobs / Vegvesen kamera & vær), holdt over raster-overlegg via `getFirstPointOverlayLayerId`. Cluster-tallslag legges kun til når kartstilen har `glyphs`, og canvas-genererte kameraikoner (`map.addImage`) sikres med `try/catch` og sirkel-fallback.
- **Kameramodal (`CameraModal`):** Tilgjengelig dialog med fokusfelle (`Tab`/`Shift+Tab`), fokusretur ved lukking, fullskjerm på mobil (`< 1024 px`), retningsfaner med piltaster og horisontalt sveip mellom søskenretninger, knapp for **Vis i kartet**, tydelig status-/ferskhetsvarsel, tidsstempel (med merknad om at metadata-tidspunkt ikke garanterer opptakstidspunkt), knapp for manuell oppdatering (`Oppdater bilde` med cache-buster), feilvisning ved utilgjengelig bilde, fallback-lenke når `embedAllowed: false`, nærliggende værmåling (hvis lastet og innen ~2 km) og NLOD-kreditering.
- **Vegvær-detaljpanel (`VegvesenWeatherDetailPanel`):** Nedre midt, viser lufttemp, vegbanetemp (med frostmarkering `<= 0.5 °C`), vind/kast/retning, nedbør/type, evt. luftfuktighet, duggpunkt, sikt og snødybde på veg, manuell oppdatering og NLOD-kreditering.
- **Kildekreditering:** Lenke til `Statens vegvesen` (`https://www.vegvesen.no/trafikk/`) i nedre høyre kildelinje.

## Akseptansekriterier
- [x] `GET /api/vegvesen/cameras` og `GET /api/vegvesen/weather` med filtrering på definert Sogndal bounding box (`src/config/sogndal.ts`).
- [x] Delt `CameraSource`-type klargjort for Spec 05 (`task-006`).
- [x] Cachet API-respons (5 min) med `X-Cache` og stale-fallback, samt robust feilhåndtering.
- [x] Kamera-lag og værstasjonslag på kartet med bilde-modal, detaljpanel og manuell oppdatering.
- [x] Tydelig merking av gamle (> 60 min) og utilgjengelige bilder/målinger.
- [x] Enhets-, integrasjons- og E2E-tester med mockede responser (`e2e/tests/vegvesen.spec.ts`).
