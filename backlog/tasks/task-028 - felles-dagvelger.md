---
id: task-028
title: Felles dagvelger for skred, snø og vær
status: Done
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
1. **`src/hooks/useSelectedDay.ts`:** `selectedDay`, `setSelectedDay`, `commitSelectedDayToUrl`, `goToToday`, `applyInitialDay`, `isToday`, `isHistoric`. Starter fra `dag` i URL eller `useTodayOslo`.
2. **`src/lib/day-strip.ts`:** ren funksjon `buildDayStrip({ today, forecast, forecastLoading, forecastError, snowDaily, snowLoading, snowError })` → én post per dag med tilstand for faregrad (`forecast | tendency | not-assessed | none | loading | error`) og `freshSnowCm: number | null`.
3. **`src/components/shell/DayStrip.tsx`** brukes i begge skall: i panelhodet på web, øverst i arket på mobil (med `HistoricDayBanner`).
4. **Snø:** `snowSelectedDate` erstattet med `selectedDay`. Fjernet modusknapper (`SnowMapMode`), `+10 d` (`forecast10d`) og egen tidslinje når intet punkt er valgt. Beholdt forsinkelsen på 150 ms for fliser.
5. **Skred:** `useAvalancheForecast(selectedDay)` løftet opp til `SogndalMap`; fjernet `role="tab"`-fanene. Valgt varsel slås opp strengt på dato.
6. **Vær:** `WeatherTheme` og `WeatherDetailPanel` bruker `days[]`. Mangler `days` i svaret eller valgt dato, vises bare i dag (eller ærlig mangler-melding for andre dager).
7. **Nysnø i stripen** hentes fra `/api/snow/point` for valgt punkt eller referansestedet (`DAY_STRIP_REFERENCE_SPOT_ID = "rindabotn"`). **Stedsnavnet står alltid under stripen.** Hentes etter at kartet er lastet (`onMapLoaded`).
8. **Avspilling** oppdaterer `selectedDay` med `{ syncUrl: false }` uten å skrive URL for hvert steg, og skriver én gang når den stopper.

## Avklaringer (utført 2026-12-25)
- **Referansested:** `DAY_STRIP_REFERENCE_SPOT_ID = "rindabotn"` (`lat: 61.29176, lon: 6.9646, elevationM: 644`, Kartverket «Rindabotnen»).
- **`sdfsw`-snødøgnet:** Offisiell `https://www.senorge.no/compare` (via søkesnippets) dokumenterer at `sd` gjelder **kl. 07 denne dagen**, mens `sdfsw` (nysnødybde) gjelder **denne dagen (til kl. 07 neste dag)**. `https://api.nve.no/doc/gridtimeseries-data-gts/` beskriver kun responsfeltene uten klokkeslettgrense, og direkte GTS-spørring feilet med DNS-feil i remote VM. Hjelpeteksten er oppdatert til: «Nysnø gjelder fra kl. 07 denne dagen til kl. 07 neste dag (seNorge).»

## Tilstander

| Situasjon | Resultat |
| :--- | :--- |
| Varsom er nede | Stripen viser snø. «!» for faregrad de tre første dagene |
| seNorge er nede | Stripen viser faregrad. «–» for snø |
| Dag 4–10 valgt i Skred | «Ikke varslet ennå» |
| Historisk dag valgt | «Viser 18. desember» og «Gå til i dag» |
| Midnatt passerer | Stripen flytter seg. Følger brukeren i dag, følger valget med |

## E2E (godkjent av bruker)
- `e2e/tests/avalanche.spec.ts`: `getByRole("tab")` finnes ikke lenger; bruker dynamiske Oslo-datoer og `DayStrip`.
- `e2e/tests/snow.spec.ts` og `e2e/tests/weather.spec.ts`: oppdatert for felles dagvelger og ett oppstartskall til `/api/snow/point` for Rindabotn.
- `e2e/tests/mobile-shell.spec.ts`: deterministisk `/api/snow/point`-mock.
- `e2e/tests/day-strip.spec.ts`: bytt dag, kontroller faregrad, snøflisens dato i URL-en, vær, kamerabanner, Varsom-/seNorge-feil, historisk banner, `dag=` i adressen og 360 px 7-dagers bredde/høyde.

## Tester
- Enhet: `tests/unit/day-strip.test.ts`, `tests/unit/map-url.test.ts`, `tests/unit/snow-dates.test.ts`, `tests/unit/avalanche-theme.test.ts`, `tests/unit/ski-spots.test.ts`, `tests/unit/themes.test.ts`.

## Acceptance Criteria
- [x] Ett dagvalg endrer skred, snøkart, snø i punkt og vær
- [x] Ingen andre dag- eller modusvelgere finnes i UI-et
- [x] Stedet nysnøen gjelder, står alltid ved stripen
- [x] Alle situasjoner i tabellen er kontrollert
- [x] Stripen kan brukes med tastatur, og valgt dag er alltid synlig
- [x] På 360 px bredde er alle sju dager synlige med trykkflate på minst 44 px i høyden
- [x] Delt lenke med `dag` virker dagen etter
- [x] E2E er endret bare etter godkjenning, og alle sjekker er grønne
