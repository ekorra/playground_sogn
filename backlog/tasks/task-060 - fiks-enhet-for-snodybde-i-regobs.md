---
id: task-060
title: Vis snødybde fra Regobs i riktig enhet
status: Done
priority: high
labels:
  - bug
  - regobs
milestone: "M2: UX & lokal lagring"
dependencies:
  - task-004
---

## Description
Regobs oppgir snødybde og nysnø i meter, men appen viste tallet som centimeter. 0,9 m snø ble derfor vist som «0.9 cm».

Se spesifikasjon: `docs/specs/03-varsom-skred-og-regobs.md`.

## Acceptance Criteria
- [x] Totaldybde og nysnø regnes om fra meter til hele centimeter
- [x] Enhetstest med verdier i meter i `tests/unit/regobs.test.ts`
- [x] Grønn `npm run lint`, `npm run typecheck`, `npm run test` og `npm run build`
