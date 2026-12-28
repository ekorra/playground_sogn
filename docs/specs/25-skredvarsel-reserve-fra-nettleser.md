# Spec 25: Skredvarsel direkte fra Varsom når serveren ikke får svar

**Status:** Implementert
**Backlog:** `task-057`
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
`loadAvalancheForecast` (`src/lib/avalanche/forecast-client.ts`) brukes av `useAvalancheForecast`:

1. Spør `/api/avalanche/forecast` først.
2. Spør Varsom direkte når serveren feiler, svarer med `stale: true`, eller ikke har svart innen 2,5 s.
3. Første ferske svar vinner, og det andre kallet avbrytes.
4. Feiler Varsom også direkte, brukes et eventuelt utdatert serversvar med `stale: true`. Ellers vises dagens feilmelding med «Prøv igjen» og lenke til varsom.no.

## Sikkerhet
- Direkte svar normaliseres med samme kode som på serveren (`normalizeVarsomForecastList`), med samme kreditering, ansvarsfraskrivelse og utløpssjekk.
- Et direkte svar uten varsel for dagens dato (`Europe/Oslo`) regnes som feil og erstatter aldri noe annet.
- Et utdatert varsel beholder alltid merkingen «Varselet kan være utdatert».

## Avgrensning
Regobs, punkt-snødybde og utløpssoner har samme serverfeil, men er ikke med her. Regobs tillater kall fra nettleseren; seNorge GTS gjør det ikke. En felles cache hører til `task-044`.

## Testkrav
- `tests/unit/forecast-client.test.ts`: server alene, serverfeil, treg server, utdatert serversvar, manglende dagsvarsel, begge kilder feiler, tidsgrense og avbrudd.
- E2E-testene må sperre `api01.nve.no`, ellers henter de ekte varsler når `/api/avalanche/forecast` mockes med `502`.
