# Spec 10: 3D-terreng og 3D-navigasjon i nettleser (turplanlegging på PC & mobil)

**Status:** Implemented  
**Fase:** 1 / 2 (Kartutvidelse — gratis-først)  
**Backlog:** `task-013`

## Mål
Aktivere ekte **3D-terrengvisning** i `SogndalMap` (MapLibre GL JS v5) slik at Kartverket topokart, NVE bratthetskart, utløpssoner, snøkartlag og observasjoner draperes direkte over fjellene rundt Sogndal — kombinert med **intuitiv 3D-navigasjon i PC-nettleser** (mus, laptop-trackpad og tastatur) som fungerer godt som praktisk turplanleggingsverktøy.

## Datakilde for høydemodell (100 % gratis, ingen API-nøkkel)
- **AWS Open Data / Mapzen Terrarium DEM** (`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png`)
  - MapLibre `raster-dem`-kilde med `encoding: "terrarium"`, `tileSize: 256`, `maxzoom: 14` (overzoomes automatisk av MapLibre).
  - Inkluderer åpne norske høydedata (Kartverket/EU-DEM), gratis uten API-nøkkel.
  - Konfigureres i `src/config/map-layers.ts` (eller egen `src/config/terrain.ts`) slik at DEM-kilden enkelt kan byttes senere (f.eks. til Mapterhorn eller egen PMTiles-kilde) uten å endre UI-komponentene.
  - Kreditering legges til i `Kartkilder` nederst til høyre når 3D/terreng er aktivt: *Terreng: Mapzen / AWS Open Data*.
- **Skyggelegging (`hillshade`):**
  - Valgfri, dempet `hillshade`-kilde/lag basert på samme DEM (eller egen `raster-dem`-instans hvis MapLibre krever separat kilde for optimal ytelse) som fremhever rygger, renner og søkk i både 2D og 3D.

## Standardinnstillinger og URL-synk
- **2D som standard ved oppstart** (bevarer rask første lasting og uendret oppførsel i eksisterende E2E-tester).
- **Høydeoverdrivelse (`exaggeration`):** Standard `1.0` (ekte proporsjoner — viktig ved vurdering av bratthet og skredterreng så helninger ikke ser kunstig brattere ut). Valgfri toggle i 3D-kontrollene mellom `1.0x` (ekte) og `1.3x` (forsterket relieff).
- **Maks helningsvinkel (`maxPitch`):** `80°` (gir god horisontutsikt inn mot fjellsider uten å miste oversikten).
- **URL-synk (`src/lib/map-url.ts`):**
  - Utvid `MapViewState` med:
    - `terrain3d: boolean` (standard `false`; serialiseres som `3d=1` kun når `true`)
    - `pitch: number` (standard `0`, klampet `[0, 80]`; serialiseres som `p=<int>` kun når `> 0`)
    - `bearing: number` (standard `0`, normalisert `[-180, 180]`; serialiseres som `b=<int>` kun når `!== 0`)
  - Standard 2D-tilstand gir fortsatt helt tom query-streng (`""`).

## 3D-navigasjon i nettleser på PC (kjernen i turplanlegging)
Standard MapLibre-navigasjon (`Høyreklikk + dra` / `Ctrl + dra`) er tungvint på laptop-trackpad og lite synlig for nye brukere. Vi bygger derfor en komplett, tydelig 3D-navigasjonspakke:

1. **2D / 3D-hurtigknapp (`Terrain3DControls`):**
   - Tydelig knapp i **nedre venstre** stabel rett over `MapLegend` (`fixed bottom-3 left-3 z-20`, for å unngå overlapp mot høyrestabelen på desktop): **«3D»** / **«2D»** (sammen med **«Skygge»**).
   - Ved skifte til 3D: aktiverer `map.setTerrain({ source, exaggeration })` og kjører myk `easeTo({ pitch: 58, duration: 500 })` (hvis `pitch < 15`).
   - Ved skifte til 2D: kjører `easeTo({ pitch: 0, bearing: 0, duration: 400 })` og slår av `map.setTerrain(null)`.

2. **Venstreklikk-modus for mus og laptop-trackpad («Panorer» vs. «Roter & vipp»):**
   - Når 3D er aktivt vises en kompakt modusvelger i 3D-verktøylinjen:
     - **Panorer** *(standard)*: venstre-dra flytter kartet; høyre-dra eller `Ctrl`/`⌘` + dra roterer og vipper.
     - **Roter & vipp (Orbit)**: venstre-dra roterer (`bearing`) og vipper (`pitch`) kameraet rundt senterpunktet — ideelt for laptop-trackpad uten høyreklikk-dra!
   - Implementeres rent med pointer-events på kartcontaineren (deaktiverer `dragPan` midlertidig i Orbit-modus og oppdaterer `bearing`/`pitch` jevnt per pikselbevegelse, med `cursor-grab`/`cursor-grabbing` og full `Escape`-støtte).

