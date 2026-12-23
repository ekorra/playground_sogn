---
id: task-004
title: Skredvarsel (Varsom) og observasjoner (Regobs) på kart
status: In Progress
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
- **Parallell utvikling med `task-002` (PR #4):** Bygges uten å røre `task-002`-filer eller `e2e/` — leveres med kompakt varselkort på `/`, egen interaktiv kartvisning på `/skred` og gjenbrukbar MapLibre-modul (`src/lib/avalanche/regobs-map-layer.ts`) for enkel innkobling i `SogndalMap` etter merge av PR #4.
- **Caching:** In-memory `MemoryCache` med stale-fallback — 20 min TTL for Varsom (`X-Cache: HIT|MISS|STALE`) og 7 min TTL for Regobs (ufiltrert per tidsrom slik at kategoribytte gjenbruker varm cache).

## Acceptance Criteria
- [ ] `GET /api/avalanche/forecast` og `GET /api/avalanche/observations` med caching
- [ ] Kompakt skredvarsel-kort med faregrad (1–5) og lenke til `varsom.no`
- [ ] Regobs-observasjoner plottet på kartet med filter og detaljvisning
- [ ] Ansvarsfraskrivelse synlig for brukeren
- [ ] Enhets- og integrasjonstester med mockede data
