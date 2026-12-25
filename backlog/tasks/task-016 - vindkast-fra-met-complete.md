---
id: task-016
title: Vindkast i punktvarsel – bytt til MET Locationforecast complete
status: To Do
priority: high
labels:
  - weather
milestone: "M2: MVP Sogndal Ski Web App"
dependencies:
  - task-003
---

## Description
Vindkast vises aldri i punktvarselet. Koden leser `wind_speed_of_gust`, men kaller MET-endepunktet `compact`, som ikke inneholder variabelen. Den finnes bare i `complete` (<https://api.met.no/doc/locationforecast/datamodel>). `windGustMs` blir alltid `null`, og «(kast …)» utelates uten forklaring.

Se spesifikasjon: `docs/specs/11-datakvalitet-posisjon-dato-og-vindkast.md`, del 3.

## Implementation Notes
1. `src/lib/weather/met.ts`: endre `MET_LOCATIONFORECAST_URL` til `/complete`. Gi `MetCompactPayload` et nøytralt navn.
2. Cache bare det normaliserte resultatet, som i dag. `complete` er vesentlig større, så rårespons skal ikke lagres.
3. `tests/unit/weather-met.test.ts` linje 104 forventer `/compact`. Oppdater den, og legg til fixture med og uten kast.
4. Kast finnes omtrent de første 60 timene i Norden. Etterpå er `null` riktig, og UI-et skal ikke vise `0`.
5. Kontroller at `formatWind` i `WeatherDetailPanel.tsx` gir «8.0 m/s (kast 14.2) V».
6. Vis kast også per time i 24-timersraden når det er minst 3 m/s over middelvinden, slik at raden ikke blir tettere enn nødvendig.
7. Oppdater `docs/specs/02-met-vaervarsel-og-frost.md`.

**Uendret:** `User-Agent`, maks 4 desimaler, minst 30 min cache og `stale`-fallback.

## Acceptance Criteria
- [ ] `/api/weather` returnerer `windGustMs` for de nærmeste timene
- [ ] Kast vises i værpanelet for et punkt i fjellet
- [ ] Manglende kast vises ikke som `0`
- [ ] Rårespons caches ikke
- [ ] Spec 02 og tester er oppdatert
- [ ] `lint`, `typecheck`, `test`, `build` og `test:e2e` er grønne uten endringer i `e2e/`
