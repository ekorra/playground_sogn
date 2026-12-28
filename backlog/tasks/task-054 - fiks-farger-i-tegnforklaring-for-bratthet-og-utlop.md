---
id: task-054
title: Rett farger i tegnforklaringen for bratthet og utløpssoner
status: Done
priority: high
labels:
  - map
  - avalanche
milestone: "M2: UX & lokal lagring"
dependencies:
  - task-034
---

## Description
Tegnforklaringen for bratthetskartet og utløpssonene bruker andre farger enn kartflisene fra NVE. Rødt står som 40–45° i tegnforklaringen, men betyr 45–50° i kartet. `#ff5500` og `#730000` finnes i kartet, men mangler i tegnforklaringen. For utløp er lyst og mørkt byttet om: kort utløp er mørkeblått i kartet, men lyseblått i tegnforklaringen.

Funnet 2026-12-28 under arbeidet med `docs/specs/23-ruter-tegning-og-lagring.md` (del 7), der de faktiske fargene står.

## Implementation Notes
- Endre `STEEPNESS_LEGEND` og `RUNOUT_LEGEND` i `src/config/map-layers.ts`, samt `STEEPNESS_TICKS` i `src/lib/map/legend.ts`.
- Gradklassene er bekreftet av [UT.no](https://hjelp.ut.no/hc/no/articles/360011554920-Om-Bratthet-og-utl%C3%B8psomr%C3%A5dekart). NVEs tjeneste oppgir bare klassenummer.
- Spec 01 beskriver fem bratthetsklasser og må oppdateres til seks.
- Beskyttet `e2e/`-mappe: sjekk om tester bruker dagens etiketter, og be om godkjenning før de endres.

## Acceptance Criteria
- [x] Alle seks bratthetsklasser vises med samme farge som i kartflisene
- [x] Kort, middels og langt utløp vises med samme farge som i kartflisene
- [x] Enhetstest låser fargene til verdiene i flisene
- [x] Grønn `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og eksisterende `npm run test:e2e`
