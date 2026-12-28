---
id: task-055
title: Eldre Regobs-observasjoner blir gradvis mer gjennomsiktige i kartet
status: Done
priority: medium
labels:
  - ux
  - map
  - regobs
milestone: "M2: UX & lokal lagring"
dependencies:
  - task-004
  - task-022
---

## Description
Regobs-observasjonene i kartet har farge etter type. Fargene beholdes, men observasjonene skal gradvis bli mer gjennomsiktige jo eldre de er, slik at ferske observasjoner skiller seg ut.

Se spesifikasjon: `docs/specs/03-varsom-skred-og-regobs.md` (Regobs-kartlag).

## Implementation Notes
- Dekkevne etter alder: 100 % (ny) → 55 % (3 døgn) → 25 % (7 døgn eller eldre), lineært mellom punktene. Verdiene ligger i `OBSERVATION_AGE_OPACITY_STOPS` i `src/lib/avalanche/observation-age.ts`.
- Alderen er absolutt, så en observasjon ser lik ut uansett om 24t, 3 dager eller 7 dager er valgt.
- Aldri helt usynlig: gamle observasjoner skal fortsatt kunne ses og trykkes på. Ugyldig tidspunkt behandles som gammelt.
- En klynge er like tydelig som den nyeste observasjonen i den (`clusterProperties` med `max`).
- Listen og detaljvisningen tones ikke ned, av hensyn til lesbarhet.
- **Beskyttet `e2e/`-mappe:** Ingen endringer i `e2e/`.

## Acceptance Criteria
- [x] Punkter i kartet blir gradvis mer gjennomsiktige med alderen, og fargen etter type er uendret
- [x] Klynger følger nyeste observasjon
- [x] Kort forklaring under «Tidsrom» i Skred-temaet
- [x] Enhetstester i `tests/unit/observation-age.test.ts`
- [x] Grønn `npm run lint`, `npm run typecheck`, `npm run test` og `npm run build`
