---
id: task-057
title: Hent skredvarsel direkte fra Varsom når serveren ikke får svar
status: Done
priority: high
labels:
  - avalanche
  - reliability
milestone: "M2: UX & lokal lagring"
dependencies:
  - task-004
  - task-043
---

## Description
Skredvarselet manglet av og til fordi NVEs API-er ikke svarte Cloud Run. Nettleseren henter nå varselet rett fra Varsom når serveren feiler, er treg eller bare har et utdatert varsel.

Se spesifikasjon: `docs/specs/25-skredvarsel-reserve-fra-nettleser.md`.

## Acceptance Criteria
- [x] Varselet vises når `/api/avalanche/forecast` feiler, men Varsom svarer nettleseren
- [x] Varsom spørres ikke direkte når serveren svarer raskt med et ferskt varsel
- [x] Et utdatert varsel er fortsatt merket som utdatert
- [x] Enhetstester i `tests/unit/forecast-client.test.ts`
- [x] Grønn `npm run lint`, `npm run typecheck`, `npm run test` og `npm run build`
