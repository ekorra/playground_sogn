---
id: task-023
title: Tema Snø – snødybde, søylediagram og tilbakeblikk
status: To Do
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
1. **`src/components/themes/SnowTheme.tsx`** erstatter `SnowLayerControls`. `SnowPointDetailPanel` beholdes til `task-029`, men graf og tabell flyttes til delte komponenter.
2. **Første besøk i temaet slår på snølaget.** Slår brukeren det av, skal det ikke komme på igjen ved temabytte. Kommer brukeren via URL med `tema=sno` uten `snow` i `layers`, respekteres URL-en.
3. **`SnowBars`** (`src/components/ui/SnowBars.tsx`):
   - Én `<button>` per dag med navn «søndag 27. desember, 88 cm, 22 cm nysnø, prognose».
   - Til og med i dag: fylt `snow-past`. Prognose: `snow-forecast` med kant. Valgt: `ink`.
   - Tabulator går til valgt dag, og piltaster flytter mellom dager (roving `tabindex`).
   - Manglende verdi: tomt felt med prikk på grunnlinjen. Aldri null-søyle.
   - Mer enn 40 dager: ingen knapper per søyle. Bruk linjegraf eller smale søyler med én skyvekontroll, siden trykkflatene blir for små.
   - Skala starter på 0. Vis største verdi ved toppen.
4. **Perioder:** standard er 9 dager bakover til 6 dager fremover, slik at historikk og prognose ses samlet. `getSliderDatesForMode` deler i dag dette i to modus. `/api/snow/point` støtter allerede blandet periode.
5. **«Egne datoer»** viser datofeltene. Feil fra `validateSnowPeriod` står ved feltene med `role="alert"`.
6. **Avspilling:** `aria-pressed`, stopper ved enhver brukerhandling. Av som standard når `prefers-reduced-motion` gjelder, men kan startes.
7. **Ordbruk:** «beregnet», ikke «målt». Vis hva seNorge er: «Beregnet for ruter på 1 × 1 km.»
8. **Modusknappene** «Aggregert snø» / «Snø fremover» fjernes først i `task-028`. Behold dem her, men flytt dem under tilbakeblikk.

## Tilstander
Ingen punkt valgt, laster, `404` (vann), feil med «Prøv igjen», `stale`, bare prognose, bare historikk, 0 cm hele perioden.

## Tester
- Enhet: høyder og skala i `SnowBars`, manglende verdier, navn per søyle, regelen for når laget slås på.
- E2E finnes ikke for snø i dag. Foreslå `e2e/tests/snow.spec.ts` for brukeren (beskyttet mappe).

## Acceptance Criteria
- [ ] Snødybde for valgt sted og dag er synlig uten rulling på 390 × 844 i halv høyde
- [ ] Historikk og prognose kan skilles uten farge
- [ ] Alle dagens valg finnes fortsatt: tema, periode, egne datoer, avspilling, styrke, tabell og summer
- [ ] Diagrammet kan brukes med tastatur og skjermleser
- [ ] Ingen snøkall før temaet eller laget er åpnet
- [ ] Teksten sier «beregnet», aldri «målt»
- [ ] `lint`, `typecheck`, `test`, `build` og `test:e2e` er grønne
