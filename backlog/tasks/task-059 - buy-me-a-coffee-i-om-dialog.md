---
id: task-059
title: Buy me a coffee i Om-dialogen
status: Done
priority: low
labels:
  - ux
milestone: "M6: Redesign web & mobil"
dependencies:
  - task-041
---

## Description
Slå på den klargjorte støttelenken i **Om**-dialogen, slik at brukere kan gi et frivillig tips. Kontoen er den samme som i `ekorra/MermaidGanttTool`.

Se spesifikasjon: `docs/specs/19-om-dialog-og-kilder.md`.

## Acceptance Criteria
- [x] **Buy me a coffee** i `AboutDialog` åpner `https://buymeacoffee.com/ekorra` i ny fane (web og mobil)
- [x] Kort tekst om at appen er gratis og at tips er frivillig
- [x] Lenken kan overstyres eller skjules med `NEXT_PUBLIC_SUPPORT_URL`
- [x] Ingen script, bilder eller sporing fra tredjepart
- [x] Enhetstester i `tests/unit/about.test.ts`
- [x] Ingen endringer i `e2e/`
