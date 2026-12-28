---
id: task-058
title: Siden åpner alltid uten snøkartet
status: Done
priority: high
labels:
  - ux
  - map
  - performance
milestone: "M2: UX & lokal lagring"
dependencies:
  - task-023
  - task-033
---

## Description
Snøkartet fra seNorge er tregt å laste. Ett besøk i Snø slo laget på og lagret det, slik at det ble lastet hver gang siden ble åpnet senere. Siden skal alltid åpne uten snøkartet.

Se spesifikasjon: `docs/specs/16-lagring-av-kartlag-og-preferanser.md` (Per-felt URL-prioritet).

## Implementation Notes
- `mergeUrlWithPreferences` ser bort fra `prefs.snowEnabled`. Feltet beholdes i `MapPreferences` v1, så formatet er uendret.
- Lenker med `layers=snow` åpner fortsatt med snøkartet.
- `snowTheme` og `snowOpacity` huskes som før.
- Et lagret Snø-tema (uten `tema=` i URL-en) hindrer ikke at laget slås på når brukeren går til Snø senere i økten.
- **Beskyttet `e2e/`-mappe:** Ingen endringer i `e2e/`.

## Acceptance Criteria
- [x] Siden åpner uten snøkartet, også når det var på ved forrige besøk
- [x] Lenker med `layers=snow` viser snøkartet
- [x] Enhetstester i `tests/unit/map-preferences.test.ts`
- [x] Grønn `npm run lint`, `npm run typecheck`, `npm run test` og `npm run build`
