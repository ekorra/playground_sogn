---
id: task-063
title: Vis utløpssoner når serveren ikke får svar fra NVE
status: Done
priority: high
labels:
  - map
  - avalanche
  - reliability
milestone: "M2: UX & lokal lagring"
dependencies:
  - task-002
  - task-057
---

## Description
Utløpssonene manglet i kartet når NVE ikke svarte Cloud Run. Flisene hentes nå rett fra NVE når serveren feiler eller er treg.

Se spesifikasjon: `docs/specs/25-skredvarsel-reserve-fra-nettleser.md`.

## Acceptance Criteria
- [x] Utløpssonene vises når `/api/tiles/nve-runout` feiler, men NVE svarer nettleseren
- [x] Serveren er fortsatt førstevalget når den svarer
- [x] Enhetstester i `tests/unit/runout-protocol.test.ts`
- [x] Grønn `npm run lint`, `npm run typecheck`, `npm run test` og `npm run build`
