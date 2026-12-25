---
id: task-024
title: Tema Vær – sammenlign toppene og se målestasjoner
status: Done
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
2. **Data:** bruker `/api/weather/spots` fra `task-027` med lazy henting når Vær-temaet åpnes.
3. **Rad:** navn og høyde, værikon (`WeatherIcon`), temperatur, vind med retning, og kast når det er minst 3 m/s over middelvinden. Minst 48 px høy (`min-h-12`), hele raden er én knapp. Navn for skjermleser via `formatSpotRowAriaLabel`: «Togga, 1205 moh., tåke, minus 1 grad, vind 8 meter per sekund fra vest, kast 14».
4. **Sortering:** høyest først. Rekkefølgen er lik uansett vær.
5. **Vindkast:** vises når det er minst 3 m/s over middelvinden (`shouldShowWindGust` i `src/lib/format.ts`, med flytetallstoleranse for f.eks. `8.1 - 5.1`).
6. **Tallformat:** norsk (`−4,2 °C`, ekte minustegn `U+2212`, tankestrek `–` ved manglende verdier, `-0.04` rundes til `0`). Samlet i `src/lib/format.ts` og brukt i `WeatherTheme.tsx`, `WeatherDetailPanel.tsx`, `VegvesenWeatherDetailPanel.tsx` og Frost-markørene i `useStations.ts`.
7. **Målestasjoner:** `LayerSwitch` «Værstasjoner (Frost)» + «Vegvær» under «Vis i kartet». Når Frost-laget er på, vises stasjonene i en inline liste (`Liste over Frost-målestasjoner`) med målt temperatur, vind, snødybde og måletid. Valg velger stasjonen og panorerer kartet dit (`handleSelectStationFromList`).
8. **Målt og varslet må ikke forveksles.** Stasjoner merkes med «Målt kl. HH:mm» (og «Målte data (Frost)») og varsel med «Varsel fra MET».
9. Ikke konfigurert Frost: beholder dagens tekst.
10. `WeatherDetailPanel` beholder `embedded?: boolean` og tåler eldre E2E-fixtures uten `days[]`. Ombygging av punktkort gjøres i `task-029`.

## E2E (godkjent av bruker)
- `e2e/tests/weather.spec.ts` oppdatert med deterministisk mock for `/api/weather/spots`, lazy-load-sjekk, sortering høyest først, partiell stedsfeil, norsk tallformat (`−4,2 °C`, `−2,4 °C`, `0°`), vindkastterskel, inline Frost-liste og `Varsel fra MET`.
- `e2e/tests/vegvesen.spec.ts` linje 478–479 oppdatert til `/[−-]4,2 °C/` og `/[−-]0,5 °C/` for å matche `U+2212` på tvers av parallelle Wave 5-PR-er.

## Tester
- Enhet: `tests/unit/format.test.ts` (minus, komma, null-verdier, avrunding av −0,04 til 0, radnavn, terskel for kast, Oslo-tider og designtoken-invarianter for `WeatherTheme.tsx`).
- E2E: `e2e/tests/weather.spec.ts` + `e2e/tests/vegvesen.spec.ts`.

## Acceptance Criteria
- [x] Alle sju steder kan sammenlignes i én visning uten klikk
- [x] Ett sted som feiler, viser «Ikke tilgjengelig» uten å skjule de andre
- [x] Valg flyr kartet til riktig topp og åpner detaljene
- [x] Målestasjoner kan nås fra liste, ikke bare fra kartet
- [x] Målte og varslede verdier er tydelig merket
- [x] Tallformat er likt i hele appen
- [x] Ingen værkall før temaet er åpnet
- [x] E2E er endret bare etter godkjenning, og alle sjekker er grønne
