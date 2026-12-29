---
id: task-051
title: Varsel om skredterreng og utløpssoner langs ruta
status: Done
priority: high
labels:
  - ux
  - map
  - avalanche
milestone: "M2: UX & lokal lagring"
dependencies:
  - task-047
  - task-054
---

## Description
Varsle brukeren når ruta går gjennom terreng på 30° eller brattere, eller gjennom utløpssoner for snøskred, og vis hvor.

Se fullstendig spesifikasjon: `docs/specs/23-ruter-tegning-og-lagring.md` (del 7).

## Implementation Notes
- NVE-flisene kan leses i nettleseren, og fargene står i Spec 23, del 7.
- Bruk aldri trygghetsord, heller ikke når ruta ikke har treff.
- Ikke sett `roadmap: true` før funksjonen slippes.

## Acceptance Criteria
- [x] Terreng på 30° eller brattere og utløpssoner varsles med antall meter og markeres på ruta
- [x] Deler uten data vises som ikke kontrollert
- [x] Varselet stemmer med bratthets- og utløpslagene i kartet
- [x] Varselet hindrer ikke lagring, og ingen tekst sier at ruta er trygg
- [x] Enhetstester etter Spec 23, og grønn `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og eksisterende `npm run test:e2e`
