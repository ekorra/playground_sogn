---
id: task-031
title: Min posisjon i kartet
status: Done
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
`task-009` har kravet «PWA-manifest og live geolokasjon i nettleser». Denne oppgaven dekker geolokasjonen. `task-009` er oppdatert med referanse til `task-031`. Manifest, sporing og klokke blir værende der.

## Implementation Notes
1. **`maplibregl.GeolocateControl` vurdert først:** se ærlig vurdering i Spec 15 del B. Egen løsning valgt for foreldelse (> 30 s med klokkeslett), eksakte norske feiltekster, pause av URL-oppdatering under følging, `visibilitychange`-stopp, retningspil styrt av fart > 0,5 m/s og klikkbar posisjonsmarkør som åpner `PointCard`.
2. **`src/lib/geolocation/tracker.ts`:** ren tilstandsmaskin (`off | requesting | following | visible | stale | error`), foreldelse > 30 s, norske feilmeldinger, nøyaktighetsvarsel > 50 m, `shouldPauseUrlSync`, `isGeolocationSecureContext` og sfærisk nøyaktighetssirkel (GeoJSON uten `@types/geojson`).
3. **`src/hooks/useMyLocation.ts`:** `watchPosition` bare etter brukerklikk, stopp ved skjult fane, rydding ved avmontering, lagrekkefølge over bakgrunnskart/raster og under punktlag, og klikkbar DOM-markør pakket i ren `<div>`-wrapper (`AGENTS.md §8`).
4. **Følging avbrytes** når brukeren drar kartet (`event.originalEvent`, ekskl. `WheelEvent`) eller klikker «Tilbake til Sogndal», men ikke når appen selv kjører `easeTo`.
5. **Kartets padding** fra `task-021` gjør at posisjonen sentreres i den synlige delen.
6. **URL:** `SogndalMap.tsx` pauser `commitCamera` via synkron `onUrlSyncPauseChange` mens kartet følger brukeren, slik at posisjonen aldri havner i adressen, `stateRef`, historikk eller delte lenker.
7. **Posisjonsmarkør:** mindre 16 px `ink`-prikk med myk halo-ring, valgfri retningspil (`speed > 0,5 m/s`) og nøyaktighetssirkel i `ink` — tydelig skilt fra 26 px `PointCard`-markør.

## Fallgruver
- iOS Safari krever trykk før tilgang, og avslag huskes per nettsted.
- Geolokasjon krever HTTPS. `localhost` virker, men ikke `http://192.168…` ved test på telefon (knappen skjules i usikker kontekst).
- I trange daler kan nøyaktigheten være flere hundre meter. Sirkelen vises, og ved > 50 m vises «Nøyaktighet ca. N m».

## Tester
- Enhet: `tests/unit/geolocation-tracker.test.ts` (alle overganger i tilstandsmaskinen, foreldet etter 30 s med `vi.setSystemTime` + DST, tekst per feilkode, URL-pause, nøyaktighetssirkel og fartsstyrt retning).
- E2E: `e2e/tests/geolocation.spec.ts` (mocked `navigator.geolocation`, ingen auto-prompt, URL-personvern, `PointCard`-klikk, draing, foreldelse, `visibilitychange`, feilmeldinger, utenfor-område, mobil 390×844 og skjult knapp uten støtte).
- Fysisk telefontest ute i felt er ikke tilgjengelig i dette VM-miljøet; mobilatferd er verifisert med Playwright Chromium (`390×844`).

## Acceptance Criteria
- [x] Appen ber om tilgang bare etter trykk
- [x] Posisjon med nøyaktighet vises og følger bevegelse
- [x] Posisjon eldre enn 30 s er tydelig merket med klokkeslett
- [x] Alle feil har forståelig norsk tekst
- [x] Posisjonen sendes, lagres eller legges i URL aldri uten at brukeren velger det
- [x] `watchPosition` stopper når fanen skjules og når funksjonen slås av
- [x] `lint`, `typecheck`, `test`, `build` og `test:e2e` er grønne
