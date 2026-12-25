---
id: task-029
title: Punktkort – vær, snø og skredvarsel ved ett trykk i kartet
status: To Do
priority: high
labels:
  - ux
  - map
  - weather
  - snow
  - avalanche
milestone: "M6: Redesign web & mobil"
dependencies:
  - task-021
  - task-022
  - task-028
---

## Description
Et trykk i kartet gir i dag vær **eller** snø, avhengig av om snølaget er på. Lag ett kort som alltid viser vær, snødybde og hvilke skredproblemer som gjelder høyden, for valgt dag.

Se spesifikasjon: `docs/specs/14-punktkort.md`, og bildene `web-skred.jpg` og `mobil-punkt.jpg`.

## Implementation Notes
1. **`src/lib/avalanche/elevation-match.ts`** først, med tester. Tabellen for `fill` står i specen og følger `formatExposedHeight` i `varsom.ts`.
2. **`src/hooks/usePointDetails.ts`:** henter `/api/weather` og `/api/snow/point` parallelt, med hver sin status. Bruker `MapSelection` av typen `point`.
3. **`src/components/point/PointCard.tsx`** med `PointWeather`, `PointSnow` og `PointAvalanche`. Web og mobil deler innhold, bare rammen er ulik.
4. **`handleMapClick`:** fjern forgreningen på `snowEnabledRef`. Behold reglene for markører og `suppressNextMapClickRef`. På berøringsskjerm brukes søkeboks på ± 16 px i `queryRenderedFeatures`.
5. **Høyde:** `/api/weather` svarer med Kartverkets terrenghøyde. Bruk den i høydevurderingen. Er kilden `met-model`, behandles høyden som omtrentlig, og er den nærmere enn 100 m fra en grense, brukes `unknown`.
6. **Snørutens høyde** (`gridAltitudeM`) vises når den avviker mer enn 150 m fra punktet.
7. **Stasjoner:** skill ut `StationDetail` fra `WeatherDetailPanel`. «Vis Yr-varsel her» åpner punktkortet.
8. **Rydd opp:** fjern `SnowPointDetailPanel`, `syncSnowPointMarker` og den gamle markøren når de ikke lenger brukes.

## Sikkerhetskrav til tekst
Teksten gjengir varselet og vurderer aldri stedet. Bruk tekstene i specen ordrett. «Skred kan likevel løsne ovenfor deg» skal alltid følge med når punktet ligger utenfor høydene i varselet. Legg inn en test som feiler hvis tekstene inneholder «trygt», «lav risiko» eller «greit».

## E2E (beskyttet, krever godkjenning først)
- `weather.spec.ts`: kortet erstatter «Værdetaljer» for punkt. `842 moh. (Kartverket)` blir `842 moh.`, og `Lukk værdetaljer` blir `Lukk valgt punkt`.
- Foreslå ny test: trykk med snølaget på og av gir samme kort, og feil i snø lar vær stå.

## Tester
- Enhet: `elevation-match` (alle `fill`, grenser, byttede grenser, `null`), tekstvalg, periode for snøkallet når valgt dag er langt tilbake.

## Acceptance Criteria
- [ ] Samme kort uansett tema og lag
- [ ] Kortet vises straks, og innholdet fylles uten at oppsettet hopper
- [ ] Vær og snø feiler hver for seg med «Prøv igjen»
- [ ] Høydevurderingen er riktig for alle `fill`-verdier
- [ ] Ingen tekst antyder at et sted er trygt
- [ ] Valgt punkt er synlig etter åpning på 390 × 844, 1280 × 720 og 1440 × 900
- [ ] Dagbytte oppdaterer kortet uten nytt kall når dagen er hentet
- [ ] Regobs, kamera, stasjoner og vegvær åpner fortsatt sine egne detaljer
- [ ] E2E er endret bare etter godkjenning, og alle sjekker er grønne
