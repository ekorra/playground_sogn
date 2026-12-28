---
id: task-064
title: Vis snødybde fra snøkartet når punktverdier mangler
status: Done
priority: high
labels:
  - snow
  - reliability
milestone: "M2: UX & lokal lagring"
dependencies:
  - task-012
  - task-057
---

## Description
NVEs punkt-API svarer ikke alltid Cloud Run og kan ikke kalles fra nettleseren. Når eksakte tall mangler, vises intervallene for snødybde og nysnø fra snøkartet.

Se spesifikasjon: `docs/specs/25-skredvarsel-reserve-fra-nettleser.md`.

## Acceptance Criteria
- [x] Punktkortet og Snø-temaet viser intervaller fra snøkartet når punktverdiene mangler
- [x] Tallene er tydelig merket som intervaller fra snøkartet
- [x] Ukjente farger gir ikke noe intervall
- [x] Enhetstester i `tests/unit/snow-map-estimate.test.ts`
- [x] Grønn `npm run lint`, `npm run typecheck`, `npm run test` og `npm run build`
