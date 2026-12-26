---
id: task-035
title: Vis utsatte himmelretninger i rødt i AspectCompass
status: Done
priority: medium
labels:
  - avalanche
  - ux
  - design
milestone: "M6: Redesign web & mobil"
dependencies:
  - task-022
---

## Description
I skredvarsel-kompasset (`AspectCompass`) ble utsatte himmelretninger fylt med mørk `ink` (`#12242B`). Når alle åtte himmelretninger er utsatt (`"11111111"`, «alle himmelretninger»), fremsto kompasset som en helt svart ring, og brukeren opplevde at det ikke tydelig signaliserte fare slik Varsom gjør med rødfarge.

## Fix
- Lagt til designtoken `--color-aspect-danger: #dc2626` i `src/app/globals.css` og `COLOR_TOKENS.aspectDanger` (`#DC2626`) + `TOKEN_CSS_VARS.aspectDanger` i `src/lib/ui/tokens.ts`.
- Lagt til WCAG 2.2-kontrastkrav (`>= 3.0:1`) i `SPEC_CONTRAST_REQUIREMENTS` for `aspectDanger` mot både `surface` (`#FFFFFF`) og `fillStrong` (`#DCE5E8`).
- Oppdatert `src/components/avalanche/AspectCompass.tsx` til å fylle utsatte sektorer med `COLOR_TOKENS.aspectDanger` i stedet for `COLOR_TOKENS.ink`.
- Lagt til enhetstest i `tests/unit/avalanche-theme.test.ts` og oppdatert `docs/specs/03-varsom-skred-og-regobs.md`.

## Acceptance Criteria
- [x] Designtoken `--color-aspect-danger` / `COLOR_TOKENS.aspectDanger` (`#DC2626`) er definert og speilet mellom `globals.css` og `tokens.ts`
- [x] `SPEC_CONTRAST_REQUIREMENTS` verifiserer >= 3,0:1 kontrast for `aspectDanger` mot `surface` og `fillStrong`
- [x] `AspectCompass` viser utsatte himmelretninger i rødt (`COLOR_TOKENS.aspectDanger`) og ikke-utsatte i `COLOR_TOKENS.fillStrong`
- [x] Enhetstest i `tests/unit/avalanche-theme.test.ts` dekker fargevalget i `AspectCompass`
- [x] `docs/specs/03-varsom-skred-og-regobs.md` er oppdatert
- [ ] `lint`, `typecheck`, `test`, `build` og `test:e2e` er grønne i CI
