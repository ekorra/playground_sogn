---
id: task-012
title: Snøkartlag (NVE seNorge) – aggregert snø, snø fremover, tidsslider og punkt-snødybde
status: To Do
priority: medium
labels:
  - map
  - snow
  - weather
milestone: "M2: MVP Sogndal Ski Web App"
dependencies:
  - task-002
---

## Description
Legg til interaktive, 100 % gratis snøkartlag fra **NVE seNorge WMS** og punkt-tidsserier fra **NVE GridTimeSeries (GTS)** direkte i `SogndalMap` — uten eksterne Windy-lenker eller betalte API-er. Brukeren skal kunne veksle mellom **Aggregert snø** og **Snø fremover**, bruke en **10-dagers tidsslider** i begge modus, velge en **valgfri `fra`–`til`-periode** (så lang periode man vil), og **klikke i kartet** for å lese av snødybde og akkumulert nysnø for begge alternativer.

Se fullstendig spesifikasjon: `docs/specs/09-snokart-og-snodybde.md`.

## Implementation Notes
- Verifiser eksakte lagnavn og `TIME`-format fra `GetCapabilities` på `https://kart.nve.no/enterprise/services/seNorgeGrid_png/ImageServer/WMSServer` ved oppstart av implementasjonen.
- Bruk `https://gts.nve.no/api/GridTimeSeries/{x}/{y}/{startdato}/{sluttdato}/{temalag}.json` for `sd` (snødybde) og `sdfsw` (nysnødybde per døgn) med egen WGS84 → UTM 33N (`EPSG:25833`) konvertering.
- Kartlaget skal starte **avslått som standard** og integreres rent med øvrige lag og detaljpaneler i `SogndalMap` (unngå klikk-konflikt mot Regobs-, Vegvesen- og værstasjonsmarkører).
- Ingen Windy-lenker eller betalte tredjeparts-API-er.
- **Beskyttet `e2e/`-mappe:** Ikke opprett eller endre filer i `e2e/` uten eksplisitt godkjenning fra brukeren.

## Acceptance Criteria
- [ ] Delte typer i `src/types/snow.ts` og WGS84 → UTM33N-konvertering i `src/lib/snow/utm33.ts` med enhetstester
- [ ] `GET /api/tiles/senorge/[theme]/[date]/[z]/[x]/[y]` med validering og caching (historikk vs. prognose)
- [ ] `GET /api/snow/point` mot NVE GTS (`sd` og `sdfsw`) med valgfri `fra`–`til`-periode, aggregering, caching og `stale: true`-fallback
- [ ] Snøkart-UI i `SogndalMap` (av som standard) med modus (**Aggregert snø** / **Snø fremover**), **10-dagers tidsslider**, fri **`fra`–`til`-periodevelger**, opasitet og tegnforklaring
- [ ] Klikk i kartet viser snødybde (`cm`), akkumulert nysnø (`cm`), netto endring og dag-for-dag oversikt for begge modus
- [ ] Enhets- og integrasjonstester i `tests/` som passerer grønt sammen med `lint`, `typecheck`, `test`, `build` og `test:e2e`
