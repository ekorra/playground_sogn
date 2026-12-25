---
id: task-013
title: 3D-terreng og 3D-navigasjon i nettleser (turplanlegging på PC)
status: Done
priority: medium
labels:
  - map
  - 3d
  - ux
milestone: "M2: MVP Sogndal Ski Web App"
dependencies:
  - task-002
---

## Description
Legg til ekte **3D-terrengvisning** i `SogndalMap` (MapLibre GL JS `raster-dem` med gratis Terrarium-høydefliser, 0 kr) og bygg en god, intuitiv **3D-navigasjonsopplevelse for PC-nettleser** (mus, laptop-trackpad og tastatur) slik at 3D-kartet fungerer godt som praktisk turplanleggingsverktøy sammen med Kartverket topokart, NVE bratthetskart, utløpssoner og snøkart.

Se fullstendig spesifikasjon: `docs/specs/10-3d-terreng-og-navigasjon.md`.

## Beslutninger (implementert & merget i PR #16, `8ccf84c`)
- **Separate DEM-kilder (`terrain-dem-source` vs. `terrain-hillshade-source`):** `setTerrain` og `hillshade`-laget bruker hver sin `raster-dem`-instans mot AWS Open Data / Mapzen Terrarium DEM (`encoding: "terrarium"`, `tileSize: 256`, `maxzoom: 14`), slik at MapLibre ikke deler kildebuffer.
- **Lazy-lasting i 2D:** Kartet starter i 2D (`pitch: 0`, `bearing: 0`, `3d` utelatt fra URL) uten å opprette DEM-kilder før brukeren aktiverer **3D** eller **Skygge**. Dermed unngås unødvendige nettverkskall ved oppstart og eksisterende E2E-tester forblir grønne.
- **Plassering av `Terrain3DControls`:** Flyttet fra nedre høyre (`z-[9]`, der den åpne høyrestabelen på `z-10` blokkerte klikk på `3D`-knappen ved `1280×800`) til **nedre venstre** stabel rett over `MapLegend` (`fixed bottom-3 left-3 z-20 flex flex-col items-start gap-2`), med `?`-hurtighjelp justert mot venstre kant.
- **Throttling av URL-synk og klikkbeskyttelse:** `isContinuousCameraMotionRef` hindrer `history.replaceState`-spam under 360°-sveip og Orbit-draing, og URL oppdateres én gang når bevegelsen stopper. Slipp etter Orbit-draing (> 4 px) undertrykker etterfølgende kartklikk for vær/snøpunkt.
- **Tastatur og lagrekkefølge:** MapLibres innebygde `keyboard` er satt til `false` for å unngå dobbelthåndtering mot `src/lib/map/keyboard-3d.ts`. `Escape` propagerer alltid videre uten `preventDefault`/`stopPropagation` slik at `CameraModal` fortsatt lukkes. `terrain-hillshade-layer` holdes alltid over bakgrunnskart og under snø-/skredlag ved bakgrunnskartbytte.
- **Beskyttet `e2e/`-mappe:** Lagt til `e2e/tests/terrain-3d.spec.ts` etter eksplisitt godkjenning fra brukeren. Splittet i 4 parallelle tester for å unngå 30 s timeout under SwiftShader i CI, og bruker gyldig 1×1 `rgb(128, 0, 0)` PNG (`0 m` havnivå) i stedet for gjennomsiktig PNG (`rgb(0,0,0)` → `-32 768 m` i Terrarium).

## Implementation Notes
- Bruk gratis Terrarium DEM (`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png`, `encoding: "terrarium"`, `maxzoom: 14`) som standardkilde i `src/config/terrain.ts`, med `exaggeration: 1.0` som standard (ekte helningsproporsjoner).
- Kartet skal starte i **2D som standard** slik at standard URL forblir tom (`""`) og alle eksisterende E2E-tester fortsetter å passere uten endring.
- Prioriter brukervennlig PC-navigasjon:
  - **Panorer vs. Roter & vipp (venstreklikk/trackpad)** slik at brukere uten ekstern mus enkelt kan rotere og vippe i 3D.
  - Synlige knapper for `2D/3D`, `-45°` / `+45°`, `Nord opp`, pitch-slider/presets (`0°–80°`), `360° sveip` rundt senter og `?`-hurtighjelp.
  - Tastatursnarveier (`WASD`/piltaster, `Q/E`, `R/F`, `N`, `3`, `+/-`) som ignoreres når fokus er i inputfelter.
- **Beskyttet `e2e/`-mappe:** Ikke opprett eller endre filer i `e2e/` uten eksplisitt godkjenning fra brukeren.

## Acceptance Criteria
- [x] `src/config/terrain.ts`, `src/lib/map/terrain-3d.ts` og `src/lib/map/keyboard-3d.ts` implementert med enhetstester
- [x] 3D-terreng (av som standard) kan slås av/på i `SogndalMap` og draperer alle eksisterende kartlag (Kartverket, NVE bratthet/utløp, seNorge snøkart) korrekt over terrenget
- [x] `Terrain3DControls` med `2D/3D`, **Panorer / Roter & vipp (venstreklikk)**, `-45°`/`+45°`/`Nord opp`, pitch-kontroll (`0°–80°`), `1.0x`/`1.3x` overdrivelse, 360°-sveip og `?`-hurtighjelp
- [x] Tastaturnavigasjon på PC (`WASD`/piltaster, `Q/E`, `R/F`, `N`, `3`) som ikke forstyrrer skjemafelter
- [x] URL-synk for `3d`, `p` (pitch) og `b` (bearing) i `src/lib/map-url.ts` med utvidede enhetstester
- [x] `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og `npm run test:e2e` passerer grønt (verifisert i GitHub Actions på PR #16)
