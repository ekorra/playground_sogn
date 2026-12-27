---
id: task-041
title: Ny Om-dialog som samler kilder, ansvarsfraskrivelse og fremtidige lenker
status: Done
priority: medium
labels:
  - ux
  - design
  - mobil
milestone: "M6: Redesign web & mobil"
---

## Description
Innfør et **Om**-valg nederst i venstre meny (web) og som 5. valg i `BottomNav` (mobil) som åpner en felles `AboutDialog`. Samler `MapAttribution`, `AVALANCHE_DISCLAIMER`, `Veikart`, versjonsinfo og klargjorte env-styrte lenker for **Tilbakemelding** og **Buy me a coffee**, og fjerner fast kildelinje på kartet og flytende `Kilder`-knapp på mobil.

Se spesifikasjon: `docs/specs/19-om-dialog-og-kilder.md`.

## Acceptance Criteria
- [x] Spesifikasjon i `docs/specs/19-om-dialog-og-kilder.md`
- [x] `src/config/about.ts` med trygg `https://`-validering for valgfri `NEXT_PUBLIC_FEEDBACK_URL` og `NEXT_PUBLIC_SUPPORT_URL`
- [x] Felles `AboutDialog`-komponent med `MapAttribution`, `AVALANCHE_DISCLAIMER`, `Veikart`-lenke, versjonsmerke og klargjorte knapper for tilbakemelding / støtte
- [x] **Om**-knapp nederst i `ThemeNav` (web) og som 5. valg i `BottomNav` (mobil)
- [x] Fast `MapAttribution`-linje fjernet fra `DesktopMapOverlays` og flytende `Kilder`-knapp fjernet fra `MobileShell`
- [x] Enhetstester i `tests/unit/about.test.ts` og oppdaterte E2E-tester (`place-search.spec.ts`, `terrain-3d.spec.ts`, `mobile-shell.spec.ts`)
