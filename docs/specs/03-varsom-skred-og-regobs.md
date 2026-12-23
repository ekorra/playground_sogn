# Spec 03: Skredvarsel (Varsom) og observasjoner (Regobs)

**Status:** Draft / Ready for refinement  
**Fase:** 1 (MVP)  
**Backlog:** `task-004`

## Mål
Vise oppdatert **skredvarsel fra Varsom** for Sogndal / Indre Sogn, og plotte ferske **Regobs-observasjoner** direkte på kartet slik at de kan vurderes sammen med bratthetskart og utløpssoner.

## Datakilder (gratis, åpent API)
1. **Varsom Avalanche Forecast API** (`api01.nve.no/hydrology/forecast/avalanche/v6.3.0/api`) — region **Indre Sogn** (RegionId verifiseres ved implementasjon).
2. **Regobs API** (`api.regobs.no/v5`) — observasjoner (faretegn, snøskredaktivitet, snødekke, vær) filtrert på geografisk område rundt Sogndal og siste N dager.

## API-endepunkter (vår server-side proxy)
- `GET /api/avalanche/forecast?regionId=<id>` — returnerer faregrad (1–5), hovedbudskap, gyldighetsperiode, skredproblemer og utsatte himmelretninger/høyder.
- `GET /api/avalanche/observations?days=<1..14>` — returnerer GeoJSON `FeatureCollection` av Regobs-observasjoner for Sogndal-regionen.

## UI-krav
- Kompakt **Skredvarsel-banner/kort** med fargekode (1–5), gyldig dato og lenke direkte til `varsom.no`.
- Togglebart kartlag for **Regobs-observasjoner** (med filter for siste 24t / 3 dager / 7 dager og observasjonstype).
- Klikk på en observasjon åpner detaljvisning med sammendrag, bilder (hvis tilgjengelig), observasjonstid og lenke til original observasjon på Regobs.
- Tydelig ansvarsfraskrivelse: *Alltid sjekk offisielt varsel på varsom.no og gjør egne vurderinger i fjellet.*

## Akseptansekriterier
- [ ] Normaliserte typer i `src/types/avalanche.ts`.
- [ ] Caching (f.eks. 15–30 min for varsel, 5–10 min for Regobs).
- [ ] Enhetstester for mapping av faregrad, utløpte varsler og GeoJSON-konvertering.
- [ ] Integrasjonstester for API-ruter med mockede Varsom/Regobs-svar.
