---
id: task-030
title: Stedssøk med Kartverkets stedsnavn
status: To Do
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
1. **Utforsk API-et først.** Lagre ekte svar som fixtures for «togga», «skjerdingane» og «anest». Hent typenavnene (`navneobjekttype`) derfra til `src/config/places.ts`. Ikke gjett.
2. **Kommunefilter eller punktsøk?** `SOGNDAL_BBOX` dekker flere kommuner. Finn hvilke som overlapper, legg numrene i `src/config/places.ts`, og filtrer til slutt på bbox.
3. **`fuzzy=false` med `*` på slutten.** `fuzzy=true` ignorerte kommunefilteret ved kontroll 2026-12-25.
4. **`MemoryCache`** har ingen øvre grense. Legg til valgfri `maxEntries` som fjerner eldste nøkkel, med tester i `tests/unit/cache.test.ts`. Eksisterende bruk skal være uendret.
5. **`src/lib/places/search.ts`** (server) og `src/app/api/places/route.ts`.
6. **`src/components/search/PlaceSearch.tsx`:** combobox etter WAI-ARIA APG. Samme komponent på web og mobil, med fullskjermsvisning på mobil.
7. **Valg:** `select({ kind: "point", label, spotId, altitudeM })` og `flyTo`. `altitudeM` settes bare for egne skisteder. For andre slår `/api/weather` opp høyden.
8. **Kreditering:** «Stedsnavn: © Kartverket» i kildelisten.

## Tester
- Enhet: normalisering, `æøå`, rangering (egne steder først), dubletter, bbox, `maxEntries`.
- Integrasjon: `400` for ett tegn, for langt og bare spesialtegn. Treff, tomt svar, oppstrømsfeil med og uten cache. Egne steder når Kartverket er nede.
- E2E finnes ikke. Foreslå `e2e/tests/place-search.spec.ts` for brukeren (beskyttet mappe).

## Acceptance Criteria
- [ ] «togga» gir fjellet Togga i Sogndal øverst, og kartet flyr dit
- [ ] Steder i hele `SOGNDAL_BBOX` kan finnes, også utenfor Sogndal kommune
- [ ] Ingen gårdsbruk, eiendommer eller adresser i treffene
- [ ] Søket kan brukes bare med tastatur, og treffene leses opp
- [ ] På telefon er treffene synlige over tastaturet
- [ ] Høyst ett kall per 250 ms, og avbrutte søk viser aldri gamle treff
- [ ] Cachen kan ikke vokse uten grense
- [ ] `lint`, `typecheck`, `test`, `build` og `test:e2e` er grønne
