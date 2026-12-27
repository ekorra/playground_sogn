---
id: task-046
title: Sist viste kartposisjon i localStorage og smart oppstart (PC vs. mobil)
status: To Do
priority: medium
labels:
  - ux
  - map
  - geolocation
  - localstorage
milestone: "M2: UX & lokal lagring"
dependencies:
  - task-031
---

## Description
Lagre brukerens sist viste kartposisjon (`lat`, `lng`, `zoom`) lokalt i `localStorage` slik at appen på **PC** åpner der brukeren sist så på kartet, mens den på **mobil** automatisk bruker GPS-posisjon ved oppstart dersom brukeren allerede har gitt GPS-tillatelse og GPS-posisjonen avviker fra sist viste posisjon.

Se fullstendig spesifikasjon: `docs/specs/22-siste-posisjon-og-oppstart.md`.

## Implementation Notes
- **Kun kartutsnittet lagres (`lat`, `lng`, `zoom`)** — ikke `pitch`/`bearing` og ikke sist åpnede punktkort (slik at kartet starter rent uten dekkende panel).
- **Lagringsnøkkel:** `playground_sogn:last-position:v1`.
- **URL vinner alltid:** Dersom `lat`, `lng` eller `z` er eksplisitt oppgitt i URL-en (`window.location.search`), skal URL-posisjonen brukes, og åpning av delt URL skal **ikke** overskrive `last-position` før brukeren selv flytter kartet.
- **Oppstartslogikk:**
  1. **PC** (`!isCoarsePointer`, dvs. mus/trackpad): åpne i sist lagrede `lat`/`lng`/`zoom`, eller `SOGNDAL_CENTER` hvis ingen lagret posisjon finnes.
  2. **Mobil** (`isCoarsePointer`, dvs. `(pointer: coarse)`):
     - Start umiddelbart på sist lagrede posisjon (eller `SOGNDAL_CENTER`) så kartet rendrer uten forsinkelse.
     - **Respekter `AGENTS.md §6` (ingen uoppfordret GPS-popup):** Sjekk kun GPS ved oppstart dersom tillatelse allerede er gitt (`navigator.permissions.query({ name: "geolocation" })` returnerer `"granted"`). Hvis `permissions`-API-et ikke støttes (eldre iOS Safari), bruk et lokalt opt-in-flagg (`playground_sogn:gps-granted:v1`) som settes først når brukeren selv har trykket «Min posisjon» og fått gyldig fix.
     - Ved tillatt GPS på mobil: kjør én enkelt `navigator.geolocation.getCurrentPosition` (timeout 4000 ms, `maximumAge: 60000`). Hvis avstanden (Haversine via `src/lib/geo.ts`) mellom GPS-posisjon og sist lagrede posisjon er **> 500 m** (eller hvis ingen siste posisjon finnes), og brukeren ikke allerede har panorert manuelt i mellomtiden, flytt kartet mykt til GPS-posisjonen (`zoom: Math.max(currentZoom, 12)`).
- **Skriving ved `moveend`:** Oppdater `last-position` i `localStorage` når brukeren panorerer/zoomer kartet (ikke under aktiv GPS-følging, jf. `AGENTS.md §6`, og ikke ved åpning av delt URL).
- **Beskyttet `e2e/`-mappe:** Ikke opprett eller endre filer i `e2e/` uten eksplisitt godkjenning fra brukeren.

## Acceptance Criteria
- [ ] `src/lib/preferences/last-position.ts` med `LastMapPosition`-type, streng validering (gyldige `lat`/`lng`/`zoom`-grenser), trygg `localStorage` read/write og ren `shouldFlyToStartupGps(...)`-funksjon (500 m terskel via Haversine)
- [ ] Integrert i `MapCanvas` / `SogndalMap` slik at PC åpner i sist viste posisjon uten å overstyre delte URL-parametere (`lat`/`lng`/`z`)
- [ ] Mobil-oppstart kjører stille engangs-GPS kun når GPS-tillatelse allerede er gitt (aldri uoppfordret popup), flytter kartet hvis avvik > 500 m, og avbrytes dersom brukeren allerede har flyttet kartet manuelt
- [ ] Enhetstester i `tests/unit/last-position.test.ts` (validering, korrupt JSON, URL-prioritet, 500 m terskel og avbrutt GPS ved manuell panorering)
- [ ] Grønn `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og eksisterende `npm run test:e2e` (uten endringer i `e2e/`)
