---
id: task-051
title: Varsel om skredterreng og utløpssoner langs ruta
status: To Do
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
- NVE-flisene kan leses i nettleseren, og fargene står i Spec 23, del 7. Bekreft gradklassene mot NVEs dokumentasjon.
- Bruk aldri trygghetsord, heller ikke når ruta ikke har treff.
- Ikke sett `roadmap: true` før funksjonen slippes.

## Acceptance Criteria
- [ ] Terreng på 30° eller brattere og utløpssoner varsles med antall meter og markeres på ruta
- [ ] Deler uten data vises som ikke kontrollert
- [ ] Varselet stemmer med bratthets- og utløpslagene i kartet
- [ ] Varselet hindrer ikke lagring, og ingen tekst sier at ruta er trygg
- [ ] Enhetstester etter Spec 23, og grønn `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og eksisterende `npm run test:e2e`
