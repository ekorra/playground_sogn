---
id: task-013
title: 3D-terreng og 3D-navigasjon i nettleser (turplanlegging på PC)
status: To Do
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

## Implementation Notes
- Bruk gratis Terrarium DEM (`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png`, `encoding: "terrarium"`, `maxzoom: 14`) som standardkilde i `src/config/terrain.ts`, med `exaggeration: 1.0` som standard (ekte helningsproporsjoner).
- Kartet skal starte i **2D som standard** slik at standard URL forblir tom (`""`) og alle eksisterende E2E-tester fortsetter å passere uten endring.
- Prioriter brukervennlig PC-navigasjon:
  - **Panorer vs. Roter & vipp (venstreklikk/trackpad)** slik at brukere uten ekstern mus enkelt kan rotere og vippe i 3D.
  - Synlige knapper for `2D/3D`, `-45°` / `+45°`, `Nord opp`, pitch-slider/presets (`0°–80°`), `360° sveip` rundt senter og `?`-hurtighjelp.
  - Tastatursnarveier (`WASD`/piltaster, `Q/E`, `R/F`, `N`, `3`, `+/-`) som ignoreres når fokus er i inputfelter.
- **Beskyttet `e2e/`-mappe:** Ikke opprett eller endre filer i `e2e/` uten eksplisitt godkjenning fra brukeren.

## Acceptance Criteria
- [ ] `src/config/terrain.ts`, `src/lib/map/terrain-3d.ts` og `src/lib/map/keyboard-3d.ts` implementert med enhetstester
- [ ] 3D-terreng (av som standard) kan slås av/på i `SogndalMap` og draperer alle eksisterende kartlag (Kartverket, NVE bratthet/utløp, seNorge snøkart) korrekt over terrenget
- [ ] `Terrain3DControls` med `2D/3D`, **Panorer / Roter & vipp (venstreklikk)**, `-45°`/`+45°`/`Nord opp`, pitch-kontroll (`0°–80°`), `1.0x`/`1.3x` overdrivelse, 360°-sveip og `?`-hurtighjelp
- [ ] Tastaturnavigasjon på PC (`WASD`/piltaster, `Q/E`, `R/F`, `N`, `3`) som ikke forstyrrer skjemafelter
- [ ] URL-synk for `3d`, `p` (pitch) og `b` (bearing) i `src/lib/map-url.ts` med utvidede enhetstester
- [ ] `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og `npm run test:e2e` passerer grønt
