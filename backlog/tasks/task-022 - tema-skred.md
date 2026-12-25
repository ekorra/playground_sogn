---
id: task-022
title: Tema Skred – varsel, skredproblemer, kartlag og Regobs
status: To Do
priority: high
labels:
  - avalanche
  - ux
milestone: "M6: Redesign web & mobil"
dependencies:
  - task-015
  - task-020
---

## Description
Bygg om innholdet i Skred slik at det viktigste kommer først og ikke må foldes ut: faregrad, hele hovedteksten, skredproblemer og råd. Samle bratthet, utløpssoner og Regobs på samme sted.

Se spesifikasjon: `docs/specs/12-redesign-web-og-mobil.md`, «Temaene → Skred», og bildene `web-skred.jpg` og `mobil-skred.jpg`.

## Implementation Notes
1. **`src/components/themes/AvalancheTheme.tsx`** erstatter `AvalancheForecastCard` og `RegobsLayerControls`. Flytt datahentingen til `src/hooks/useAvalancheForecast.ts`, siden dagstripen og punktkortet trenger samme data (`task-028`, `task-029`).
2. **Rekkefølge:** nødvarsel → faregrad → `mainText` uten avkorting → skredproblemer → ferdselsråd → svake lag og snødekke (foldet) → lenke til varsom.no → «Vis i kartet» → Regobs → sikkerhetstekst.
3. **Skredproblem:** himmelretninger skrives i ord: sammenhengende sektor «fra nord til øst», alle åtte «alle himmelretninger», ellers liste. Lag en ren funksjon `describeExpositions` som takler sektorer over nord (NV, N, NØ).
4. **`AspectCompass`** får `ink` på utsatte sektorer og bokstavene N, Ø, S, V. `aria-label` har samme tekst som den synlige.
5. **Bratthet og utløp:** `LayerSwitch` med styrke (skyvekontroll) når laget er på. Behold navnene `Bratthetskart`, `Utløpssoner (KAST)` og `Opasitet for …`.
6. **Regobs:** tidsrom og type som i dag. Listen vises direkte under filtrene. Behold tellingen «1/2» når filter er aktivt, og `aria-label` på listen. Valg åpner `RegobsDetailPanel` med «Tilbake».
7. **Dagfaner beholdes til `task-028`.** Bruk `SegmentedControl`-utseende, men behold `role="tab"`.

## Tilstander

| Tilstand | Visning |
| :--- | :--- |
| Laster | Plassholder i samme høyde som ferdig innhold |
| Feil | «Kunne ikke hente skredvarsel fra Varsom akkurat nå.» med «Prøv igjen» og lenke |
| `stale` | «Varselet kan være utdatert. Hentet kl. 08:34.» |
| Utløpt | «Utløpt» ved faregraden, se `task-015` |
| Tendens | «Tendens. Varsom gir ikke skredproblemer for denne dagen ennå.» |
| Faregrad 0 | «?» og «Ikke vurdert» |
| Ingen Regobs-treff | «Ingen observasjoner siste 3 dager. Prøv 7 dager.» med knapp |

## E2E (beskyttet, krever godkjenning først)
`avalanche.spec.ts`: fjern stegene «Vis skredproblemer & råd» / «Skjul detaljer», og eventuelt `Vis liste (N)`. Alt annet i testen skal fortsatt passere.

## Tester
- Enhet: `describeExpositions` (alle, ingen, sektor over nord, usammenhengende).

## Acceptance Criteria
- [ ] Faregrad, hovedtekst og skredproblemer er synlige uten klikk
- [ ] Nødvarsel vises øverst når det finnes
- [ ] Alle tilstander i tabellen er kontrollert med mockede svar
- [ ] Bratthet, utløp og Regobs virker som før, med styrke og tegnforklaring
- [ ] Regobs-detaljer med bilder, fotograf, observatør og lenke er bevart
- [ ] Sikkerhetsteksten er synlig i temaet
- [ ] E2E er endret bare etter godkjenning, og alle sjekker er grønne
