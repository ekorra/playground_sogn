---
id: task-045
title: Favorittsteder i localStorage (Favoritter-liste, stjerne i søk og kart)
status: To Do
priority: high
labels:
  - ux
  - map
  - search
  - localstorage
milestone: "M2: UX & lokal lagring"
dependencies:
  - task-029
  - task-030
---

## Description
Døp om listen **«Topper og skisteder»** i Vær-panelet til **«Favoritter»** og la brukere administrere sine egne favorittsteder lokalt i `localStorage`. Brukere skal kunne merke/avmerke steder som favoritt med en **stjerneknapp (`★`/`☆`)** både fra stedssøket (`PlaceSearch`) og fra punktkortet (`PointCard`) når de velger en posisjon i kartet. Dersom et valgt kartpunkt mangler stedsnavn, skal brukeren kunne navngi favoritten før lagring.

Synkronisering av favoritter til PostGIS for innloggede brukere bygges videre i `task-011`.

Se fullstendig spesifikasjon: `docs/specs/21-favoritter-localstorage.md`.

## Implementation Notes
- **Lagringsnøkkel:** `playground_sogn:favorites:v1`.
- **Standardliste ved første besøk:** Når `localStorage` ikke har lagrede favoritter, forhåndsutfylles listen med de 7 eksisterende `SOGNDAL_SKI_SPOTS` (`src/config/ski-spots.ts`) slik at listen alltid er nyttig fra første oppstart. Tilby en diskret «Tilbakestill standard»-handling hvis brukeren har fjernet alle eller endret listen.
- **Stjerneknapp (`★`/`☆`) i to flater:**
  1. **`PointCard` (`src/components/point/PointCard.tsx`):** Stjerneknapp i kort-headeren (`aria-pressed`). Hvis punktet har et navn (fra søk eller kjent sted), lagres/fjernes det med ett klikk. Hvis punktet **ikke har navn** (f.eks. klikket rett i kartet der tittelen faller tilbake til `"Valgt punkt"`), vises et kompakt inline-skjema i kortet med tekstfelt for navn (`1–60` tegn, autofokus, `Enter` lagrer, `Escape` avbryter).
  2. **`PlaceSearch` (`src/components/search/PlaceSearch.tsx`):** Stjerneknapp på hvert søketreff for rask lagring/fjerning. Når søkefeltet er tomt og får fokus, vises brukerens **Favoritter** øverst i stedet for hardkodet `SOGNDAL_SKI_SPOTS`.
- **Væroversikt for egne favoritter (`WeatherTheme`):**
  - Døp om synlig overskrift `<h3>Topper og skisteder</h3>` til `<h3>Favoritter</h3>`.
  - **VIKTIG om beskyttet `e2e/`-mappe:** 5 eksisterende E2E-tester (`day-strip.spec.ts`, `a11y.spec.ts`, `map-layers.spec.ts`, `mobile-redesign.spec.ts`, `weather.spec.ts`) og `tests/unit/format.test.ts` bruker `aria-label="Hurtigvalg for skisteder og topper"`. **Behold `aria-label="Hurtigvalg for skisteder og topper"` på `<section>` i denne saken** (ikke rør `e2e/` uten eksplisitt godkjenning fra brukeren).
  - For favoritter som matcher en standard `SkiSpot`, bruk værdata fra `/api/weather/spots`. For egne tilføyde favoritter, hent værsammendrag via eksisterende `/api/weather?lat=...&lon=...` (med fornuftig maksgrense, f.eks. 20 favoritter totalt, og sekvensiell/avgrenset henting så vi ikke spammer MET).
- **Beskyttet `e2e/`-mappe:** Ikke opprett eller endre filer i `e2e/` uten eksplisitt godkjenning fra brukeren.

## Acceptance Criteria
- [ ] `src/lib/preferences/favorites.ts` med `FavoritePlace`-type, konvertering fra `SOGNDAL_SKI_SPOTS`, streng validering/sanitering (maks 20 favoritter, trimmet navn 1–60 tegn, duplikatsjekk på ID/koordinat) og trygg `localStorage` read/write
- [ ] `src/hooks/useFavorites.ts` med `favorites`, `isFavorite(...)`, `addFavorite(...)`, `removeFavorite(id)`, `toggleFavorite(...)` og `resetDefaultFavorites()`
- [ ] `WeatherTheme.tsx` døper om overskriften til **«Favoritter»** (mens `aria-label="Hurtigvalg for skisteder og topper"` beholdes for E2E-kompatibilitet), viser brukerens favorittliste og henter vær for både standard- og egne favoritter
- [ ] `PointCard.tsx` har stjerneknapp (`★`/`☆`) og inline-navngivning når valgt kartpunkt mangler navn
- [ ] `PlaceSearch.tsx` har stjerneknapp på søketreff og viser brukerens favoritter ved tomt søkefelt
- [ ] Enhetstester i `tests/unit/favorites.test.ts` samt grønn `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og eksisterende `npm run test:e2e` (uten endringer i `e2e/`)
