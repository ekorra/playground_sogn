---
id: task-068
title: Sveip bort bunnarket på mobil
status: Done
priority: medium
labels:
  - ux
  - mobil
milestone: "M6: Redesign web & mobil"
dependencies:
  - task-021
  - task-040
---

## Description
Bunnarket («bottom sheet») på mobil kan i dag bare skjules ved å trykke en gang til på den aktive knappen i bunnmenyen. Sveip ned gjør arket mindre, men det stopper på lav høyde. En testbruker prøvde flere ganger å sveipe det bort uten at noe skjedde. Arket skal kunne sveipes helt bort.

Se spesifikasjon: `docs/specs/18-skjulbart-temapanel-og-mer-kart.md` (mobil, «Sveip arket bort»).

## Implementation Notes
- Verktøylinjen for rutetegning ligger i arket, og bunnmenyen åpner det ikke igjen under tegning. Arket er derfor låst til minst lav høyde mens brukeren tegner.
- `task-067` er brukt av arbeidet med 3D-valg på mobil.

## Acceptance Criteria
- [x] Sveip ned fra lav høyde skjuler arket, både fra håndtaket og fra innholdet
- [x] Langt drag ned fra halv høyde skjuler arket med én bevegelse
- [x] Temaknappen i bunnmenyen henter arket fram igjen
- [x] `Kartvalg` og «Ruter» står ikke igjen som åpne når arket er sveipet bort
- [x] Arket kan ikke sveipes bort under rutetegning
- [x] Vannrett sveip i timevarselet flytter ikke arket
- [x] Enhetstester i `tests/unit/sheet.test.ts` er oppdatert, og lint, typecheck, test og build er grønne
