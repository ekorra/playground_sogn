---
id: task-052
title: Tidsanslag for skiruter med egen fart
status: To Do
priority: medium
labels:
  - ux
  - map
milestone: "M2: UX & lokal lagring"
dependencies:
  - task-047
  - task-049
---

## Description
Anslå hvor lang tid en rute tar, basert på lengde, stigning, nedkjøring og brukerens egen gjennomsnittsfart.

Se fullstendig spesifikasjon: `docs/specs/23-ruter-tegning-og-lagring.md` (del 8).

## Implementation Notes
- Farten lagres i `playground_sogn:tour-settings:v1` og følger ikke med i delte lenker.
- Ikke sett `roadmap: true` før funksjonen slippes.

## Acceptance Criteria
- [ ] Brukeren kan sette fart på flatt og oppover og fart ned, og valgene huskes
- [ ] Anslaget vises for opp, ned og samlet, og er merket «ca.» og «uten pauser»
- [ ] Anslaget oppdateres når ruta eller farten endres
- [ ] Anslag vises ikke når høydedata mangler
- [ ] Enhetstester etter Spec 23, og grønn `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og eksisterende `npm run test:e2e`
