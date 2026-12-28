---
id: task-049
title: Høydeprofil, stigning og fall for skiruter
status: To Do
priority: medium
labels:
  - ux
  - map
  - 3d
milestone: "M2: UX & lokal lagring"
dependencies:
  - task-013
  - task-047
---

## Description
Vis høydeprofil, samlet stigning, samlet fall og høyeste punkt for en rute, basert på terrengflisene appen allerede bruker til 3D. Bruker samme feature switch som `task-047`.

Se fullstendig spesifikasjon: `docs/specs/23-ruter-tegning-og-lagring.md` (del 5).

## Implementation Notes
- Les Terrarium-flisene direkte i nettleseren. Ikke send rutepunkter til serveren.
- Ikke sett `roadmap: true` før funksjonen slippes.

## Acceptance Criteria
- [ ] Høydeprofil, stigning, fall og høyeste punkt vises for lagrede ruter og under tegning
- [ ] Peker på profilen markerer samme sted i kartet
- [ ] Verdiene er merket som omtrentlige, og manglende data vises aldri som 0 moh.
- [ ] Høydene er kontrollert mot kjente høyder i `SOGNDAL_SKI_SPOTS`
- [ ] Enhetstester etter Spec 23, og grønn `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og eksisterende `npm run test:e2e`
