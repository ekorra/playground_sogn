---
id: task-040
title: Skjulbart temapanel og fullskjerm kart på web og mobil
status: Done
priority: medium
labels:
  - ux
  - kart
  - mobil
milestone: "M6: Redesign web & mobil"
---

## Description
Gjør det mulig å vise mer av kartet ved å kunne skjule aktivt temapanel på web og mobil (`collapsed`-tilstand), samt en egen fullskjerm-modus på mobil som skjuler toppfelt, bunnmeny og ark.

Se spesifikasjon: `docs/specs/18-skjulbart-temapanel-og-mer-kart.md`.

## Acceptance Criteria
- [x] Spesifikasjon i `docs/specs/18-skjulbart-temapanel-og-mer-kart.md`
- [x] Web: trykk på aktiv fane i `ThemeNav` (eller lukkeknapp `«` i sidepanelet) skjuler `<aside>` slik at kartet får `380 px` ekstra bredde uten å remontere MapLibre
- [x] Web: trykk på en temafane mens panelet er skjult åpner sidepanelet igjen med valgt tema (ingen ekstra flytende knapp på kartet)
- [x] Mobil: ny `"collapsed"`-tilstand i `SheetSnap` + `resolveThemeNavAction` (trykk på aktiv fane skjuler arket, trykk på fane når skjult åpner til `"half"`)
- [x] Mobil: egen fullskjerm-knapp (`Fullskjerm kart` / `Avslutt fullskjerm`) som skjuler topplinje, bunnmeny, øvrige kartknapper og ark, med `Escape`-lukking og automatisk avslutt ved nytt punktvalg
- [x] Enhetstester i `tests/unit/sheet.test.ts` oppdatert og utvidet
