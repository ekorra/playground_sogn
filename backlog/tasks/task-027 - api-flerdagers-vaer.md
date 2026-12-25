---
id: task-027
title: API – flerdagers værvarsel og samlet vær for alle steder
status: To Do
priority: medium
labels:
  - weather
milestone: "M6: Redesign web & mobil"
dependencies:
  - task-014
  - task-016
---

## Description
`/api/weather` kutter MET-varselet etter 24 steg (`MAX_HOURLY_ENTRIES`), selv om MET leverer rundt ti dager. Dagvelgeren og listen i Vær trenger flere dager. Utvid svaret med `days`, og lag `/api/weather/spots` som gir været for alle sju steder i ett kall. **Bare API, ingen UI-endring.**

Se spesifikasjon: `docs/specs/13-dagvelger-og-flerdagersvarsel.md`, del A (typer, regler og cache).

## Implementation Notes
1. **`src/types/weather.ts`:** `WeatherDaySummary`, `WeatherDay`, `SpotWeather`, `SpotWeatherResponse`, og `days` på `PointWeatherForecast`.
2. **`src/lib/weather/daily.ts`:** rene funksjoner `groupByOsloDate`, `inferStepHours`, `summarizeDay`, `buildWeatherDays`.
3. **`src/lib/weather/met.ts`:** parse hele serien, bygg `days`, og behold `hourly` som de første 24. `current` er uendret.
4. **`src/app/api/weather/spots/route.ts`:** `Promise.allSettled` over `SOGNDAL_SKI_SPOTS` med `fetchPointWeatherForecast`.
5. Oppdater mocker som bygger `PointWeatherForecast` i `tests/`. E2E-fixturene mangler `days`, så klienten må tåle at feltet ikke finnes.

## Nedbør: slik unngås dobbelttelling
MET gir både `next_1_hours` og `next_6_hours` på de samme stegene i korttidsvarselet.

| Avstand til neste steg | Bruk |
| :--- | :--- |
| 1 time | `precipitation1hMm` |
| 6 timer | `precipitation6hMm` |
| Siste steg i serien | Samme oppløsning som forrige steg, hvis feltet finnes. Ellers utelates det |
| Annet (hull i serien) | Bruk feltet som passer, og reduser `coverageHours` |

Fixture for testen: 3 timesteg med 0,5 mm hver, fulgt av to 6-timerssteg med 4 mm hver, innenfor samme døgn = **9,5 mm**. Legg inn villedende `next_6_hours` på timestegene.

## Tester
- `tests/unit/weather-daily.test.ts`: fixture over, dager rundt midnatt i Oslo sett fra UTC, 23- og 25-timers døgn, symbol nærmest kl. 12, alle verdier `null`, delvis siste dag.
- `tests/integration/weather-spots.test.ts`: alle ok, én feiler, alle feiler (`502`), andre kall gir `HIT` uten nye MET-kall.
- `tests/integration/weather-api.test.ts`: eksisterende forventninger er uendret.

## Acceptance Criteria
- [ ] `hourly`, `current` og feilsvar er uendret
- [ ] `days` starter med i dag i norsk tid og har høyst 10 dager
- [ ] Nedbør stemmer med fasit i overgangen fra time- til 6-timerssteg
- [ ] Manglende verdier er `null`, aldri `0`
- [ ] `/api/weather/spots` tåler at enkeltsteder feiler
- [ ] Høyst sju kall til MET per 30 minutter fra listen
- [ ] Svaret fra `/api/weather` er under 60 kB før komprimering
- [ ] Spec 02 viser til Spec 13 for de nye feltene
- [ ] `lint`, `typecheck`, `test`, `build` og `test:e2e` er grønne uten endringer i `e2e/`
