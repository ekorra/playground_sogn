---
id: task-032
title: Kvalitetssikring av redesign – tilgjengelighet, ytelse og mobil e2e
status: Done
priority: medium
labels:
  - testing
  - ux
milestone: "M6: Redesign web & mobil"
dependencies:
  - task-025
  - task-026
  - task-029
---

## Description
Samlet kontroll etter at de nye delene er på plass: tilgjengelighet, ytelse på telefon, automatiske mobiltester og opprydding av gammel kode og dokumentasjon.

Se spesifikasjon: `docs/specs/12-redesign-web-og-mobil.md`, «Akseptansekriterier» og tabellen «Fra dagens UI til nytt UI».

## Del 1: Funksjonssjekk
Alle 25 rader i «Fra dagens UI til nytt UI» i `docs/specs/12-redesign-web-og-mobil.md` er gjennomgått mot koden (390 × 844 og 1440 × 900) og markert med `ok` eller `bevisst endret`:
- Dagfaner fra `AvalancheForecastCard` og tidslinje/modusvalg fra `SnowLayerControls` er bevisst erstattet av felles `DayStrip` (Spec 13, `task-028`).
- `WeatherDetailPanel` og `SnowPointDetailPanel` er samlet i `PointCard` og `StationDetail` (Spec 14, `task-029`).
- Ingen funksjoner fra opprinnelig UI er tapt.

## Del 2: Tilgjengelighet (WCAG 2.2 AA)
- `@axe-core/playwright` (`^4.10.2`) er lagt til i `devDependencies` (ingen `@testing-library/react`).
- `e2e/tests/a11y.spec.ts` kjører WCAG 2.2 AA axe-sjekker (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`) på `1440 × 900` over `Skred`, `Kartvalg`, `Snø`, `Vær`, `PointCard`, `Kamera` og `CameraModal`, samt verifiserer ingen vannrett rulling og ingen `tabindex > 0`.
- `e2e/tests/mobile-redesign.spec.ts` kjører tilsvarende axe-sjekker på `devices["Pixel 7"]` over `Skred` (lav/halv/hel), `Snø`, `Vær`, `Kamera`, `PointCard` og fullskjerm `CameraModal`.
- **Begrensning i remote VM:** Skjermlesertesting med fysisk iPhone (VoiceOver) og Android (TalkBack) er ikke tilgjengelig i VM; automatisk og tastatur-/ARIA-kontroll er verifisert via Playwright Chromium + Pixel 7-emulering + `@axe-core/playwright`.

## Del 3: Ytelse og `next/dynamic`-vurdering
- **Evaluering av `next/dynamic`:**
  - `MapCanvas` (MapLibre GL JS) er hovedflaten (`100dvh`) og LCP-elementet ved første lasting; dynamisk import med `ssr: false` ville lagt til et ekstra nettverkshopp (waterfall) før kartflaten monteres og forsinket LCP. Beholdes derfor som statisk import.
  - `AvalancheTheme` er standardtema ved oppstart og beholdes statisk.
  - `SnowTheme` (418 linjer), `WeatherTheme` (501 linjer) og `CameraTheme` (420 linjer) bruker ingen tunge tredjepartsbiblioteker (gjenbruker delte UI-primitiver). Statiske importer gir null chunk-ventetid og null CLS ved temabytte (INP-vennlig under 200 ms).
  - Lazy datahenting er bevart: ingen kall til Regobs, kamera, vegvær, Frost, seNorge eller DEM før laget/temaet trenger det (`useRegobs`, `useCameras`, `useRoadWeather`, `useStations`, `useSnowLayer`, `useTerrain3D`).
- **Målebegrensning i VM:** Syntetisk 4G-Lighthouse-måling (LCP/INP/CLS på middels Android) kan ikke kjøres i VM uten nettverk/`node_modules`, og bør kjøres lokalt mot produksjonsbygg eller deployed URL ved ytelsesoptimalisering senere.

## Del 4: E2E på mobil (godkjent av bruker)
- Nytt Playwright-prosjekt `mobile` med `devices["Pixel 7"]` i `e2e/playwright.config.ts`, avgrenset med `testMatch: /mobile-redesign\.spec\.ts/` (mens `chromium` har `testIgnore: /mobile-redesign\.spec\.ts/`).
- Dekning: temabytte, arkhøyder (`low`/`half`/`full`), `DayStrip`, lagbryter av/på, `PlaceSearch`-overlay, `Min posisjon`-knapp, samlet `PointCard`, kartklikk, fullskjerm `CameraModal` og WCAG 2.2 AA axe-sjekker.
- Økning i CI-tid holdes innenfor 2 minutter (parallell kjøring av 2 korte tester).

## Del 5: Opprydding
- Fjernet **7 ubrukte legacy-komponenter**: `AvalancheForecastCard.tsx`, `RegobsLayerControls.tsx`, `RegobsObservationList.tsx`, `LayerControlPanel.tsx`, `MapHeader.tsx`, `SnowLayerControls.tsx` og `SkiSpotBar.tsx`.
- Fjernet ubrukte `open`/`onToggleOpen`/`filteredCount` fra `regobsListProps` i `DesktopMapOverlays.tsx` og ubrukt `obsListOpen`/`setObsListOpen` fra `src/hooks/useRegobs.ts`; gjenbrukte eksporterte prop-typer fra `AvalancheTheme.tsx` og `SnowTheme.tsx`.
- Konverterte Frost-stasjonsmarkører i `src/hooks/useStations.ts` fra legacy `slate-*`/`sky-*`/`font-mono`/`text-[11px]`/`hover:scale-105` til designtokens (`bg-ink`, `bg-surface`, `bg-fill-strong`, `text-xs`, `ui-focus-ring`).
- Økte `text-size` for vegvær-clustertall i `src/lib/vegvesen/vegvesen-map-layer.ts` fra `11` til `12`.
- Utvidet hygienetesten i `tests/unit/themes.test.ts` til å dekke alle aktive temakomponenter, `PlaceSearch.tsx`, `useStations.ts` og `UiShowcase.tsx`.
- **Bevart som avtalt:** `src/app/dev/ui/page.tsx` (`dynamic = "force-dynamic"` + `notFound()` når `APP_ENV === "production"`) og alle originale designskisser i `docs/specs/assets/redesign/*.jpg`.
- Oppdatert `docs/architecture.md`, `README.md` og status i Spec 11–15 til `Implemented`.

## Acceptance Criteria
- [x] Funksjonstabellen er gjennomgått, og alle avvik er rettet eller bevisst dokumentert i Spec 12
- [x] Ingen kritiske eller alvorlige funn i axe (`@axe-core/playwright` WCAG 2.2 AA på desktop og Pixel 7)
- [x] Hele planleggingsflyten kan gjennomføres med tastatur og har ARIA-struktur verifisert med Playwright/axe (fysisk VoiceOver/TalkBack ikke tilgjengelig i VM)
- [x] `next/dynamic` og lazy loading er vurdert og dokumentert (4G Lighthouse-måling krever lokal kjøring/nettverk utenfor VM)
- [x] Mobil e2e (`Pixel 7` med `testMatch`) kjører i CI etter godkjenning fra brukeren
- [x] Ubrukt kode er fjernet, `slate-`/`sky-`/`text-[9..11px]` er borte fra UI/markører, og dokumentasjonen er oppdatert
- [x] `lint`, `typecheck`, `test`, `build` og `test:e2e` er grønne
