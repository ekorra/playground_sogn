---
id: task-031
title: Min posisjon i kartet
status: To Do
priority: medium
labels:
  - map
  - ux
milestone: "M6: Redesign web & mobil"
dependencies:
  - task-021
---

## Description
Vis brukerens posisjon i kartet mens appen er åpen, slik at den kan brukes på tur sammen med bratthet og utløpssoner. Ingen lagring av spor og ingen sending av posisjon.

Se spesifikasjon: `docs/specs/15-stedssok-og-min-posisjon.md`, del B (tilstander, feiltekster og personvern).

## Forhold til `task-009`
`task-009` har kravet «PWA-manifest og live geolokasjon i nettleser». Denne oppgaven dekker geolokasjonen. Oppdater `task-009` når den er ferdig. Manifest, sporing og klokke blir værende der.

## Implementation Notes
1. **Vurder `maplibregl.GeolocateControl` først.** Den har posisjon, nøyaktighetssirkel og følgemodus. Styr den med `trigger()` fra egen knapp. Skriv egen kode bare hvis tilstander, foreldet posisjon eller norske tekster ikke lar seg løse. Noter valget i Spec 15.
2. **`src/lib/geolocation/tracker.ts`:** ren tilstandsmaskin (`off | requesting | following | visible | stale | error`) som kan testes uten nettleser.
3. **`src/hooks/useMyLocation.ts`:** `watchPosition`, stopp ved skjult fane, rydding ved avmontering.
4. **Følging avbrytes** når brukeren drar kartet, men ikke når appen selv flytter det. Skill på `event.originalEvent`.
5. **Kartets padding** fra `task-021` gjør at posisjonen sentreres i den synlige delen.
6. **URL:** når kartet følger brukeren, vil `moveend` skrive koordinater til adressen. **Stans URL-oppdatering mens kartet følger**, ellers havner posisjonen i historikk og delte lenker.
7. Posisjonsmarkøren må se annerledes ut enn valgt punkt. Forslag: `ink`-prikk med lys ring og sirkel for nøyaktighet.

## Fallgruver
- iOS Safari krever trykk før tilgang, og avslag huskes per nettsted.
- Geolokasjon krever HTTPS. `localhost` virker, men ikke `http://192.168…` ved test på telefon.
- I trange daler kan nøyaktigheten være flere hundre meter. Sirkelen må vises, ikke skjules.

## Tester
- Enhet: alle overganger i tilstandsmaskinen, foreldet etter 30 s, tekst per feilkode, og at URL ikke endres under følging.
- E2E (beskyttet, krever godkjenning): `context.grantPermissions(["geolocation"])` og `setGeolocation`, avslag, og flytting av kartet.
- Prøv ute på telefon. Noter enhet og resultat i PR-en.

## Acceptance Criteria
- [ ] Appen ber om tilgang bare etter trykk
- [ ] Posisjon med nøyaktighet vises og følger bevegelse
- [ ] Posisjon eldre enn 30 s er tydelig merket med klokkeslett
- [ ] Alle feil har forståelig norsk tekst
- [ ] Posisjonen sendes, lagres eller legges i URL aldri uten at brukeren velger det
- [ ] `watchPosition` stopper når fanen skjules og når funksjonen slås av
- [ ] `lint`, `typecheck`, `test`, `build` og `test:e2e` er grønne
