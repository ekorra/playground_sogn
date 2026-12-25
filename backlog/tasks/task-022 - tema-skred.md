---
id: task-022
title: Tema Skred – varsel, skredproblemer, kartlag og Regobs
status: Done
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
1. **`src/components/themes/AvalancheTheme.tsx`** erstatter `AvalancheForecastCard` og `RegobsLayerControls` (tidligere komponenter beholdes til opprydding i `task-032` fordi `tests/unit/themes.test.ts` og `PanelGroups`-typer refererer dem). Datahentingen er flyttet til **`src/hooks/useAvalancheForecast.ts`**, siden dagstripen og punktkortet trenger samme data (`task-028`, `task-029`).
2. **Rekkefølge:** nødvarsel → faregrad → `mainText` uten avkorting → skredproblemer → ferdselsråd → svake lag og snødekke (foldet) → lenke til varsom.no → «Vis i kartet» → Regobs → sikkerhetstekst.
3. **Skredproblem:** himmelretninger skrives i ord via **`describeExpositions`** i `src/lib/avalanche/expositions.ts`: sammenhengende sektor «fra nord til øst», alle åtte «alle himmelretninger», ellers liste. Håndterer sektorer over nord (NV, N, NØ). `causeName` og `summaryText` ligger bak «Mer om problemet».
4. **`AspectCompass`** bruker design-tokens (`COLOR_TOKENS.ink`, `fillStrong`, `surface`, `muted`) og bokstavene N, Ø, S, V. `aria-label` bruker `describeExpositions(exposed)` slik at teksten matcher den synlige.
5. **Bratthet og utløp:** `LayerSwitch` med styrke (skyvekontroll) når laget er på. Beholdte navn `Bratthetskart`, `Utløpssoner (KAST)` og `Opasitet for …`.
6. **Regobs:** tidsrom og type som i dag (`SegmentedControl` + kategoriknapper). Listen vises direkte under filtrene med telling «1/2» og `aria-label`. Valg åpner `RegobsDetailPanel` med «Tilbake» (ingen duplikat på desktop i Skred-temaet).
7. **Dagfaner beholdes til `task-028`.** `SegmentedControl`-utseende med `role="tab"`.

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

## E2E (godkjent av bruker)
`avalanche.spec.ts`: fjernet stegene «Vis skredproblemer & råd» / «Skjul detaljer» og `Vis liste (N)`, oppdaterte til «Tilbake», og la til test som dekker hele tilstandstabellen.

## Tester
- Enhet: `describeExpositions` (alle, ingen, sektor over nord, usammenhengende), `formatOsloClockTime`, `formatForecastDate` (`tests/unit/avalanche-expositions.test.ts`).
- Kontrakt: `tests/unit/avalanche-theme.test.ts` (tokens, min-h-11, `text-base`, `role="tab"`, `LayerSwitch`, `AVALANCHE_DISCLAIMER`, `task-015`-bevart hook-logikk).

## Acceptance Criteria
- [x] Faregrad, hovedtekst og skredproblemer er synlige uten klikk
- [x] Nødvarsel vises øverst når det finnes
- [x] Alle tilstander i tabellen er kontrollert med mockede svar
- [x] Bratthet, utløp og Regobs virker som før, med styrke og tegnforklaring
- [x] Regobs-detaljer med bilder, fotograf, observatør og lenke er bevart
- [x] Sikkerhetsteksten er synlig i temaet
- [x] E2E er endret bare etter godkjenning, og alle sjekker er grønne
