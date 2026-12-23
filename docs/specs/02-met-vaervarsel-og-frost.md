# Spec 02: Værvarsel (MET / Yr) og live målestasjoner (Frost)

**Status:** Draft / Ready for refinement  
**Fase:** 1 (MVP)  
**Backlog:** `task-003`

## Mål
Gi brukeren ferskt værvarsel for utvalgte skisteder/topper rundt Sogndal og live måledata (temperatur, vind, snødybde, nedbør) fra nærliggende værstasjoner direkte på kartet.

## Datakilder (gratis)
1. **MET Norway Locationforecast 2.0 (`api.met.no`)** — gratis, krever beskrivende `User-Agent`-header.
2. **MET Frost API (`frost.met.no`)** — gratis, krever gratis `FROST_CLIENT_ID` (server-side env var).

## API-endepunkter (vår server-side proxy)
- `GET /api/weather?lat=<lat>&lon=<lon>` — returnerer normalisert timesvarsel (temperatur, vindstyrke/-retning, vindkast, nedbør, symbolkode) + cache-tidspunkt.
- `GET /api/stations?bbox=<minLon,minLat,maxLon,maxLat>` — returnerer værstasjoner i Sogndal-regionen med siste målinger (lufttemperatur, vind, snødybde hvis tilgjengelig).

## Caching & god API-skikk
- Locationforecast caches i minst **10–15 minutter** per avrundede koordinat (respekterer `Expires`/`Last-Modified`).
- Frost-observasjoner caches i minst **5–10 minutter**.
- Ved feil fra oppstrøms API returneres siste gyldige cachede data merket med `stale: true` dersom tilgjengelig.

## UI-krav
- Valgfri kartmarkør / lag for **Værstasjoner** (vis temperatur-badge på kartet).
- Klikk på en stasjon åpner detaljpanel med siste målinger, måletidspunkt og kilde.
- Mulighet for å klikke på et punkt/topp i kartet for å hente Yr-varsel for akkurat den høyden/posisjonen.

## Akseptansekriterier
- [ ] Server-side API-ruter validerer koordinater og sender gyldig `User-Agent` / `clientId`.
- [ ] Normaliserte TypeScript-typer i `src/types/weather.ts`.
- [ ] `FROST_CLIENT_ID` eksponeres aldri til nettleser.
- [ ] Enhets- og integrasjonstester med mockede MET/Frost-responser (inkl. feil- og cache-scenarioer).
