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
    - `hillshade?: boolean` (standard `false`; serialiseres som `skygge=1` kun når `true`)
  - Standard 2D-tilstand gir fortsatt helt tom query-streng (`""`).

## 3D-navigasjon i nettleser på PC (kjernen i turplanlegging)
Standard MapLibre-navigasjon (`Høyreklikk + dra` / `Ctrl + dra`) er tungvint på laptop-trackpad og lite synlig for nye brukere. Vi bygger derfor en komplett, tydelig 3D-navigasjonspakke:

1. **2D / 3D-hurtigknapp (`MapControls` / `MobileShell`):**
   - Tydelig knapp i høyrestabelen (`48 × 48 px`, `data-testid="terrain-3d-toggle"`): **«3D»** / **«2D»** (mens **Terrengskygge** nå ligger i **Kartvalg** og synkes via `skygge=1` i URL).
   - Ved skifte til 3D: aktiverer `map.setTerrain({ source, exaggeration })` og kjører myk `easeTo({ pitch: 58, duration: 500 })` (hvis `pitch < 15`).
   - Ved skifte til 2D: kjører `easeTo({ pitch: 0, bearing: 0, duration: 400 })` og slår av `map.setTerrain(null)`.
   - Når `1.3x` høydeoverdrivelse er aktiv i 3D, vises forklaringen fra `TERRAIN_EXAGGERATION_OPTIONS` i panelet **og** et eget statusmerke **«Høydene er forsterket»** direkte på kartet.

2. **Venstreklikk-modus for mus og laptop-trackpad («Panorer» vs. «Roter & vipp»):**
   - Når 3D er aktivt på enheter med mus/trackpad (`!(pointer: coarse)`) vises modusvelgeren i 3D-kortet:
     - **Panorer** *(standard)*: venstre-dra flytter kartet; høyre-dra eller `Ctrl`/`⌘` + dra roterer og vipper.
     - **Roter & vipp (Orbit)**: venstre-dra roterer (`bearing`) og vipper (`pitch`) kameraet rundt senterpunktet — ideelt for laptop-trackpad uten høyreklikk-dra!
   - Implementeres rent med pointer-events på kartcontaineren (deaktiverer `dragPan` midlertidig i Orbit-modus og oppdaterer `bearing`/`pitch` jevnt per pikselbevegelse, med `cursor-grab`/`cursor-grabbing` og full `Escape`-støtte). Orbit-logikken ignorerer `pointerType === "touch"` og aktiveres aldri under `(pointer: coarse)`.

3. **Direkte vinkel- og rotasjonskontroller på skjermen (synlige i 3D-modus):**
   - **Rotasjonsknapper (web):** `⟲ -45°` og `⟳ +45°` (myk `easeTo`) + visning av gjeldende himmelretning kameraet ser mot (f.eks. `Ser mot NØ · 42°`) og knapp **«Nord opp»** (`bearing = 0`).
   - **Vinkelkontroll (`pitch`):** Slider (`0°–80°`, kun på web) pluss hurtigvalg (`Topp 0°` / `Skrå 55°` / `Horisont 75°`) for å raskt inspisere renner og fjellsider.
   - **«360° sveip» (Orbit-animasjon):** Valgfri play/pause-knapp som sakte roterer kameraet rundt dagens kartsentrum og stopper automatisk ved første museklikk/berøring/tastetrykk.

4. **Tastaturnavigasjon på PC (`src/lib/map/keyboard-3d.ts`):**
   - Aktiv kun når fokus **ikke** er i `<input>`, `<textarea>`, `<select>` eller `[contenteditable]`:
     - `W / A / S / D` eller `Piltaster`: panorer kartet relativt til gjeldende kameraretning
     - `Q / E`: roter kameraet venstre / høyre (`±15°`)
     - `R / F` (eller `Shift + ↑ / ↓`): vipp kameraet opp / ned (`±10°`)
     - `+ / -`: zoom inn / ut
     - `N`: pek nord opp (`bearing = 0`)
     - `3`: veksle mellom 2D og 3D
     - `Space`: veksle mellom Panorer / Roter & vipp (kun når `!(pointer: coarse)`)
   - **Diskret hurtighjelp-popover (`?`):** Viser mus-, trackpad- og tastatursnarveier på web, og ren berøringshjelp på mobil.

## Mobil og berøringsskjerm (`(pointer: coarse)` — `task-026`)
- `MapCanvas` aktiverer eksplisitt MapLibres `touchZoomRotate: true` og `touchPitch: true`.
- `useTerrain3D` deaktiverer Orbit-modus (`Roter & vipp`) og `Space`-bytte når `(pointer: coarse)` gjelder, slik at `dragPan` aldri slås av på berøringsskjerm. I tillegg ignorerer `bindOrbitDrag` alltid `event.pointerType === "touch"` (beskyttelse også på hybride berøringslaptoper).
- I mobilskallet vises ikke 3D-kortet under `(pointer: coarse)`, fordi det dekket kartet (`task-067`). I stedet:
  - **Kompasspil** (`CompassButton`) blant kartknappene når 3D er på eller kartet er dreid. Trykk gir nord opp.
  - **3D-visning i Kartvalg** (`Terrain3DTouchSection`) når 3D er på: vinkel (**Topp 0°**, **Skrå 55°**, **Horisont 75°**), retning (`±45°`), **360° sveip** og `1.0x` / `1.3x`. Knappene er også alternativet for dem som ikke kan bruke to fingre.
  - **Kort hjelp første gang** (`useTouch3DHint`, 8 s, lagres i `playground_sogn:3d-hint:v1`): *«Vri med to fingre for å rotere. Dra to fingre opp eller ned for å vippe.»* Den samme teksten ligger fast i Kartvalg.
  - Alle knapper har minst `44 × 44 px` trykkflate.
