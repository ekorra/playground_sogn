---
id: task-012
title: Snøkartlag (NVE seNorge) – aggregert snø, snø fremover, tidsslider og punkt-snødybde
status: Done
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

## Beslutninger (verifisert 2026-12-23)
- **WMS `1.3.0` (`seNorgeGrid_png`):** Verifisert `GetCapabilities` og live `GetMap` for lagene `sd` (snødybde) og `sdfsw` (nysnødybde 1 døgn) med `CRS=EPSG:3857`, `TIME=YYYY-MM-DD`, `FORMAT=image/png` og `TRANSPARENT=TRUE`.
- **NVE GTS (`GridTimeSeries`):** `PrognoseStartDate` kan være `null`, så prognosedager klassifiseres via `date > todayEuropeOslo` (ren UTC-aritmetikk for datointervaller). Koordinater uten gridcelle (vann/fjord) gir HTTP `400` (`"No cell exists"`) og mappes til HTTP `404` med norsk brukermelding.
- **Lazy loading & klikk-prioritet:** Snøkartlaget starter avslått i `SogndalMap` uten flis- eller GTS-kall. Kartklikk hopper over Frost-stasjonsmarkører (`target !== map.getCanvas()`) og sjekker aktive Regobs- og Vegvesen-/kamera-markørlag (`INTERACTIVE_MARKER_LAYER_IDS`) via `queryRenderedFeatures` før punkt-snødybde velges. Når snøkartet er aktivt går fritt kartklikk til `/api/snow/point`; når det er av går fritt kartklikk til `/api/weather` (`task-003`).
- **Caching:** Historiske WMS-fliser caches i 24 t (`max-age=43200`), dagens og prognosefliser i 30 min (`max-age=900`). GTS punktdata caches per 1 × 1 km UTM 33N-celle i 6 t (historikk) eller 15 min (i dag/prognose) med `stale: true`-fallback.
- **Beskyttet `e2e/`-mappe:** Ingen filer i `e2e/` er opprettet eller endret. Spør brukeren før eventuell ny `e2e/tests/snow.spec.ts` legges til.

## Implementation Notes
- Verifiser eksakte lagnavn og `TIME`-format fra `GetCapabilities` på `https://kart.nve.no/enterprise/services/seNorgeGrid_png/ImageServer/WMSServer` ved oppstart av implementasjonen.
- Bruk `https://gts.nve.no/api/GridTimeSeries/{x}/{y}/{startdato}/{sluttdato}/{temalag}.json` for `sd` (snødybde) og `sdfsw` (nysnødybde per døgn) med egen WGS84 → UTM 33N (`EPSG:25833`) konvertering.
- Kartlaget skal starte **avslått som standard** og integreres rent med øvrige lag og detaljpaneler i `SogndalMap` (unngå klikk-konflikt mot Regobs-, Vegvesen- og værstasjonsmarkører).
- Ingen Windy-lenker eller betalte tredjeparts-API-er.
- **Beskyttet `e2e/`-mappe:** Ikke opprett eller endre filer i `e2e/` uten eksplisitt godkjenning fra brukeren.

## Acceptance Criteria
- [x] Delte typer i `src/types/snow.ts` og WGS84 → UTM33N-konvertering i `src/lib/snow/utm33.ts` med enhetstester
- [x] `GET /api/tiles/senorge/[theme]/[date]/[z]/[x]/[y]` med validering og caching (historikk vs. prognose)
- [x] `GET /api/snow/point` mot NVE GTS (`sd` og `sdfsw`) med valgfri `fra`–`til`-periode, aggregering, caching og `stale: true`-fallback
- [x] Snøkart-UI i `SogndalMap` (av som standard) med modus (**Aggregert snø** / **Snø fremover**), **10-dagers tidsslider**, fri **`fra`–`til`-periodevelger**, opasitet og tegnforklaring
- [x] Klikk i kartet viser snødybde (`cm`), akkumulert nysnø (`cm`), netto endring og dag-for-dag oversikt for begge modus
- [x] Enhets- og integrasjonstester i `tests/` som passerer grønt sammen med `lint`, `typecheck`, `test`, `build` og `test:e2e`
