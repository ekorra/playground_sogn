# Spec 25: Skredvarsel og Regobs direkte fra kilden når serveren ikke får svar

**Status:** Implementert
**Backlog:** `task-057` (skredvarsel), `task-058` (Regobs)
**Bygger på:** Spec 03 (Varsom), Spec 20 (lokal cache)
**Relatert:** `task-044` (felles cache i database)

## Problem
Skredvarselet manglet av og til ved lasting. Målt mot produksjon 2026-12-28:

| Kall | Resultat |
| --- | --- |
| `/api/avalanche/forecast` (11 forsøk, seks regioner) | `502` etter ca. 10,1 s hver gang (tidsgrensen mot Varsom) |
| `/api/avalanche/observations`, `/api/snow/point`, `/api/tiles/nve-runout` | `502` etter ca. 10 s |
| `/api/weather` (MET), `/api/places` (Kartverket) | `200` på under 1 s |
| Varsom direkte fra en nettleser på appens adresse | `200` på 0,2 s, CORS tillatt |

NVEs tjenester svarte altså ikke Cloud Run, men svarte vanlige nettlesere. Hvorfor er ikke avklart. Serverens `MemoryCache` hjelper ikke etter kaldstart, fordi den bare ligger i minnet til én instans.

## Løsning
`loadWithDirectFallback` (`src/lib/direct-fallback.ts`) er felles for `loadAvalancheForecast` (brukes av `useAvalancheForecast`) og `loadRegobsObservations` (brukes av `useRegobs`). For skredvarselet:

1. Spør `/api/avalanche/forecast` først.
2. Spør Varsom direkte når serveren feiler, svarer med `stale: true`, eller ikke har svart innen 2,5 s.
3. Første ferske svar vinner, og det andre kallet avbrytes.
4. Feiler Varsom også direkte, brukes et eventuelt utdatert serversvar med `stale: true`. Ellers vises dagens feilmelding med «Prøv igjen» og lenke til varsom.no.

Regobs følger de samme stegene: `/api/avalanche/observations` først, deretter `POST https://api.regobs.no/v5/Search` med samme søk og normalisering som serveren.

## Sikkerhet
- Direkte svar normaliseres med samme kode som på serveren (`normalizeVarsomForecastList`), med samme kreditering, ansvarsfraskrivelse og utløpssjekk.
- Et direkte svar uten varsel for dagens dato (`Europe/Oslo`) regnes som feil og erstatter aldri noe annet.
- Et utdatert varsel beholder alltid merkingen «Varselet kan være utdatert».

## Avgrensning
Punkt-snødybde og utløpssoner har samme serverfeil, men er ikke med her. seNorge GTS tillater ikke kall fra nettleseren. En felles cache hører til `task-044`.

## Testkrav
- `tests/unit/forecast-client.test.ts`: server alene, serverfeil, treg server, utdatert serversvar, manglende dagsvarsel, begge kilder feiler, tidsgrense og avbrudd.
- `tests/unit/observations-client.test.ts`: server alene, serverfeil, utdatert serversvar og feil fra begge kilder.
- E2E-testene må sperre `api01.nve.no`, ellers henter de ekte varsler når `/api/avalanche/forecast` mockes med `502`.