- På PC-bredde (`>= 1024 px`) og i mobilskallet med mus brukes fortsatt `Terrain3DControls`. Under `(pointer: coarse)` skjuler kortet dra-modus, `±45°`, skyvekontroll og hurtigtaster.
- **Punktvalg i 3D:** `map.on("click")` bruker MapLibre GL JS v5 sitt innebygde `event.lngLat`, som strålekaster (ray-caster) mot aktiv terrengmodell også ved `75°` vinkel.
- **Ytelsesforbehold (`maxPitch`):** `maxPitch` er beholdt på `80°` på både web og mobil. Måling av bildefrekvens (FPS) på fysisk mellomklasse Android-telefon er **ikke utført** i dette CI-/VM-miljøet; dersom ytelsen faller under 30 FPS på reell enhet, bør `maxPitch` senkes til `60°` for mobil og dokumenteres her.

## Arkitektur og filer
- `src/config/terrain.ts` — DEM-kildekonfigurasjon (Terrarium URL, min/max zoom, standard `exaggeration`, pitch-presets, kreditering).
- `src/lib/map/terrain-3d.ts` — rene hjelpefunksjoner for pitch/bearing-klamping, kompassretning-tekst (`bearingToCompassLabel`), `isTerrainExaggerated` og sikker aktivering/deaktivering av MapLibre `raster-dem` + `setTerrain` + valgfritt `hillshade`-lag (bevarer lagrekkefølge ved bakgrunnskartbytte).
- `src/lib/map/orbit-drag.ts` — venstreklikk-orbit for mus/trackpad (ignorerer `touch`-pekere).
- `src/lib/map/keyboard-3d.ts` — ren tastatur-mapping (`mapKeyEventToCameraAction`) og sjekk for om fokus er i skjemafelt, slik at all tastaturlogikk kan enhetstestes uten WebGL.
- `src/lib/map-url.ts` — utvidet med `terrain3d`, `pitch`, `bearing` og `hillshade` (`skygge=1`, bakoverkompatibel).
- `src/hooks/useTerrain3D.ts` — kobler URL-styrt terrengskygge, `(pointer: coarse)`-vern, orbit-drag, 360°-sveip og tastaturnavigasjon.
- `src/components/map/Terrain3DControls.tsx` — responsivt 3D-kort for både web og berøringsskjerm (`hideToggle`/`embedded` bevarer unik `data-testid="terrain-3d-toggle"`).
- `src/components/map/LayerControlsSections.tsx`, `src/components/shell/MapControls.tsx`, `src/components/shell/MobileKartvalgPanel.tsx` — samler alle kartlag, opasitet, bakgrunnskart og terrengskygge (`skygge=1`).

## Akseptansekriterier og testkrav
- [x] `src/config/terrain.ts`, `src/lib/map/terrain-3d.ts` og `src/lib/map/keyboard-3d.ts` implementert med rene, testbare hjelpefunksjoner.
- [x] Kartet starter i 2D som standard, og brukeren kan slå 3D-terreng av/på med én knapp (draperer Kartverket, NVE bratthet, utløpssoner, snøkart og markører korrekt over terrenget).
- [x] Intuitiv PC-navigasjon i 3D: veksling mellom **Panorer** og **Roter & vipp (venstreklikk/trackpad)**, `-45°`/`+45°`/Nord opp, pitch-kontroll (`0°–80°`), 360°-sveip, tastatursnarveier (`WASD`/`QE`/`RF`/`N`/`3`) og `?`-hurtighjelp.
- [x] Berøringstilpasset 3D under `(pointer: coarse)`: skjuler dra-modus, `±45°`, slider og tastatursnarveier; beholder `dragPan` på touch; `1.0x`/`1.3x` under «Mer»; «Høydene er forsterket» vises på kartet ved `1.3x` (`task-026`).
- [x] `3d`, `p` (pitch), `b` (bearing) og `skygge` (`skygge=1`) synkroniseres i URL-parametere uten å endre standard tom URL i 2D.
- [x] Enhetstester i `tests/unit/terrain-3d.test.ts`, `tests/unit/keyboard-3d.test.ts`, `tests/unit/legend.test.ts` og utvidet `tests/unit/map-url.test.ts`.
- [x] `e2e/tests/terrain-3d.spec.ts` lagt til med eksplisitt godkjenning, og `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og `npm run test:e2e` passerer grønt i CI (PR #16, `8ccf84c`; oppdatert i `task-026`).
