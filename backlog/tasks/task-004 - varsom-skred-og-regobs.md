---
id: task-004
title: Skredvarsel (Varsom) og observasjoner (Regobs) på kart
status: Done
priority: high
labels:
  - mvp
  - avalanche
  - map
milestone: "M2: MVP Sogndal Ski Web App"
dependencies:
  - task-001
  - task-002
---

## Description
Integrer Varsom skredvarsel for Indre Sogn / Sogndal og Regobs-observasjoner (GeoJSON) som togglebart kartlag med tidsfilter og detaljpanel.

Se spesifikasjon: `docs/specs/03-varsom-skred-og-regobs.md`.

## Beslutninger (verifisert 2026-12-23)
- **Varsom API:** `v6.3.2` (`/AvalancheWarningByRegion/Detail/{regionId}/1/{fromDate}/{toDate}`), standardregion **Indre Sogn (`RegionId = 3029`, Type A)**.
- **Regobs API:** `v5` (`POST https://api.regobs.no/v5/Search`) filtrert på snø (`SelectedGeoHazards: [10]`), `LangKey: 1`, `Extent` fra `SOGNDAL_BBOX` og siste `N` dager (`1..14`, standard `3`).
- **Direkte integrasjon i `SogndalMap`:** Etter at PR #4 (`task-002`) ble merget inn i `main`, ble `feat/task-004-varsom-regobs` rebasert på `origin/main` og Varsom-kortet samt Regobs-kartlaget koblet direkte inn i `SogndalMap.tsx` (ingen duplikat `/skred`-rute). Levert i PR #6 (`e931bcc`).
- **E2E-test (godkjent av bruker):** Lagt til `e2e/tests/avalanche.spec.ts` med deterministiske mockede svar for Varsom, Regobs, filter og API-validering.
- **Lazy loading & z-order:** Regobs starter avslått (`false`) slik at ingen ekstra API-kall gjøres ved første sidelast. `getFirstRegobsLayerId` (inngår i felles `getFirstPointOverlayLayerId` i `SogndalMap`) sikrer at Regobs-punkter alltid tegnes over bakgrunnskart, utløpssoner og bratthetskart.
- **Caching:** In-memory `MemoryCache` med stale-fallback — 20 min TTL for Varsom (`X-Cache: HIT|MISS|STALE`) og 7 min TTL for Regobs (ufiltrert per tidsrom slik at kategoribytte gjenbruker varm cache).

## Acceptance Criteria
- [x] `GET /api/avalanche/forecast` og `GET /api/avalanche/observations` med caching
- [x] Kompakt skredvarsel-kort med faregrad (1–5) og lenke til `varsom.no`
- [x] Regobs-observasjoner plottet på kartet med filter og detaljvisning
- [x] Ansvarsfraskrivelse synlig for brukeren
- [x] Enhets-, integrasjons- og E2E-tester med mockede data
