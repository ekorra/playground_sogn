---
id: task-043
title: Smart lokal lagring (localStorage) av Varsom-skredvarsel
status: To Do
priority: high
labels:
  - ux
  - avalanche
  - localstorage
  - offline
milestone: "M2: UX & lokal lagring"
dependencies:
  - task-004
  - task-015
---

## Description
Lagre Varsom-skredvarselet lokalt i `localStorage` per region (`regionId`, standard `3029` Indre Sogn) slik at varselet vises umiddelbart ved åpning (også med dårlig dekning / offline på fjellet), samtidig som klienten bruker smart oppfriskingslogikk i `Europe/Oslo`-tid basert på `nextWarningTime` fra Varsom API samt publiseringsvinduene (morgenoppdatering før kl. 10:00 og morgendagsvarsel etter kl. 16:00).

Server-side caching i Neon DB er skilt ut til egen sak: `task-044`.

Se fullstendig spesifikasjon: `docs/specs/20-varsom-lokal-cache.md`.

## Implementation Notes
- **Lagringsnøkkel:** `playground_sogn:varsom:v1:<regionId>` (f.eks. `playground_sogn:varsom:v1:3029`).
- **Eksisterende API-felt:** `AvalancheDayForecast` (`src/types/avalanche.ts`) inneholder allerede `validFrom`, `validTo`, `publishTime`, `nextWarningTime` og `isTendency` (alle i `Europe/Oslo`).
- **Ren, testbar avgjørelsesmodul:** `src/lib/avalanche/varsom-local-cache.ts` med:
  - `loadVarsomCache(regionId)` og `saveVarsomCache(regionId, data, now)` (med trygg `try/catch` og streng validering av lagret JSON).
  - `shouldRefetchVarsomCache(entry, now)` som evaluerer i `Europe/Oslo`-tid:
    1. Alltid refetch hvis cache mangler, er korrupt, eller `entry.forecastDateOslo !== todayOslo`.
    2. Alltid refetch hvis dagens varsel har `nextWarningTime` og `nowOsloLocal >= nextWarningTime` samtidig som `fetchedAt` var før `nextWarningTime`.
    3. Morgenvindu (`< 10:00` Oslo): refetch hvis `now - fetchedAt >= 30 min`. Etter kl. `10:00`: refetch én gang hvis `fetchedAt` var før kl. `10:00` i dag.
    4. Ettermiddagsvindu (`>= 16:00` Oslo): refetch hvis `fetchedAt` var før kl. `16:00` i dag, eller hvis morgendagens varsel mangler / fortsatt har `isTendency === true` og `now - fetchedAt >= 15 min`.
    5. Sikkerhets-maksalder utenfor publiseringsvindu: refetch hvis `now - fetchedAt >= 3 timer` (fanger ekstraordinære oppdateringer / `emergencyWarning`).
- **Stale-while-revalidate i `src/hooks/useAvalancheForecast.ts`:**
  - Ved oppstart/regionbytte: hydrer umiddelbart fra `loadVarsomCache(regionId)` hvis tilgjengelig (ingen tom spinner).
  - Hvis `shouldRefetchVarsomCache(...)` returnerer `false`, hopp over unødvendig nettverkskall ved oppstart (men behold manuell `retry()` og `online`/midnatt-rullering).
  - Ved nettverksfeil/offline beholdes lokalt lagret varsel, og eksisterende `getForecastFreshness` markerer utløpte varsler som utdatert.
- **Beskyttet `e2e/`-mappe:** Ikke opprett eller endre filer i `e2e/` uten eksplisitt godkjenning fra brukeren.

## Acceptance Criteria
- [ ] `src/lib/avalanche/varsom-local-cache.ts` med trygg `localStorage` read/write, schema-validering og ren `shouldRefetchVarsomCache(entry, now)`-funksjon i `Europe/Oslo`-tid
- [ ] Integrert i `src/hooks/useAvalancheForecast.ts` slik at gyldig lagret varsel vises umiddelbart, unødvendige kall unngås når cache er fersk, og fornyelse trigges ved `nextWarningTime`, kl. 10-vinduet, kl. 16-vinduet, datoskifte og manuell oppdatering
- [ ] Enhetstester i `tests/unit/varsom-local-cache.test.ts` som dekker alle tidsvinduer (før kl. 10, kl. 10:05 etter tidlig henting, 10–16 stabilt, etter kl. 16 med og uten tendensvarsel, `nextWarningTime` passert, datoskifte ved midnatt Oslo, 3 t sikkerhetsgrense og korrupt JSON)
- [ ] Grønn `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og eksisterende `npm run test:e2e` (uten endringer i `e2e/`)
