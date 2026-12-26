---
id: task-036
title: Skill duplikate stedsnavn i stedssøk med nærmeste landemerke og koordinater
status: Done
priority: medium
labels:
  - map
  - ux
milestone: "M6: Redesign web & mobil"
dependencies:
  - task-030
---

## Description
Live `/api/places?q=skjerdingane` returnerte to ulike oppføringer med mer enn 300 m avstand som hadde helt identisk visningstekst (`Skjerdingane`, `Fjell · Sogndal`), noe som gjør det vanskelig for brukeren å velge riktig topp.

## Root Cause
- `PLACES_DEDUP_RADIUS_KM = 0.3` fjerner korrekt bare duplikater innen 300 m, så distinkte topper med samme navn > 300 m fra hverandre beholdes begge i svaret.
- `PlaceSearch.tsx` viste bare `type`, `municipality` og valgfri `elevationM` (`formatPlaceMeta`), som blir identisk for Kartverket-treff der `elevationM` er `null`.
- `rankPlaces` manglet deterministisk tie-breaker når `isSpot`, `startsWith`, `isPeak` og `name.localeCompare` er like.

## Fix
- **`src/lib/places/search.ts`:**
  - Beholder `PLACES_DEDUP_RADIUS_KM = 0.3` (i tråd med Spec 15).
  - La til `computeCompassDirectionNb(fromLat, fromLon, toLat, toLon)` for 8-punkts norsk himmelretning (`N`, `NØ`, `Ø`, `SØ`, `S`, `SV`, `V`, `NV`) basert på sfærisk peiling.
  - La til `describeNearestPlaceContext(lat, lon)` som sammenligner avstand (`distanceKm`) til alle `SOGNDAL_SKI_SPOTS` samt `{ name: "Sogndal", lat: SOGNDAL_CENTER.lat, lon: SOGNDAL_CENTER.lng }` (`ved <navn>` ved `< 0,5 km`, norsk desimalkomma ved `< 10 km`, heltall ved `>= 10 km`, gjenbruker `formatNumber` fra `@/lib/format`).
  - La til `formatPlaceOptionMeta(place, allResults)` som beholder unike treff og kollisjoner med ulike kjente `elevationM` uendret, og utvider tvetydige `(name, type, municipality)`-kollisjoner (case-insensitive `nb`) med nærmeste landemerke/retning og norske koordinater ved å gjenbruke `formatPointCoordinates` fra `@/lib/point-card` (merknad: `src/lib/format.ts` eksporterer ikke `formatCoordinates`, så eksisterende `formatPointCoordinates` ble gjenbrukt uten duplisering).
  - La til deterministisk tie-breaker i `rankPlaces`: nærmest `SOGNDAL_CENTER` først (`distanceKm`), deretter `a.id.localeCompare(b.id)`.
- **`src/components/search/PlaceSearch.tsx`:**
  - Byttet ut lokal `formatPlaceMeta(place)` med `formatPlaceOptionMeta(place, results)`.
- **`tests/unit/places-search.test.ts`:**
  - La til enhetstester for `PLACES_DEDUP_RADIUS_KM = 0.3`, alle 8 kompassretninger, `describeNearestPlaceContext` (`< 0,5 km`, `< 10 km`, `>= 10 km`), unike treff, duplikate `Skjerdingane`-treff, duplikater med ulike/manglende/likt avrundede høyder, og tie-breaking i `rankPlaces`.
- **`docs/specs/15-stedssok-og-min-posisjon.md`:**
  - Dokumenterte disambiguering og tie-breaking under Del A (`UI`).

## Acceptance Criteria
- [x] `PLACES_DEDUP_RADIUS_KM` beholdes på `0.3` km
- [x] Unike treff og duplikater med ulike kjente høyder beholder kort metatekst (`type · kommune` / `type · kommune · N moh.`) uendret
- [x] Duplikate treff som deler `(name, type, municipality)` (case-insensitive `nb`) uten ulike kjente høyder utvides med nærmeste landemerke/retning og norske `°N`/`°Ø`-koordinater (`formatPointCoordinates`)
- [x] `computeCompassDirectionNb` returnerer alle 8 norske kompassretninger fra opprinnelse til mål
- [x] `describeNearestPlaceContext` håndterer `< 0,5 km` (`ved ...`), `< 10 km` (desimalkomma) og `>= 10 km` (heltall)
- [x] `rankPlaces` bryter likhet deterministisk med avstand til `SOGNDAL_CENTER`, deretter `id`
- [x] `e2e/` og `.agents/` er urørte
- [x] `lint`, `typecheck`, `test`, `build` og `test:e2e` er grønne i CI
