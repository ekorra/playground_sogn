---
id: task-061
title: Rett ustabil fargekontrast-test på PC
status: Done
priority: medium
labels:
  - bug
  - testing
milestone: "M2: UX & lokal lagring"
dependencies:
  - task-032
---

## Description
Fargekontrast-testen på PC (`e2e/tests/a11y.spec.ts`) feilet tilfeldig og kunne stoppe alle PR-er. Knappene i temamenyen (`ThemeNav`) toner mellom to farger når brukeren bytter tema. Testen målte av og til kontrasten midt i overgangen, der tekst og bakgrunn er blandingsfarger.

Testen venter nå til fargeovergangene er ferdige før den måler, slik mobiltesten (`mobile-redesign.spec.ts`) allerede gjør. Kravene i testen er uendret, og alle flater sjekkes fortsatt. Appen er ikke endret.

Endringen i `e2e/` er godkjent av Espen 2026-12-28.

## Acceptance Criteria
- [x] Årsaken er gjenskapt på uendret kode
- [x] PC-testen venter på fargeoverganger før hver axe-sjekk
- [x] Ingen WCAG-regler, flater eller grenseverdier er fjernet
- [x] Gjentatte kjøringer er grønne
- [x] En ekte kontrastfeil i temamenyen får fortsatt testen til å feile
- [x] Grønn `npm run lint`, `npm run typecheck`, `npm run test` og `npm run build`
