---
id: task-030
title: Stedssøk med Kartverkets stedsnavn
status: Done
priority: medium
labels:
  - map
  - ux
milestone: "M6: Redesign web & mobil"
dependencies:
  - task-014
  - task-021
---

## Description
Brukeren kan i dag bare velge mellom sju faste steder. Legg til søk etter fjell, daler og andre steder i området med Kartverkets åpne stedsnavn-API, via egen server-proxy.

Se spesifikasjon: `docs/specs/15-stedssok-og-min-posisjon.md`, del A (kontrakt, filtrering, rangering og tilgjengelighet).

## Implementation Notes
1. **API-verifisering (ærlig merknad 2026-12-25):** Via Kartverkets Swagger-dokumentasjon og `brukarrettleiing-stadnamn-api` ble det bekreftet at offisielt endepunkt er `https://api.kartverket.no/stedsnavn/v1/navn` (flyttet fra `ws.geonorge.no/stedsnavn/v1` medio desember 2023). Direkte kall til `api.kartverket.no` fikk tillatelsestimeout i remote VM, så fixtures i `tests/fixtures/kartverket-stedsnavn-*.json` er dokumentasjonsbaserte (tydelig merket i `_comment`) med verifiserte koordinater fra `src/config/ski-spots.ts`. Dobbelsjekk typelisten mot live `GET /stedsnavn/v1/navneobjekttyper` etter deploy.
2. **Overlappende kommuner:** `src/config/places.ts` lister alle åtte Vestland-kommuner (`4638`, `4639`, `4640`, `4641`, `4642`, `4643`, `4644`, `4647`) som overlapper `SOGNDAL_BBOX`, spør parallelt med `Promise.allSettled`, og filtrerer til slutt strengt på `SOGNDAL_BBOX` og `ALLOWED_PLACE_TYPES`.
3. **`fuzzy=false` med `*` på slutten** og `utkoordsys=4258`.
4. **Begrenset `MemoryCache`:** `src/lib/cache.ts` utvidet med valgfri `maxEntries` (LRU-utkastelse + `size`-getter) uten å endre eksisterende kall. Dekket i `tests/unit/cache.test.ts`.
5. **Søkebibliotek og proxy:** `src/lib/places/search.ts` og `src/app/api/places/route.ts` (24 t cache, maks 500 nøkler, 4 s timeout, deskriptiv `User-Agent`, lokal fallback når Kartverket er nede).
6. **`src/components/search/PlaceSearch.tsx`:** WAI-ARIA APG combobox med 250 ms debounce, `AbortController`, skriftvekt-utheving, desktop-nedtrekk i `DesktopShell.panelHeaderExtra` (rett over `DayStrip`) og fullskjerms mobilvisning (`>= 16 px` input-skrift, `visualViewport`-høyde) i `MobileShell.searchSlot` med bevart `sr-only` `<h1>Playground Sogn</h1>`.
7. **Valg:** Kaller `pointDetails.selectPoint({ lat, lon, label, altitude, spotId, flyTo: true, minZoom: 12 })`. `altitude` settes kun for egne skisteder.
8. **Kreditering:** «Stedsnavn: © Kartverket» lagt til i `src/components/map/MapAttribution.tsx` og nederst i søkelisten.

## Tester
- Enhet: `tests/unit/cache.test.ts`, `tests/unit/places-search.test.ts`, `tests/unit/keyboard-3d.test.ts`.
- Integrasjon: `tests/integration/places-api.test.ts`.
- E2E: `e2e/tests/place-search.spec.ts` (og oppdatert `Kartverket`-locator i `e2e/tests/mobile-shell.spec.ts`).

## Acceptance Criteria
- [x] «togga» gir fjellet Togga i Sogndal øverst, og kartet flyr dit
- [x] Steder i hele `SOGNDAL_BBOX` kan finnes, også utenfor Sogndal kommune
- [x] Ingen gårdsbruk, eiendommer eller adresser i treffene
- [x] Søket kan brukes bare med tastatur, og treffene leses opp
- [x] På telefon er treffene synlige over tastaturet
- [x] Høyst ett kall per 250 ms, og avbrutte søk viser aldri gamle treff
- [x] Cachen kan ikke vokse uten grense
- [x] `lint`, `typecheck`, `test`, `build` og `test:e2e` er grønne