3. **Direkte vinkel- og rotasjonskontroller på skjermen (synlige i 3D-modus):**
   - **Rotasjonsknapper:** `⟲ -45°` og `⟳ +45°` (myk `easeTo`) + visning av gjeldende himmelretning kameraet ser mot (f.eks. `Ser mot NØ · 42°`) og knapp **«Nord opp»** (`bearing = 0`).
   - **Vinkelkontroll (`pitch`):** Kompakt vertikal eller horisontal slider (`0°–80°`) pluss hurtigvalg (`Topp 0°` / `Skrå 55°` / `Horisont 75°`) for å raskt inspisere renner og fjellsider.
   - **«360° sveip» (Orbit-animasjon):** Valgfri play/pause-knapp som sakte roterer kameraet rundt dagens kartsentrum (eller valgt skisted/topp) og stopper automatisk ved første museklikk/tastetrykk — svært nyttig for å studere alle himmelretninger på en topp i planleggingen.

4. **Tastaturnavigasjon på PC (`src/lib/map/keyboard-3d.ts`):**
   - Aktiv kun når fokus **ikke** er i `<input>`, `<textarea>`, `<select>` eller `[contenteditable]`:
     - `W / A / S / D` eller `Piltaster`: panorer kartet relativt til gjeldende kameraretning
     - `Q / E`: roter kameraet venstre / høyre (`±15°`)
     - `R / F` (eller `Shift + ↑ / ↓`): vipp kameraet opp / ned (`±10°`)
     - `+ / -`: zoom inn / ut
     - `N`: pek nord opp (`bearing = 0`)
     - `3`: veksle mellom 2D og 3D
     - `Space`: veksle midlertidig eller skifte mellom Panorer / Roter & vipp
   - **Diskret hurtighjelp-popover (`?`):** Viser en ryddig oversikt over mus-, trackpad- og tastatursnarveier når brukeren klikker på `?`-knappen i 3D-verktøylinjen.

## Arkitektur og filer
- `src/config/terrain.ts` — DEM-kildekonfigurasjon (Terrarium URL, min/max zoom, standard `exaggeration`, pitch-presets, kreditering).
- `src/lib/map/terrain-3d.ts` — rene hjelpefunksjoner for pitch/bearing-klamping, kompassretning-tekst (`bearingToCompassLabel`), og sikker aktivering/deaktivering av MapLibre `raster-dem` + `setTerrain` + valgfritt `hillshade`-lag (bevarer lagrekkefølge ved bakgrunnskartbytte).
- `src/lib/map/keyboard-3d.ts` — ren tastatur-mapping (`mapKeyEventToCameraAction`) og sjekk for om fokus er i skjemafelt, slik at all tastaturlogikk kan enhetstestes uten WebGL.
- `src/lib/map-url.ts` — utvidet med `terrain3d`, `pitch`, `bearing` (bakoverkompatibel).
- `src/components/map/Terrain3DControls.tsx` — kompakt, tilgjengelig 3D-verktøylinje (2D/3D-toggle, Panorer/Roter-modus, `-45°`/`+45°`/Nord opp, pitch-slider/presets, `1.0x`/`1.3x` overdrivelse, 360°-sveip og `?` hurtighjelp).
- `src/components/map/SogndalMap.tsx` — kobler på `Terrain3DControls`, orbit-drag på venstreklikk når Orbit-modus er aktivt, tastaturlytter og synkronisering av `pitch`/`bearing` i `moveend` + URL.

## Akseptansekriterier og testkrav
- [x] `src/config/terrain.ts`, `src/lib/map/terrain-3d.ts` og `src/lib/map/keyboard-3d.ts` implementert med rene, testbare hjelpefunksjoner.
- [x] Kartet starter i 2D som standard, og brukeren kan slå 3D-terreng av/på med én knapp (draperer Kartverket, NVE bratthet, utløpssoner, snøkart og markører korrekt over terrenget).
- [x] Intuitiv PC-navigasjon i 3D: veksling mellom **Panorer** og **Roter & vipp (venstreklikk/trackpad)**, `-45°`/`+45°`/Nord opp, pitch-kontroll (`0°–80°`), 360°-sveip, tastatursnarveier (`WASD`/`QE`/`RF`/`N`/`3`) og `?`-hurtighjelp.
- [x] `3d`, `p` (pitch) og `b` (bearing) synkroniseres i URL-parametere uten å endre standard tom URL i 2D.
- [x] Enhetstester i `tests/unit/terrain-3d.test.ts`, `tests/unit/keyboard-3d.test.ts` og utvidet `tests/unit/map-url.test.ts`.
- [x] `e2e/tests/terrain-3d.spec.ts` lagt til med eksplisitt godkjenning, og `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og `npm run test:e2e` passerer grønt (PR #16, `8ccf84c`).
