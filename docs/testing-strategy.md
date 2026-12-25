# Teststrategi — `playground_sogn`

Prosjektet bruker tre testlag for å sikre kvalitet i hele kjeden fra ren logikk til ferdig deployet app.

## 1. Enhetstester (`tests/unit/`)
- **Verktøy:** Vitest
- **Hva som testes:**
  - Datatransformasjoner og parsere (MET, Frost, Varsom, Regobs, Vegvesen, lokale kameraer, NVE seNorge snødata: UTM33N-projeksjon, dato-/periodevalidering, GTS-parsing, WMS)
  - Cache-logikk (TTL, nøkkelgenerering, stale-fallback ved feil)
  - Geografiske hjelpere (bounding box for Sogndal, koordinatformatering)
  - Validering av input og miljøkonfigurasjon
- **Kjøring:** `npm run test:unit`

## 2. Integrasjonstester (`tests/integration/`)
- **Verktøy:** Vitest (med mockede HTTP-kall / fixtures)
- **Hva som testes:**
  - Next.js API-ruter (`/api/health`, `/api/tiles/nve-runout/[z]/[x]/[y]`, `/api/weather`, `/api/stations`, `/api/avalanche/*`, `/api/vegvesen/*`, `/api/cameras/local`, `/api/tiles/senorge/...`, `/api/snow/point`, osv.)
  - Riktig HTTP-statuskode, JSON-kontrakt, `Cache-Control`-headere og feilhåndtering når eksterne API-er er nede eller svarer tregt
  - Ingen eksterne nettverkskall i CI (alle eksterne API-er mockes deterministisk)
- **Kjøring:** `npm run test:integration`

## 3. Ende-til-ende-tester (`e2e/` — BESKYTTET)
- **Verktøy:** Playwright
- **Viktig regel:** `e2e/` er et **beskyttet område**. Endringer i denne mappen krever **eksplisitt tillatelse fra brukeren** før de gjøres.
- **Hva som testes:**
  - At appen laster uten konsollfeil
  - At kartcontaineren og lagkontrollene vises og kan slås av/på, med URL-synk og tegnforklaring (`e2e/tests/map-layers.spec.ts` mocker eksterne kartfliser for deterministisk kjøring i CI)
  - At skredvarsel-kortet og Regobs-observasjoner fungerer deterministisk (`e2e/tests/avalanche.spec.ts` mocker Varsom/Regobs, verifiserer lazy loading, tids-/kategorifilter, detaljpanel og `400`-validering av ugyldige query-parametere)
  - At `/api/health` svarer OK
  - Eksterne API-er, kartfliser og bildeendepunkter mockes deterministisk, med presise locators (`{ exact: true }` ved behov) for å unngå strict-mode-kollisjoner
  - *(Senere)* Autentiserte flyter med isolerte testbrukere
- **Kjøring:** `npm run test:e2e` (starter appen lokalt via `playwright.config.ts`)

## 4. Testbrukere og isolasjon (Fase 2)
Når autentisering (Firebase Auth) og database (PostgreSQL + PostGIS) kobles på:
- **Lokal dev / CI:** Bruk **Firebase Auth Emulator** + lokal `postgis/postgis`-container i CI (og egen **Neon dev/staging branch** utenom CI).
- **Testbrukere** opprettes via deterministisk seed-script (`npm run db:seed:test-users`) med harde guardrails som blokkerer kjøring mot produksjon.
- E2E-tester skal **aldri** kjøre mot produksjonsbrukere eller skrive varig data til produksjonsdatabasen.

## 5. Kvalitetsport i CI
Hver PR og push til `main` kjører automatisk:
1. `npm run lint`
2. `npm run typecheck`
3. `npm run test` (unit + integration)
4. `npm run build`
5. E2E smoke-test (Playwright) før produksjonsdeploy
