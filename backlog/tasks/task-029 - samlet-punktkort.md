---
id: task-029
title: Punktkort – vær, snø og skredvarsel ved ett trykk i kartet
status: Done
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
1. **`src/lib/avalanche/elevation-match.ts`** først, med tester (`tests/unit/elevation-match.test.ts`). Tabellen for `fill` (0–4), byttede grenser, `null`, `met-model` 100 m usikkerhetsmargin → `unknown` og ordrette trygge norske tekster følger specen og `formatExposedHeight` i `varsom.ts`.
2. **`src/lib/point-card.ts`:** periodeberegning (`selectedDay - 9` til `today + 9`, maks 366 dager), `°Ø`-koordinat-/høydeformatering, modellhøydeavvik (`> 150 m`), 6-timers periodeetiketter (`06–12`), skjuling av `0` mm nedbør, `TOUCH_HITBOX_PX = 16` og `computeRevealPanDeltaY` (`tests/unit/point-card.test.ts`).
3. **`src/hooks/usePointDetails.ts`:** henter `/api/weather` og `/api/snow/point` parallelt med egne `AbortController`-e og uavhengig lasting/feil/«Prøv igjen». Eier felles 26 px `ink`-markør (`data-testid="selected-weather-point"` i ren `<div>`-wrapper), auto-reveal `easeTo` bare hvis punktet ellers ville ligge under kortet/arket, og eksponerer `selectPoint` for Vær-listen, Frost-stasjon, fremtidig søk (`task-030`) og posisjon (`task-031`).
4. **`src/components/point/{PointCard,PointWeather,PointSnow,PointAvalanche}.tsx`:** web og mobil deler innhold, bare rammen og rekkefølgen varierer (web: 3 : 2 : 2 vær/snø/skred; mobil: vær/skred/snø i bunnark). Gjenbruker allerede hentet `useAvalancheForecast(selectedDay)` uten nytt Varsom-kall.
5. **`handleMapClick` (`MapCanvas.tsx`):** fjernet forgreningen på `snowEnabledRef`. Beholdt reglene for `suppressNextMapClickRef`, DOM-markører og `INTERACTIVE_MARKER_LAYER_IDS`, med søkeboks ± 16 px når `(pointer: coarse)` gjelder.
6. **Stasjoner:** skilte ut `src/components/weather/StationDetail.tsx` fra `WeatherDetailPanel.tsx`. «Vis Yr-varsel her» åpner punktkortet.
7. **Ryddet opp:** fjernet `SnowPointDetailPanel.tsx`, `WeatherDetailPanel.tsx`, `usePointForecast.ts`, `syncSnowPointMarker` og `SNOW_POINT_*`-lagene. `useSnowLayer` styrer nå kun rasterlag, periode og avspilling; `useDayStripSnow` gjenbruker `usePointDetails` uten doble kall.
8. **Mobil:** `useMobileShellState` beholder nå `selection.kind === "point"` ved temabytte slik at punktkortet blir stående (Spec 14).

## Sikkerhetskrav til tekst
Teksten gjengir varselet og vurderer aldri stedet. Alle tekster i `src/lib/avalanche/elevation-match.ts` følger tabellen i Spec 14 ordrett, inkludert «Skred kan likevel løsne ovenfor deg» når punktet ligger utenfor høydene i varselet. `tests/unit/elevation-match.test.ts` feiler hvis forbudte beroligende ord («trygt», «lav risiko», «greit») forekommer i konstanter, utdata eller kildefiler i `src/components/point/` og `src/lib/avalanche/elevation-match.ts`.

## E2E (godkjent av bruker)
- `e2e/tests/weather.spec.ts`: oppdatert for `Valgt punkt`, `842 moh.`, `°Ø`, `Lukk valgt punkt` og `StationDetail`; la til test for snølag på/av-paritet, snø-500-feil (vær + skred står igjen med «Prøv igjen»), snø-404-melding uten retry, forbudte ord, markørsynlighet på `1280 × 720`, `Escape`-lukking, > 150 m modellhøyde og null ekstra snøkall ved dagbytte innen hentet periode.
- `e2e/tests/snow.spec.ts`: oppdatert til `-9..+9` samlet snøperiode, mocket `/api/weather`, og oppdaterte mobiltesten til `Valgt punkt`, `0 cm`, rekkefølgen vær → skred → snø og markørsynlighet på `390 × 844`.

## Tester
- Enhet: `tests/unit/elevation-match.test.ts`, `tests/unit/point-card.test.ts`, oppdaterte `tests/unit/{layer-order,snow-ui,themes}.test.ts`.
- E2E: `e2e/tests/weather.spec.ts` og `e2e/tests/snow.spec.ts` (kjøres i GitHub Actions CI).

## Acceptance Criteria
- [x] Samme kort uansett tema og lag
- [x] Kortet vises straks, og innholdet fylles uten at oppsettet hopper
- [x] Vær og snø feiler hver for seg med «Prøv igjen»
- [x] Høydevurderingen er riktig for alle `fill`-verdier
- [x] Ingen tekst antyder at et sted er trygt
- [x] Valgt punkt er synlig etter åpning på 390 × 844, 1280 × 720 og 1440 × 900
- [x] Dagbytte oppdaterer kortet uten nytt kall når dagen er hentet
- [x] Regobs, kamera, stasjoner og vegvær åpner fortsatt sine egne detaljer
- [x] E2E er endret bare etter godkjenning, og alle sjekker er grønne
