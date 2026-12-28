---
id: task-058
title: Hent Regobs-observasjoner direkte når serveren ikke får svar
status: Done
priority: high
labels:
  - regobs
  - reliability
milestone: "M2: UX & lokal lagring"
dependencies:
  - task-004
  - task-057
---

## Description
Regobs har samme feil som skredvarselet: kilden svarer nettleseren, men ikke alltid Cloud Run. Observasjonene hentes nå rett fra Regobs når serveren feiler, er treg eller bare har utdaterte data.

Se spesifikasjon: `docs/specs/25-skredvarsel-reserve-fra-nettleser.md`.

## Acceptance Criteria
- [x] Observasjonene vises når `/api/avalanche/observations` feiler, men Regobs svarer nettleseren
- [x] Samme søk, normalisering og kreditering som på serveren
- [x] Utdaterte data er fortsatt merket som utdaterte
- [x] Enhetstester i `tests/unit/observations-client.test.ts`
- [x] Grønn `npm run lint`, `npm run typecheck`, `npm run test` og `npm run build`
