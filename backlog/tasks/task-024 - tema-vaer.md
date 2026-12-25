---
id: task-024
title: Tema Vær – sammenlign toppene og se målestasjoner
status: To Do
priority: medium
labels:
  - weather
  - ux
milestone: "M6: Redesign web & mobil"
dependencies:
  - task-014
  - task-016
  - task-017
  - task-020
---

## Description
I dag må brukeren klikke seg gjennom sju hurtigvalg for å sammenligne været. Vis alle stedene i én liste med vær, temperatur og vind, og samle målestasjonene i samme tema.

Se spesifikasjon: `docs/specs/12-redesign-web-og-mobil.md`, «Temaene → Vær», og bildene `web-vaer.jpg` og `mobil-vaer.jpg`.

## Implementation Notes
1. **`src/components/themes/WeatherTheme.tsx`** erstatter `SkiSpotBar`. Regionen beholder navnet «Hurtigvalg for skisteder og topper».
2. **Data:** bruk `/api/weather/spots` fra `task-027` hvis den er merget. Hvis ikke, hent de sju stedene med `/api/weather` når temaet åpnes første gang, med `Promise.allSettled`. Hent ikke før temaet er åpnet.
3. **Rad:** navn og høyde, værikon, temperatur, vind med retning, og kast når det er høyt. Minst 44 px høy, hele raden er én knapp. Navn for skjermleser: «Togga, 1205 moh., tåke, minus 1 grad, vind 8 meter per sekund fra vest, kast 14».
4. **Sortering:** høyest først. Rekkefølgen er lik uansett vær.
5. **Vindkast:** vises når det er minst 3 m/s over middelvinden.
6. **Tallformat:** norsk (`−4,2 °C`, ekte minustegn). Værpanelet bruker punktum i dag, vegværpanelet komma. Samle i `src/lib/format.ts` og bruk den i begge.
7. **Målestasjoner:** `LayerSwitch` «Værstasjoner (Frost)». Når laget er på, vises stasjonene i en liste med målt temperatur, vind, snødybde og måletid. I dag kan de bare nås ved å treffe markøren i kartet.
8. **Målt og varslet må ikke forveksles.** Merk stasjoner med «Målt kl. 08:20» og varsel med «Varsel fra MET».
9. Ikke konfigurert Frost: behold dagens tekst.
10. `WeatherDetailPanel` for punkt bygges om i `task-029`.

## E2E (beskyttet, krever godkjenning først)
`weather.spec.ts` forventer `-4.2 °C`, `-2.4 °C`, knapp med navn `/Hodlekve/` og `altitude=475`. Tallformatet endrer de to første. Resten skal passere.

## Tester
- Enhet: `format.ts` (minus, komma, null-verdier, avrunding av −0,04 til 0), radnavn, terskel for kast.

## Acceptance Criteria
- [ ] Alle sju steder kan sammenlignes i én visning uten klikk
- [ ] Ett sted som feiler, viser «Ikke tilgjengelig» uten å skjule de andre
- [ ] Valg flyr kartet til riktig topp og åpner detaljene
- [ ] Målestasjoner kan nås fra liste, ikke bare fra kartet
- [ ] Målte og varslede verdier er tydelig merket
- [ ] Tallformat er likt i hele appen
- [ ] Ingen værkall før temaet er åpnet
- [ ] E2E er endret bare etter godkjenning, og alle sjekker er grønne
