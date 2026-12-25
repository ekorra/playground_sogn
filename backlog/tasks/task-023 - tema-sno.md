---
id: task-023
title: Tema Snø – snødybde, søylediagram og tilbakeblikk
status: Done
priority: medium
labels:
  - snow
  - ux
milestone: "M6: Redesign web & mobil"
dependencies:
  - task-020
---

## Description
`SnowLayerControls` viser i dag modus, tema, dato, avspilling, fire hurtigvalg, to datofelt og opasitet samtidig. Snødybden for et punkt ligger i et eget panel. Samle dette i ett tema der svaret (cm på valgt sted og dag) står først, og sjeldne valg ligger lenger ned.

Se spesifikasjon: `docs/specs/12-redesign-web-og-mobil.md`, «Temaene → Snø», og bildene `web-sno.jpg` og `mobil-sno.jpg`.

## Implementation Notes
1. **`src/components/themes/SnowTheme.tsx`** erstatter `SnowLayerControls` i `buildDesktopThemePanels.snow`. `SnowPointDetailPanel` beholdes til `task-029`, men graf, tabell og formatering deles via `SnowBars`, `SnowDailyTable` og `src/lib/snow/snow-ui.ts`.
2. **Første besøk i temaet slår på snølaget** via `src/hooks/useSnowAutoEnable.ts` og `evaluateSnowAutoEnable`. Slår brukeren det av, kommer det ikke på igjen ved temabytte. Kommer brukeren via URL med `tema=sno` uten `snow` i `layers`, respekteres URL-en.
3. **`SnowBars`** (`src/components/ui/SnowBars.tsx`):
   - Én `<button>` per dag med navn «søndag 27. desember, 88 cm, 22 cm nysnø, prognose».
   - Til og med i dag: fylt `snow-past`. Prognose: `snow-forecast` med kant. Valgt: `ink`.
   - Tabulator går til valgt dag, og piltaster/Home/End flytter mellom dager (roving `tabindex`, `event.preventDefault()` så `useTerrain3D` ikke panorerer kartet).
   - Manglende verdi: tomt felt med prikk på grunnlinjen (`data-missing="true"`). Aldri null-søyle.
   - Mer enn 40 dager: ingen knapper per søyle — viser SVG-oversikt med én `<input type="range">`-skyvekontroll.
   - Skala starter på 0. Største verdi vises ved toppen (`snow-bars-max-label`).
4. **Perioder:** standard i `useSnowLayer` (og hurtigvalget «10 dager») er 9 dager bakover til 6 dager fremover (`-9..+6`), slik at historikk og prognose ses samlet, med midnatt-rullering i `src/lib/snow/dates.ts`.
5. **«Egne datoer»** viser datofeltene (`text-base lg:text-xs`). Feil fra `validateSnowPeriod` står ved feltene med `role="alert"` (`StatusNote tone="error"`).
6. **Avspilling:** `aria-pressed`, av som standard og stopper ved enhver brukerhandling (dato, tema, modus, periode, av/på).
7. **Ordbruk:** «beregnet», aldri «målt», inkl. «Beregnet for ruter på 1 × 1 km.»
8. **Modusknappene** «Aggregert snø» / «Snø fremover» beholdes under tilbakeblikk til de fjernes i `task-028`.

## Tilstander
Ingen punkt valgt, laster, `404` (vann, uten «Prøv igjen»), feil med «Prøv igjen», `stale`, bare prognose, bare historikk, `0 cm` hele perioden.

## Tester
- Enhet: `tests/unit/snow-ui.test.ts` (høyder/skala/nysnø, manglende verdier vs 0, `>40` dager fallback, navn per søyle, roving tabindex/piltaster, auto-aktiveringsregel og token/ordbrukskontrakter) + nytt `-9..+6` rollover-case i `tests/unit/snow-dates.test.ts`.
- E2E: `e2e/tests/snow.spec.ts` (godkjent av brukeren i oppgaveoppstart; mocker alle eksterne kall og fliser deterministisk).

## Acceptance Criteria
- [x] Snødybde for valgt sted og dag er synlig uten rulling på 390 × 844 i halv høyde
- [x] Historikk og prognose kan skilles uten farge
- [x] Alle dagens valg finnes fortsatt: tema, periode, egne datoer, avspilling, styrke, tabell og summer
- [x] Diagrammet kan brukes med tastatur og skjermleser
- [x] Ingen snøkall før temaet eller laget er åpnet
- [x] Teksten sier «beregnet», aldri «målt»
- [x] `lint`, `typecheck`, `test`, `build` og `test:e2e` er grønne (verifisert via GitHub Actions CI)
