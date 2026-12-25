---
id: task-003
title: Værvarsel (MET / Yr) og live målestasjoner (Frost API)
status: Done
priority: high
labels:
  - mvp
  - weather
  - map
milestone: "M2: MVP Sogndal Ski Web App"
dependencies:
  - task-001
  - task-002
---

## Description
Lag server-side proxy, normalisering og caching for **MET Norway Locationforecast 2.0** (med terrenghøydeoppslag fra **Kartverket Høydedata API** og fallback til MET-modellhøyde) samt **MET Frost API** for live målestasjoner. Integrer både hurtigvalg for kjente skisteder/topper rundt Sogndal, fritt klikk i kartet for punkt-varsel, togglebart værstasjonslag (av som standard) og felles detaljpanel i `SogndalMap`.

Se fullstendig, godkjent spesifikasjon: `docs/specs/02-met-vaervarsel-og-frost.md`.

## Implementation Notes
- Bygger oppå `SogndalMap` slik det ligger på `main` etter `task-002`, `task-004` (Varsom/Regobs) og `task-007` (Auth).
- `stations`-laget skal være skrudd **av som standard** (aktiveres i `LayerControlPanel` og støttes i `layers=` URL-parameter uten å endre standard tom URL).
- Fritt kartklikk for punkt-varsel skal ikke trigges når brukeren klikker på en aktiv Regobs-observasjon/cluster eller en stasjonsmarkør, og kun ett detaljpanel (`WeatherDetailPanel` eller `RegobsDetailPanel`) skal vises om gangen.
- Brukeren har gitt eksplisitt tillatelse (jf. `AGENTS.md` §1) til å opprette én ny E2E-testfil `e2e/tests/weather.spec.ts` med deterministiske route-mocks. Eksisterende filer i `e2e/` skal ikke endres.
- **MapLibre v5 + Tailwind v4 markør-fiks (PR #10):** Frost-stasjonenes `<button>` (med `block` og `hover:scale-105`) er pakket inn i en ren ytre `<div>`-wrapper før den sendes til `new maplibregl.Marker({ element: wrapper })`, slik at Tailwind v4s frittstående `scale` ikke forskyver MapLibres `transform: translate(...)` ved hover og MapLibre ikke overskriver knappens norske `aria-label`. Propagering stoppes på `pointerdown`, `mousedown` og `click`.
- **Klikk-prioritet og panelkoordinering etter merge:** Felles `handleMapClick` i `SogndalMap` sjekker `target !== map.getCanvas()` og `INTERACTIVE_MARKER_LAYER_IDS` (Regobs, Vegvesen/lokale kameraer, vegvær), prioriterer punkt-snødybde (`/api/snow/point`) når NVE seNorge snøkart er aktivt og faller ellers til `/api/weather`. Kun ett nedre detaljpanel vises om gangen (`RegobsDetailPanel`, `WeatherDetailPanel`, `VegvesenWeatherDetailPanel` eller `SnowPointDetailPanel`).

## Acceptance Criteria
- [x] Delte typer i `src/types/weather.ts` og kuraterte skisteder i `src/config/ski-spots.ts`
- [x] `GET /api/weather` med koordinatvalidering, 3-desimals avrunding, Kartverket høydeoppslag (`altitude`) + fallback, beskrivende `User-Agent`, minimum 30 min cache og `stale: true`-fallback
- [x] `GET /api/stations` med `bbox`-validering, `FROST_CLIENT_ID` kun på server, `configured: false`-respons når nøkkel mangler, håndtering av Frost HTTP `412`, to-trinns cache (12t `sources` / 10m `observations`) og `stale: true`-fallback
- [x] Hurtigvalg for skisteder (`SkiSpotBar`), fritt kartklikk, togglebart værstasjonslag (av som standard) med temperatur-badges og `WeatherDetailPanel` integrert i `SogndalMap`
- [x] Enhets- og integrasjonstester i `tests/` med mockede MET-, Kartverket- og Frost-responser
- [x] Ny Playwright E2E-test `e2e/tests/weather.spec.ts` (uten å endre eksisterende filer i `e2e/`) — verifiseres i CI ved PR (`lint`, `typecheck`, `test`, `build` og `test:e2e`)
