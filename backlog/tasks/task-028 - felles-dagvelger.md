---
id: task-028
title: Felles dagvelger for skred, snø og vær
status: To Do
priority: high
labels:
  - ux
  - avalanche
  - snow
  - weather
milestone: "M6: Redesign web & mobil"
dependencies:
  - task-015
  - task-022
  - task-023
  - task-024
  - task-027
---

## Description
Den viktigste forbedringen for planlegging: én stripe med dager som viser faregrad og ventet nysnø, og som styrer skredvarsel, snøkart, snødybde og vær samtidig. Erstatter dagfanene i skredvarselet, modusene i snøkartet og den egne tidslinjen.

Se spesifikasjon: `docs/specs/13-dagvelger-og-flerdagersvarsel.md`, del B. Stripen er synlig øverst i alle skissene.

## Implementation Notes
1. **`src/hooks/useSelectedDay.ts`:** `selectedDay`, `setSelectedDay`, `isToday`, `isHistoric`. Starter fra `dag` i URL eller `useTodayOslo`.
2. **`src/lib/day-strip.ts`:** ren funksjon `buildDayStrip({ today, forecast, snowDaily })` → én post per dag med tilstand for faregrad (`forecast | tendency | not-assessed | none | loading | error`) og `freshSnowCm: number | null`.
3. **`src/components/shell/DayStrip.tsx`** brukes i begge skall: i panelhodet på web, øverst i arket på mobil.
4. **Snø:** erstatt `snowSelectedDate` med `selectedDay`. Fjern modusknappene og `+10 d`. Behold forsinkelsen på 150 ms for fliser.
5. **Skred:** fjern `role="tab"`-fanene. Valgt varsel slås opp på dato.
6. **Vær:** liste og punkt bruker `days[]`. Mangler `days` i svaret, vises bare i dag.
7. **Nysnø i stripen** hentes fra `/api/snow/point` for valgt punkt eller referansestedet. **Stedsnavnet må stå under stripen.** Dette bryter ikke kravet om lazy loading av kartlag, men er ett nytt kall ved oppstart. Hent det etter at kartet er lastet.
8. **Avspilling** oppdaterer `selectedDay` uten å skrive URL for hvert steg. Skriv når den stopper.

## Spørsmål til brukeren før start
- Hvilket sted skal gi nysnø i stripen når ingen punkt er valgt? Forslag: Rindabotn.

## Avklar før koding
- Gjelder `sdfsw` for en dato snøen frem til kl. 07 den dagen? Kontroller i dokumentasjonen for NVE GTS. Svaret avgjør hjelpeteksten, og om «22 cm søndag» betyr snø å gå i på søndag. Noter kilden i Spec 13.

## Tilstander

| Situasjon | Resultat |
| :--- | :--- |
| Varsom er nede | Stripen viser snø. «!» for faregrad de tre første dagene |
| seNorge er nede | Stripen viser faregrad. «–» for snø |
| Dag 4–10 valgt i Skred | «Ikke varslet ennå» |
| Historisk dag valgt | «Viser 18. desember» og «Gå til i dag» |
| Midnatt passerer | Stripen flytter seg. Følger brukeren i dag, følger valget med |

## E2E (beskyttet, krever godkjenning først)
- `avalanche.spec.ts`: `getByRole("tab")` finnes ikke lenger.
- Foreslå `e2e/tests/day-strip.spec.ts`: bytt dag, kontroller faregrad, snøflisens dato i URL-en til flisen, vær og `dag` i adressen.

## Tester
- Enhet: `buildDayStrip` for alle rader over, URL for `dag` (i dag, frem, tilbake, ugyldig, utenfor område), navn for skjermleser.

## Acceptance Criteria
- [ ] Ett dagvalg endrer skred, snøkart, snø i punkt og vær
- [ ] Ingen andre dag- eller modusvelgere finnes i UI-et
- [ ] Stedet nysnøen gjelder, står alltid ved stripen
- [ ] Alle situasjoner i tabellen er kontrollert
- [ ] Stripen kan brukes med tastatur, og valgt dag er alltid synlig
- [ ] På 360 px bredde er alle sju dager synlige med trykkflate på minst 44 px i høyden
- [ ] Delt lenke med `dag` virker dagen etter
- [ ] E2E er endret bare etter godkjenning, og alle sjekker er grønne
