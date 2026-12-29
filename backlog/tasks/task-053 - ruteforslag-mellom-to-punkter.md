---
id: task-053
title: Foreslå rute mellom to punkter med minst mulig skredterreng
status: Done
priority: medium
labels:
  - ux
  - map
  - avalanche
milestone: "M2: UX & lokal lagring"
dependencies:
  - task-047
  - task-049
  - task-051
---

## Description
La brukeren markere start og mål, og foreslå en rute som i størst mulig grad unngår terreng på 30° eller brattere og utløpssoner. Gjenværende skredterreng varsles.

Se fullstendig spesifikasjon: `docs/specs/24-ruteforslag-mellom-to-punkter.md`.

## Implementation Notes
- Kjør beregningen i en Web Worker i nettleseren.
- Egen bryter: `?labs=ruteforslag`.
- Implementert bak bryteren. Før den slippes, skal Espen vurdere minst fem forslag og måle tiden på mobil (Spec 24, Testkrav).
- Ikke sett `roadmap: true` før funksjonen slippes.

## Acceptance Criteria
- [x] Forslag vises mellom to punkter og kan justeres og lagres som en vanlig rute
- [x] Terreng på 30° eller brattere og utløpssoner unngås når det finnes en rimelig vei rundt, og resten varsles
- [x] Manglende data gir en forklaring, ikke et forslag
- [x] Kartet kan brukes mens ruta beregnes, og beregningen kan avbrytes
- [x] Enhetstester etter Spec 24, og grønn `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og eksisterende `npm run test:e2e`
