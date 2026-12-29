---
id: task-066
title: Skarpere terreng, terrengskygge i 2D og 3D, himmel og dis
status: In Progress
priority: high
labels:
  - map
  - ux
milestone: "M2: UX & lokal lagring"
dependencies:
  - task-013
  - task-026
---

## Description
Bytt til terrengdata basert på Kartverkets 1 meters modell, med dagens terreng som reserve. Slå på terrengskygge som standard i 2D og 3D, og legg til himmel og dis i 3D.

Se fullstendig spesifikasjon: `docs/specs/27-bedre-terreng-og-skygge.md`.

## Implementation Notes
- Ligger bak `?labs=terreng` til Espen har testet på egen telefon.
- Høydeprofilen for ruter skal fortsatt bruke dagens terrengkilde.

## Acceptance Criteria
- [ ] 3D og terrengskygge bruker 1 m-data når `terreng` er på, og dagens terreng når kilden feiler
- [ ] Terrengskygge er på som standard i 2D og 3D, kan slås av, og valget huskes
- [ ] Himmel og dis vises i 3D
- [ ] Kartet er uendret når `terreng` er av
- [ ] Høydeprofilen gir samme tall som før
- [ ] Kilden er kreditert
- [ ] Enhetstester etter Spec 27, og grønn `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og eksisterende `npm run test:e2e`
