---
id: task-014
title: Rett koordinater og høyder for hurtigvalg (skisteder og topper)
status: Done
priority: high
labels:
  - weather
  - map
milestone: "M2: MVP Sogndal Ski Web App"
dependencies:
  - task-003
---

## Description
Fem av de sju hurtigvalgene i `src/config/ski-spots.ts` har koordinater som ligger 7–20 km fra stedet de navngir. Værvarselet hentes derfor for feil sted, men vises med toppens navn. Rett posisjonene, sørg for at høyden hører til punktet, og legg inn en test som hindrer at feilen kommer tilbake.

Se spesifikasjon: `docs/specs/11-datakvalitet-posisjon-dato-og-vindkast.md`, del 1.

## Kontrollerte verdier (Kartverket, 2026-12-25)

| `id` | Ny `lat` | Ny `lon` | Terrenghøyde i punktet | Avvik i dag |
| :--- | ---: | ---: | ---: | ---: |
| `frudalshesten` | 61.35819 | 6.82303 | 1550 m | 19,5 km |
| `storehaugfjellet` | 61.17275 | 7.12073 | 1146 m | 14,8 km |
| `togga` | 61.33508 | 6.89296 | 1203 m | 11,3 km |
| `anestolen` | 61.36539 | 6.90802 | 444 m | 7,7 km |
| `gunvordalsbreen` | 61.31104 | 6.80099 | 1548 m | 7,5 km |
| `hodlekve` | uendret | uendret | – | – |
| `rindabotn` | 61.29176 | 6.9646 | 644 m | 1,4 km |

## Avklaring (Binding Decision #1)
- **Rindabotn:** Brukeren avgjorde at `rindabotn` i `src/config/ski-spots.ts` skal flyttes til Kartverkets navnepunkt **Rindabotnen** (`lat: 61.29176`, `lon: 6.9646`, `elevationM: 644`), med `id: "rindabotn"`, `name: "Rindabotn"` og kildehenvisning i `sourceNote` (2026-12-25). Kameraet `rindabotn-skisenter` i `src/config/local-cameras.ts` beholdes uendret på toppen av heisen (`61.3045, 6.9685, 980 m`).

## Implementation Notes
1. Oppdater `lat`, `lon`, `elevationM` og `area` i `src/config/ski-spots.ts`. Legg `sourceNote` på `SkiSpot` med kilde og dato.
2. Er det et kartfestet toppunkt innenfor 300 m av Kartverkets navnepunkt, kan toppunktet brukes i stedet. `elevationM` må da følge toppunktet. Togga er merket `1205` i topokartet.
3. Opprett `tests/unit/ski-spots.test.ts` med fasit fra tabellen. Krav: under 1 km fra fasit (haversine) og høyde innenfor ±40 m. Ingen nettverkskall.
4. `distanceKm` finnes i `SogndalMap.tsx`. Flytt den til `src/lib/geo.ts`, og bruk den både i kartet og i testen.
5. Oppdater stedslisten i `docs/specs/02-met-vaervarsel-og-frost.md`, som gjengir de gale koordinatene.

**Ikke endre** `hodlekve`. `e2e/tests/weather.spec.ts` venter på `altitude=475`.

## Slik kontrollerer du manuelt
Velg hvert sted i appen. Markøren skal ligge på stedsnavnet i topokartet, og høyden i værpanelet skal stemme med kotene.

## Acceptance Criteria
- [x] Togga, Frudalshesten, Storehaugfjellet, Anestølen og Gunvordalsbreen ligger under 1 km fra Kartverkets posisjon
- [x] `elevationM` er innenfor ±40 m av terrenghøyden i punktet, eller avviket er begrunnet i `sourceNote`
- [x] Rindabotn er avklart med brukeren, eller uendret og nevnt i PR-en (flyttet til Kartverket «Rindabotnen»: `61.29176, 6.9646`, `644 moh.`)
- [x] `tests/unit/ski-spots.test.ts` feiler hvis et sted flyttes mer enn 1 km
- [x] `distanceKm` ligger i `src/lib/geo.ts` og har enhetstest
- [x] Spec 02 er oppdatert
- [x] `lint`, `typecheck`, `test`, `build` og `test:e2e` er grønne uten endringer i `e2e/`
