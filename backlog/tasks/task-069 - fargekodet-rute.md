---
id: task-069
title: Farger på ruta etter skredterreng og utløpssoner
status: Done
priority: medium
labels:
  - ux
  - map
  - avalanche
milestone: "M2: UX & lokal lagring"
dependencies:
  - task-051
---

## Description
Vis skredterreng og utløpssoner med farger på selve ruta, så brukeren ser hvilke deler som krever vurdering uten å slå på kartlagene.

Se fullstendig spesifikasjon: `docs/specs/23-ruter-tegning-og-lagring.md` (del 7).

## Implementation Notes
- Rødt for 30° eller brattere, NVEs blåfarger for utløpssoner, lys grå uten treff og stiplet der ruta ikke er kontrollert.
- Ikke grønt, så fargen ikke leses som at det er trygt å gå.

## Acceptance Criteria
- [x] Ruta er farget i kartet, og varselet og høydeprofilen bruker de samme fargene
- [x] Varselet viser meter for kort, middels og langt utløp hver for seg
- [x] Ruta har mørk kant og er synlig med bratthets- og utløpslaget på
- [x] En rute som ikke er kontrollert ennå, ser ikke ut som en rute uten treff
- [x] Enhetstester etter Spec 23, og grønn `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og eksisterende `npm run test:e2e`
