# Spec 01: Kart og kartlag (Kartverket + NVE)

**Status:** Implemented (PR #4, `eb2a8e2`)  
**Fase:** 1 (MVP)  
**Backlog:** `task-002`

## Mål
Vise et raskt, mobilvennlig topografisk kart sentrert over **Sogndal** med mulighet til å skru av og på **bratthetskart** og **utløpsområder for snøskred** uavhengig av hverandre, samt forberede et ryddig layout-skall for kommende lag (`task-003`–`task-006`).

## Datakilder (gratis, ingen API-nøkkel)
1. **Kartverket topografisk bakgrunnskart (WMTS, EPSG:3857)** — hentes direkte i nettleser fra Kartverkets offentlige tile-cache:
   - `topo` (standard topokart): `https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/{z}/{y}/{x}.png`
   - `graatone` (gråtone): `https://cache.kartverket.no/v1/wmts/1.0.0/topograatone/default/webmercator/{z}/{y}/{x}.png`
   - `toporaster` (papirkart/raster): `https://cache.kartverket.no/v1/wmts/1.0.0/toporaster/default/webmercator/{z}/{y}/{x}.png`
   - *Merk:* Kartverket lanserer ny Norgeskart WMTS 7. januar 2027 og vedlikeholder dagens tjeneste til 13. april 2027. URL-er samles derfor i én konfigurasjonsmodul (`src/config/map-layers.ts`).
2. **NVE Bratthetskart (WMTS, EPSG:3857, `minzoom: 5`, `maxzoom: 16`)** — hentes direkte i nettleser:
   - `https://gis3.nve.no/arcgis/rest/services/wmts/Bratthet_2024/MapServer/tile/{z}/{y}/{x}`
   - Viser potensielle løsneområder for snøskred i terreng over 27° (klassene 27–30°, 30–35°, 35–40°, 40–45°, 45–50°, >50°).
3. **NVE / Varsom Utløpsområder for snøskred – KAST (friluftsferdsel, ikke byggesak/NAKSIN)** — hentes via server-side proxy med caching:
   - Proxy-rute: `GET /api/tiles/nve-runout/{z}/{x}/{y}.png`
   - Oppstrøms kilde: `https://gis3.nve.no/arcgis/rest/services/wmts/Bratthet_med_utlop_2024/MapServer/export` med `layers=show:2,3,4` (`bboxSR=3857`, `imageSR=3857`, `size=256,256`, `format=png32`, `transparent=true`, `f=image`).
   - Viser korte (`α = 32°`), middels (`α = 27°`) og lange (`α = 23°`) utløpssoner uavhengig av bratthetslaget.
   - Proxy-ruten validerer `z`/`x`/`y` (`5 <= z <= 16`), cacher gyldige PNG-fliser i minne (`MemoryCache` i `src/lib/tile-cache.ts`, maks 500 fliser, 24 t TTL) og returnerer `Cache-Control: public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800`.

## Funksjonelle krav
- Kartet starter sentrert over Sogndal (`lng: 7.097`, `lat: 61.229`, `zoom: 10.5`) med `topo` bakgrunnskart, **bratthetskart av** og **utløpssoner av** som standard.
- Standard opasitet for overleggslag er **70 %** når de skrus på.
- Kompakt topptittel over kartet som beholder synlig `<h1>Playground Sogn</h1>` (kompatibel med eksisterende smoke-test i `e2e/`).
- Responsivt lagpanel (`aria-label="Kartlag og bakgrunnskart"`) øverst til høyre som kan åpnes/lukkes på både desktop og mobil, der brukeren kan:
  - Skru av/på **Bratthetskart** og justere opasitet (`0–100 %`).
  - Skru av/på **Utløpssoner (KAST)** og justere opasitet (`0–100 %`).
  - Bytte bakgrunnskart mellom **Topokart** (`topo`), **Gråtone** (`graatone`) og **Toporaster** (`toporaster`).
  - Tilbakestille kartutsnitt til Sogndal.
- **URL-synk** via `history.replaceState` ved `moveend` og lag-/bakgrunnskartendring:
  - `lat` (4 desimaler, utelates ved default)
  - `lng` (4 desimaler, utelates ved default)
  - `z` (2 desimaler, utelates ved default)
  - `base` (`topo` | `graatone` | `toporaster`, utelates ved `topo`)
  - `layers` (kommaseparert: `steepness`, `runout`, utelates når ingen er aktive)
  - `so` / `ro` (opasitet `0–100` for bratthet/utløp, utelates ved default `70`)
- **Tegnforklaring (legend)** nederst til venstre vises når bratthetskart og/eller utløpssoner er aktivert:
  - Bratthet: `27–30°`, `30–35°`, `35–40°`, `40–45°`, `45–50°`, `>50°` (samme farger som i flisene, `task-054`)
  - Utløpssoner (KAST): Kort utløp (`α = 32°`), Middels utløp (`α = 27°`), Langt utløp (`α = 23°`)
  - Diskret sikkerhetsmerknad og lenke til `varsom.no`
- **Kildekreditering** (Kartverket, NVE) synlig nederst til høyre i kartet.

## Ikke-funksjonelle krav
- Mobilvennlig fullskjermskart (`100dvh`) med touch zoom/pan og navigasjonskontroller.
- **Lazy loading:** Kun fliser for valgt bakgrunnskart og aktive overleggslag legges til/hentes av MapLibre.
- **Robust feilhåndtering:** Dersom en ekstern flistjeneste svarer tregt eller feiler (f.eks. uten dekning/nett), skal kartet ikke krasje, men vise en diskret, lukkbar advarsel.
- **God API-skikk:** Ferdigcachede WMTS-fliser hentes direkte i nettleser for å spare Cloud Run-trafikk på gratisnivået; dynamiske WMS/export-kall for utløpssoner går gjennom Next.js proxy med caching.

## Akseptansekriterier
- [x] MapLibre GL JS rendrer Kartverket topokart over Sogndal med synlig `<h1>Playground Sogn</h1>`.
- [x] Bruker kan toggle bratthetskart (`Bratthet_2024`) og utløpssoner (KAST via `/api/tiles/nve-runout`) uavhengig av hverandre.
- [x] Opasitet (0–100 %) og bakgrunnskart (`topo` / `graatone` / `toporaster`) kan justeres.
- [x] URL-parametere (`lat`, `lng`, `z`, `base`, `layers`, `so`, `ro`) gjenspeiler posisjon og aktive lag, og leses tilbake ved reload.
- [x] Tegnforklaring vises dynamisk for aktive overleggslag, med sikkerhetslenke til `varsom.no`.
- [x] Lagkontroll har gode ARIA-labels og er testbar med Playwright og Vitest.
- [x] Enhetstester dekker lagkonfigurasjon, URL-serialisering/parsing og Web Mercator (`EPSG:3857`) bbox-konvertering.
- [x] Integrasjonstester dekker `/api/tiles/nve-runout/[z]/[x]/[y]` (validering, caching, oppstrømsfeil).
- [x] E2E-tester i `e2e/` verifiserer kartcontainer, toggling av lag, bytte av bakgrunnskart, tegnforklaring og URL-synk.
