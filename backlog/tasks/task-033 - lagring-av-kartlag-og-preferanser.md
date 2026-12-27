---
id: task-033
title: Lagring av kartlag og visningsvalg i localStorage
status: To Do
priority: high
labels:
  - ux
  - map
  - localstorage
milestone: "M2: UX & lokal lagring"
dependencies:
  - task-020
roadmap: true
roadmap_title: "Lagring av kartlag og preferanser"
roadmap_summary: "Husk valgte kartlag, bakgrunnskart, opasitet, Regobs-filter og 3D-valg mellom økter i nettleseren."
roadmap_order: 1
---

## Description
Lagre brukerens aktive kartlag, opasitet, bakgrunnskart, tema, Regobs-filter og 3D-valg lokalt i `localStorage` slik at oppsettet huskes mellom økter uten innlogging.

Synkronisering til Neon PostgreSQL for innloggede brukere er skilt ut til egen sak: `task-042`.

Se fullstendig, detaljert spesifikasjon: `docs/specs/16-lagring-av-kartlag-og-preferanser.md`.

## Implementation Notes
- **Kun `localStorage` i denne saken:** Ingen database-migreringer, ingen API-ruter og ingen Firebase Auth-endringer (det ligger i `task-042`).
- **Lagringsnøkkel:** `playground_sogn:preferences:v1`.
- **Per-felt URL-prioritet:** Parametere som er eksplisitt satt i URL-en (`?base=...`, `?layers=...`, `?so=...`, `?ro=...`, `?tema=...`, `?3d=...`, `?skygge=1`) skal alltid vinne over `localStorage` for akkurat de feltene. Felt som *ikke* er oppgitt i URL-en kan arves fra `localStorage`.
- **Ikke overskriv ved åpning av delt lenke:** Selve åpningen av en delt lenke skal aldri overskrive lagrede preferanser i `localStorage`. Skriving til `localStorage` skal kun skje etter at initial hydrering er ferdig og brukeren aktivt endrer et valg i UI.
- **Ingen `history.replaceState` ved ren oppstart:** Ved åpning av ren `/` med lagrede preferanser skal `applyInitialState(merged)` kalles uten å skrive preferansene til URL-en før brukeren endrer noe (sikrer at eksisterende E2E-tester som sjekker tom query på `/` fortsatt passerer).
- **`MapPreferences` (v1) felt:**
  - `basemap`: `"topo" | "graatone" | "toporaster"`
  - `layers`: `("steepness" | "runout")[]`
  - `steepnessOpacity`: `0..100`
  - `runoutOpacity`: `0..100`
  - `featureLayers`: `("stations")[]`
  - `hillshadeEnabled`: `boolean`
  - `theme`: `"avalanche" | "snow" | "weather" | "cameras"`
  - `regobsEnabled`: `boolean`
  - `regobsDays`: `1 | 3 | 7` (observasjoner bakover i tid)
  - `regobsCategory`: `"all" | "avalanche_activity" | "danger_sign" | "snow_cover" | "weather" | "general"`
  - `snowEnabled`: `boolean`
  - `snowTheme`: `"sd" | "sdfsw"` (erstatter fjernet `snowMode`)
  - `snowOpacity`: `0..100`
  - `camerasEnabled`: `boolean`
  - `roadWeatherEnabled`: `boolean`
  - `terrain3d`: `boolean`
  - `terrainExaggeration`: `1.0 | 1.3`
  - `version`: `1`
  - `updatedAt`: ISO-8601
- **Hva som IKKE lagres i denne saken:** `lat`/`lng`/`zoom` (eies av `task-046`), `pitch`/`bearing`, `selectedDay` (`dag`), og valgt kartpunkt.
- **Hook-koblinger:**
  - `src/hooks/useSnowLayer.ts`: legg til `applySnowPreferences({ snowTheme, snowOpacity })` (samme mønster som `applyInitialState`).
  - `src/hooks/useRegobs.ts`: legg til `applyRegobsPreferences({ days, category })`.
  - `src/hooks/useTerrain3D.ts`: legg til `applyTerrainPreferences({ exaggeration })`.
  - `src/hooks/useSnowAutoEnable.ts`: kall `recordInitialUrl(mergedInitial)` på sammenslått starttilstand slik at lagret `theme: "snow"` med `snowEnabled: false` ikke slår på snølaget automatisk.
- **Beskyttet `e2e/`-mappe:** Ikke opprett eller endre filer i `e2e/` uten eksplisitt godkjenning fra brukeren.

## Acceptance Criteria
- [ ] `src/lib/preferences/map-preferences.ts` med `MapPreferences` (v1), `DEFAULT_MAP_PREFERENCES`, streng sanitering/validering (tåler korrupt JSON og ukjente felt), trygg `localStorage` read/write (`try/catch`), samt ren funksjon `mergeUrlWithPreferences(search, prefs)` som bevarer per-felt URL-prioritet
- [ ] Hydreringsmetoder i `useSnowLayer`, `useRegobs` og `useTerrain3D` for henholdsvis `snowTheme`/`snowOpacity`, `regobsDays`/`regobsCategory` og `terrainExaggeration`
- [ ] Integrert i `SogndalMap` og `MapCanvas` slik at alle kartlag- og visningsvalg huskes mellom økter uten å overstyre delte URL-parametere og uten å skrive over `localStorage` ved åpning av delt lenke
- [ ] Enhetstester i `tests/unit/map-preferences.test.ts` (defaults, streng sanitering, korrupt `localStorage`, per-felt URL-prioritet, `try/catch` ved utilgjengelig `localStorage`)
- [ ] Grønn `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og eksisterende `npm run test:e2e` (uten endringer i `e2e/`)
