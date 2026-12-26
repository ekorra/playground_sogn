# Teststrategi — `playground_sogn`

Prosjektet bruker tre testlag for å sikre kvalitet i hele kjeden fra ren logikk til ferdig deployet app.

## 1. Enhetstester (`tests/unit/`)
- **Verktøy:** Vitest
- **Hva som testes:**
  - Datatransformasjoner og parsere: MET (`/complete` + `weather-daily` uten dobbelttelling av nedbør), Frost, Varsom (`avalanche-validity`, `avalanche-expositions`, `avalanche-theme`, `elevation-match` inkl. sjekk mot forbudte trygghetsord), Regobs, Vegvesen, lokale kameraer (`camera-view-model`), Kartverket Stedsnavn (`places-search`) og NVE seNorge snødata (UTM33N-projeksjon, dato-/periodevalidering inkl. `msUntilNextOsloMidnight`, GTS-parsing, `snow-ui`, WMS)
  - UI-, kart- og tilstandslogikk: `map-selection`, `map-url` / `map-url-extended` (`tema`, `dag`, `skygge`), `layer-order`, `legend`, `terrain-3d`, `keyboard-3d`, `sheet` (`BottomSheet`), `day-strip`, `point-card`, `format` (norsk desimalkomma og `−`), `geolocation-tracker`, `themes`, `ui-primitives` og `design-tokens` (WCAG-kontrast)
  - Cache-logikk (`cache.test.ts`: TTL, nøkkelgenerering, stale-fallback og valgfri LRU `maxEntries`)
  - Geografiske hjelpere (`geo.test.ts`, `sogndal.test.ts`, `ski-spots.test.ts` mot Kartverket-fasit)
  - Validering av input, auth (`verify-token`), `seed-guardrails` og miljøkonfigurasjon
- **Kjøring:** `npm run test:unit`

## 2. Integrasjonstester (`tests/integration/`)
- **Verktøy:** Vitest (med mockede HTTP-kall / fixtures)
- **Hva som testes:**
  - Next.js API-ruter (`/api/health`, `/api/auth/me`, `/api/tiles/nve-runout/[z]/[x]/[y]`, `/api/weather`, `/api/weather/spots`, `/api/stations`, `/api/places`, `/api/avalanche/forecast` inkl. midnattscache med `vi.setSystemTime`, `/api/avalanche/observations`, `/api/vegvesen/cameras`, `/api/vegvesen/weather`, `/api/cameras/local`, `/api/tiles/senorge/...`, `/api/snow/point`)
  - Riktig HTTP-statuskode, JSON-kontrakt, `Cache-Control`-headere og feilhåndtering når eksterne API-er er nede eller svarer tregt
  - Ingen eksterne nettverkskall i CI (alle eksterne API-er mockes deterministisk)
- **Kjøring:** `npm run test:integration`

## 3. Ende-til-ende-tester (`e2e/` — BESKYTTET)
- **Verktøy:** Playwright + `@axe-core/playwright` (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`)
- **Prosjekter i `e2e/playwright.config.ts`:**
  - `chromium` (desktop, inkl. `1280 × 800` og `1440 × 900`)
  - `mobile` (`devices["Pixel 7"]`, avgrenset med `testMatch` til mobilfilene)
- **Testsuiter i `e2e/tests/`:** `smoke`, `map-layers`, `weather` (inkl. samlet `PointCard`), `avalanche`, `vegvesen`, `terrain-3d`, `auth`, `mobile-shell`, `snow`, `day-strip`, `place-search`, `geolocation`, `a11y` og `mobile-redesign`
- **Viktig regel:** `e2e/` er et **beskyttet område**. Endringer i denne mappen krever **eksplisitt tillatelse fra brukeren** før de gjøres.
- **Prinsipper:**
  - Eksterne API-er, kartfliser, Terrarium DEM (`rgb(128, 0, 0)` for `0 m`) og bildeendepunkter mockes deterministisk, med presise locators (`{ exact: true }` ved behov) for å unngå strict-mode-kollisjoner
  - Automatisk WCAG 2.2 AA-skann kjøres på både desktop og `Pixel 7` mobil (la fargeoverganger fullføre før axe-skann for å unngå flakes)
- **Kjøring:** `npm run test:e2e` (starter appen lokalt via `playwright.config.ts`)

## 4. Testbrukere og isolasjon (Fase 2)
- **Lokal dev / CI:** **Firebase Auth Emulator** + lokal `postgis/postgis`-container er aktivt i CI (`auth.spec.ts`), og lokal/staging-utvikling bruker egen **Neon dev/staging branch**.
- **Testbrukere** opprettes via deterministisk seed-script (`npm run db:seed:test-users`) med harde guardrails (`tests/unit/seed-guardrails.test.ts`) som blokkerer kjøring mot produksjon.
- E2E-tester skal **aldri** kjøre mot produksjonsbrukere eller skrive varig data til produksjonsdatabasen.

## 5. Kvalitetsport i CI og etter deploy
Hver PR og push til `main` med kodeendringer kjører automatisk (docs/backlog-only PR-er hopper over tung bygg/test/E2E):
1. `npm run lint`
2. `npm run typecheck`
3. `npm run test` (unit + integration)
4. `npm run build`
5. E2E- og tilgjengelighetssuite (`chromium` + `mobile` `Pixel 7` + `@axe-core/playwright`)
6. Etter Cloud Run-deploy verifiserer `.github/workflows/deploy-cloud-run.yml` automatisk live `GET /api/health` (`commitSha`), `GET /dev/ui` (`HTTP 404`) og `GET /api/places?q=togga|skjerdingane|anest`.
