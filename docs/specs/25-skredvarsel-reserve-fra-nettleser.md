# Spec 25: Skredvarsel, Regobs, utløpssoner og snødybde når serveren ikke får svar

**Status:** Implementert
**Backlog:** `task-057` (skredvarsel), `task-058` (Regobs), `task-063` (utløpssoner), `task-062` (snødybde i et punkt)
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

### Utløpssoner (`task-063`)
Kartlaget bruker MapLibre-protokollen `nve-runout://{z}/{x}/{y}` (`src/lib/map/runout-protocol.ts`). Hver flis hentes fra `/api/tiles/nve-runout` først og fra NVEs `export`-tjeneste som reserve. Når reserven har vært brukt, spørres NVE først i 5 minutter, slik at hver flis ikke må vente på serveren.

### Snødybde i et punkt (`task-062`)
NVEs punkt-API (`gts.nve.no`) tillater ikke kall fra nettleseren. Snøkartet kommer fra en annen NVE-tjeneste (`kart.nve.no`), som svarte serveren også mens de andre var nede. Når punktverdiene mangler, leser `src/lib/snow/map-estimate.ts` fargen i punktet fra flisene i `/api/tiles/senorge` og viser intervallet fra tegnforklaringen:
- Teksten sier at tallene er intervaller fra snøkartet, og feilmeldingen med «Prøv igjen» står fortsatt.
- Gjennomsiktige og ukjente farger gir ikke noe intervall. Vi gjetter aldri.
- Kontrollert mot eksakte GTS-tall i tre punkter 2026-12-28: alle seks intervallene stemte.
- Dagstripen og 10-dagersgrafen viser fortsatt ikke snøtall når punkt-API-et er nede.

## Sikkerhet
- Direkte svar normaliseres med samme kode som på serveren (`normalizeVarsomForecastList`), med samme kreditering, ansvarsfraskrivelse og utløpssjekk.
- Et direkte svar uten varsel for dagens dato (`Europe/Oslo`) regnes som feil og erstatter aldri noe annet.
- Et utdatert varsel beholder alltid merkingen «Varselet kan være utdatert».

## Avgrensning
En felles cache hører til `task-044`.

## Testkrav
- `tests/unit/forecast-client.test.ts`: server alene, serverfeil, treg server, utdatert serversvar, manglende dagsvarsel, begge kilder feiler, tidsgrense og avbrudd.
- `tests/unit/observations-client.test.ts`: server alene, serverfeil, utdatert serversvar og feil fra begge kilder.
- `tests/unit/runout-protocol.test.ts`: server alene, serverfeil, treg server, feil svar fra NVE og ny prøve mot serveren.
- `tests/unit/snow-map-estimate.test.ts`: riktig piksel for et punkt og oversettelse fra farge til intervall.
- E2E-testene må sperre `api01.nve.no`, ellers henter de ekte varsler når `/api/avalanche/forecast` mockes med `502`.
