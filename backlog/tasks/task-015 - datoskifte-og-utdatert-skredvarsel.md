---
id: task-015
title: Datoskifte – oppdater «i dag» og skredvarsel i fane som står åpen
status: To Do
priority: high
labels:
  - avalanche
  - snow
milestone: "M2: MVP Sogndal Ski Web App"
dependencies:
  - task-004
  - task-012
---

## Description
Dagens dato og skredvarselet hentes bare når siden lastes. En fane som står åpen over natten, viser gårsdagens varsel uten å si fra. Dette er observert: 25.12.2026 kl. 08:34 viste appen vær for 25.12 sammen med skredvarsel datert 24.12.2026.

Se spesifikasjon: `docs/specs/11-datakvalitet-posisjon-dato-og-vindkast.md`, del 2.

## Årsak i koden
- `SogndalMap.tsx`: `const [todayOslo] = useState(() => getTodayEuropeOslo())` har ingen setter. `snowSelectedDate`, `snowTileDate`, `snowPeriodFrom` og `snowPeriodTo` settes på samme måte.
- `AvalancheForecastCard.tsx`: `useEffect` avhenger bare av `regionId`.
- `formatDayLabel(validFrom, index)` setter «I dag» og «I morgen» ut fra indeks.
- `isExpired` og `current` beregnes på serveren og blir stående i klienten.
- `/api/avalanche/forecast` har `s-maxage=1200, stale-while-revalidate=3600`, så gårsdagens svar kan leveres etter midnatt.

## Implementation Notes
1. **`src/lib/snow/dates.ts`:** legg til `msUntilNextOsloMidnight(now)`. Bruk `Intl` med `Europe/Oslo`, ikke fast 24 timer.
2. **`src/hooks/useTodayOslo.ts`:** timer til neste midnatt + 5 s, planlagt på nytt etter hvert skifte. Kontroller også ved `visibilitychange` og `focus`. Ingen ny render når datoen er lik.
3. **`src/lib/avalanche/validity.ts`:** flytt den rene datologikken fra `varsom.ts` hit (`isWarningExpired`, `formatOsloDateTimeLocal`), slik at klienten kan bruke den uten å dra inn serverkode. Legg til `getForecastFreshness(day, now)`. Behold eksport fra `varsom.ts`, slik at eksisterende tester og ruter virker.
4. **`AvalancheForecastCard`:** hent på nytt ved ny dato, ved synlig fane når siste henting er eldre enn 30 min, og ved `online`. Behold forrige varsel mens nytt hentes. Første henting etter datoskifte bruker `cache: "no-store"`.
5. **Dagsetiketter:** sammenlign `validFrom.slice(0, 10)` med dagens dato.
6. **Mangler dagens varsel:** vis «Varselet for i dag er ikke hentet ennå. Sjekk varsom.no.» Siste varsel kan stå under med dato og «Utløpt».
7. **Snø:** sto brukeren på i dag, følger valgt dato og periode med. Ellers beholdes valget, klampet til gyldig område.
8. **API-ruten:** kort ned cache-tidene nær midnatt med en ren, testet funksjon.
9. **Værpanelet:** hent på nytt når fanen blir synlig og `fetchedAt` er eldre enn 60 min.

## Fallgruver
- `setTimeout` stopper når maskinen sover, så `visibilitychange` er nødvendig, ikke bare et tillegg.
- Første render på server og klient kan ha ulik dato rundt midnatt. Unngå hydreringsfeil.
- `validFrom`/`validTo` fra Varsom mangler tidssone og skal tolkes som norsk tid.
- React StrictMode monterer to ganger i utvikling. Timere må ryddes.

## Tester
- Enhet: `msUntilNextOsloMidnight` (vanlig døgn, 23 t, 25 t), `getForecastFreshness`, etiketter for liste som starter i går, i dag og i morgen, og snødato ved skifte.
- Integrasjon: `Cache-Control` før og etter midnatt med `vi.setSystemTime`.

## Acceptance Criteria
- [ ] Åpen fane viser nytt varsel innen ett minutt etter midnatt, eller straks den blir synlig igjen
- [ ] «I dag» og «I morgen» stemmer med kalenderen uansett hvilken dag svaret starter på
- [ ] Et utløpt varsel vises aldri uten merket «Utløpt»
- [ ] Mangler dagens varsel, sier appen det og lenker til varsom.no
- [ ] Snøkartets «I dag» følger datoen, og egne datovalg beholdes
- [ ] Svar laget før midnatt kan ikke leveres fra cache etter midnatt
- [ ] Nye enhets- og integrasjonstester, og `lint`, `typecheck`, `test`, `build` og `test:e2e` er grønne uten endringer i `e2e/`
