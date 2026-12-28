---
id: task-050
title: Frihåndstegning av skiruter
status: To Do
priority: high
labels:
  - ux
  - map
milestone: "M2: UX & lokal lagring"
dependencies:
  - task-047
---

## Description
La brukeren tegne ruta på frihånd med finger eller mus, slik at den lettere følger terrenget. Strøket blir vanlige rutepunkter som kan redigeres.

Se fullstendig spesifikasjon: `docs/specs/23-ruter-tegning-og-lagring.md` (del 6).

## Implementation Notes
- Kartet må fortsatt kunne flyttes og zoomes under tegning, med to fingre på mobil og `Space` + dra på PC.
- Ikke sett `roadmap: true` før funksjonen slippes.

## Acceptance Criteria
- [ ] Frihånd virker med mus og berøring og kan kombineres med enkeltpunkter
- [ ] Kartet kan flyttes og zoomes uten å forlate frihåndstegning
- [ ] Strøket forenkles uten synlig avvik og holder ruta innenfor 500 punkter
- [ ] Ett strøk angres med ett trykk
- [ ] Enhetstester etter Spec 23, og grønn `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og eksisterende `npm run test:e2e`
