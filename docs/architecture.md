# Arkitektur — Sogndal Ski App (`playground_sogn`)

## 1. Mål og faser
En kartbasert webapplikasjon for skikjøring i **Sogndal-området**, bygget med fokus på **0 kr i drift (gratisnivåer)** og en arkitektur som enkelt kan utvides til:

- **Fase 1 (MVP – Nettside):** Kart med 3D-terreng, bratthet/utløpssoner, snøkart/punkt-snødybde (NVE seNorge), værvarsel, live målestasjoner, webkameraer, Varsom-skredvarsel og Regobs-observasjoner. *Ingen database eller innlogging nødvendig i v1.*
- **Fase 2 (Brukere & historikk):** **Firebase Authentication** + **Neon (PostgreSQL + PostGIS)** for innlogging, testbrukere, favoritter og lagrede vær-/temperatursnapshots over tid.
- **Fase 3 (Timelapse):** **Cloudflare R2** (0 kr egress) + **Cloud Scheduler / Cloud Run Jobs** for periodiske kamerabilder, timelapse-generering og historisk temperaturkurve.
- **Fase 4 (Mobil & Pixel Watch):** Native Android / Wear OS-app (eller PWA først) som gjenbruker det samme Next.js REST/JSON-API-et, Firebase Auth og Neon PostGIS for GPS-tracking og live posisjon på kartet.

## 2. Systemoversikt

```mermaid
flowchart LR
  User["Nettleser / Mobil"] --> Next["Next.js App + API (Cloud Run)"]
  Next --> Map["MapLibre GL JS"]
  Map --> Kartverket["Kartverket WMTS (topokart)"]
  Map --> Terrarium["AWS/Mapzen Terrarium DEM (3D-terreng)"]
  Map -->|"?labs=terreng"| Mapterhorn["Mapterhorn / Kartverket DTM 1 m (3D-terreng og skygge)"]
  Map --> NVE_WMTS["NVE Bratthet_2024 WMTS"]
  Next -->|"Tile Proxy + Cache"| NVE_RUNOUT["NVE KAST utløpssoner (export)"]
  Next -->|"Tile Proxy + Cache"| NVE_SENORGE["NVE seNorge WMS + GTS (snøkart & snødybde)"]

  Next -->|"Proxy + Cache"| KARTVERKET_HOYDE["Kartverket Høydedata & Stedsnavn API (høyde & stedssøk)"]
  Next -->|"Proxy + Cache"| MET["MET Norway (Yr) + Frost API"]
  Next -->|"Proxy + Cache"| Varsom["Varsom v6.3.2 (Indre Sogn 3029) + Regobs v5 (NLOD)"]
  Next -->|"Proxy + Cache"| Vegvesen["Statens vegvesen OGC API Features (NLOD; stillbilder direkte i nettleser)"]
  Next -->|"Katalog + Cache"| Cams["Lokale kameraer (bilder direkte i nettleser i v1)"]

  Next -.->|"Fase 2"| Auth["Firebase Auth"]
  Next -.->|"Fase 2"| DB["Neon Postgres + PostGIS"]
  Next -.->|"Fase 3"| R2["Cloudflare R2 (timelapse)"]
```

## 3. Valgt teknologistack

| Lag | Teknologi | Begrunnelse (inkl. gratisnivå) |
| :--- | :--- | :--- |
| **Web & API** | Next.js (App Router, TypeScript) | Én kodebase, delte typer, innebygd server-side API-lag for proxy/caching og fremtidig mobil/klokke-API. |
| **Kart** | MapLibre GL JS | Samme kartmotor som `pgpilot.app`. Open-source WebGL, støtter både vektor- og WMS/WMTS-lag, NVE seNorge snøkart (WMS + GTS), 3D-terreng (gratis Terrarium DEM) med terrengskygge og PC-navigasjon (Panorer/Orbit, 360°-sveip, tastatur), samt offline senere. |
| **Styling** | Tailwind CSS | Rask, konsistent mobil-først UI uten ekstra runtime-overhead. |
| **Testing** | Vitest + Playwright | Vitest til raske enhets- og integrasjonstester; Playwright til ende-til-ende-tester i beskyttet `e2e/`-mappe. |
| **Hosting** | Google Cloud Run (Docker) | Skalerer til 0 (gratis kvote), fleksibel container som senere kan kjøre jobber. |
| **CI/CD** | GitHub Actions | Automatisk lint, typecheck, tester, bygg og deploy fra dev/PR til prod uten manuelle steg. |
| **Auth (fase 2)** | Firebase Authentication | ~50 000 MAU gratis, pauses aldri, Google Sign-In i prod, best støtte for Android/Pixel Watch og har lokal **Auth Emulator**. |
| **DB (fase 2)** | Neon PostgreSQL + PostGIS + Drizzle ORM | Gratis nivå, pauses ikke som Supabase, ekte PostGIS, typesikkert skjema (`src/db/`), lokal `postgis/postgis`-container i CI og **database branching** for dev/staging. |
| **Lagring (fase 3)** | Cloudflare R2 | 10 GB gratis og **0 kr utgående trafikk (egress)** for timelapse-bilder. |
| **Oppgavestyring** | Backlog.md + `docs/specs/` | Versjoneres i Git sammen med koden. |

## 4. Katalogstruktur

```text
playground_sogn/
├── src/
│   ├── app/                  # Next.js App Router (sider og API-ruter)
│   │   └── api/              # Server-side proxy/caching mot eksterne API-er (inkl. /api/places) og auth
│   ├── components/           # UI-, skall-, tema-, punkt-, søk- og kartkomponenter (search/PlaceSearch; point/PointCard, PointWeather, PointSnow, PointAvalanche; weather/StationDetail; routes/RoutesPanel; themes/AvalancheTheme, SnowTheme, WeatherTheme, CameraTheme; shell/DesktopShell, DayStrip, ThemeNav, MapControls, MobileShell, MobileDialogs, MobileKartvalgPanel, BottomSheet, BottomNav; MapLibre, paneler, AuthStatus)
│   ├── config/               # Sogndal-konfigurasjon (bbox, senter, lag-URL-er, temaer, places, DAY_STRIP_REFERENCE_SPOT_ID)
│   ├── db/                   # Drizzle ORM skjema, klient og migreringskjører
│   ├── hooks/                # Kart-, skall- og datahooks (useSelectedDay, useDayStripSnow, useAvalancheForecast, usePointDetails, useMyLocation, useMediaQuery, useVisualViewport, useMobileShellState, useMapSelection, useMapViewState, useSnowLayer, useRegobs, useCameras, useRoadWeather, useStations, useTerrain3D, useTodayOslo, useBuildInfo, useFeature, useRoutes, useRouteDrawing, useRouteAnalysis, useElevationProfile, useTerrainCheck, useTourSettings, useRoutePlanner)
│   ├── lib/                  # Felles hjelpere (cache m/valgfri LRU maxEntries, places/search, geolocation/tracker, auth/JWT, day-strip, point-card, avalanche/elevation-match, avalanche/expositions, kartlagrekkefølge, orbit-drag, routes/ (editor, route-map-layer, gpx, share-link, simplify, elevation, terrain-check, time-estimate), map/tile-pixels, URL-tilstand inkl. dag=, ui/sheet, fetch med retry)
│   └── types/                # Delte TypeScript-typer/kontrakter (inkl. felles MapSelection)
├── drizzle/                  # Versjonerte SQL-migreringer (PostGIS + tabeller)
├── scripts/                  # Drift- og seed-scripts (med prod-guardrails)
├── tests/
│   ├── unit/                 # Vitest enhetstester
│   └── integration/          # Vitest integrasjonstester (mockede API-er)
├── e2e/                      # BESKYTTET MAPPE – Playwright E2E (krever tillatelse)
├── docs/
│   ├── architecture.md
│   ├── testing-strategy.md
│   └── specs/                # Detaljerte feature-spesifikasjoner
├── backlog/                  # Backlog.md oppgaver og konfigurasjon
└── .github/workflows/        # Automatisert CI/CD (dev -> prod)
```

## 5. Miljøvariabler og hemmeligheter
Ingen hemmeligheter skal committes til Git eller lagres som plain GitHub Actions Variables. Produksjonshemmeligheter lagres som **GitHub Actions Repository Secrets** og sendes til Cloud Run via `env_vars` i `.github/workflows/deploy-cloud-run.yml`. Se `.env.example` for full liste.
- `FROST_CLIENT_ID` – gratis client ID fra `frost.met.no/auth/requestCredentials.html` (eneste API-nøkkel i fase 1; lagret som GitHub Actions Secret og injisert i Cloud Run ved deploy; gir `configured: false` hvis utelatt)
- `MET_USER_AGENT` – valgfri overstyring av `User-Agent` til MET Norway (krever ingen registrering; har trygg innebygd fallback `playground-sogn/0.1 (https://github.com/ekorra/playground_sogn)`)
- `APP_ENV` – `development` | `staging` | `production` (`APP_ENV=production` settes i `.github/workflows/deploy-cloud-run.yml` og sperrer `/dev/ui` med `HTTP 404` i prod)
- `APP_COMMIT_SHA` – settes automatisk i `.github/workflows/deploy-cloud-run.yml` (`env_vars`) og eksponeres sammen med Cloud Run sin `K_REVISION` i `GET /api/health` og nederst i **Kartvalg** (`data-testid="app-version"`, `src/lib/version.ts`). Deploy-workflowen verifiserer også automatisk live `/api/health` (`commitSha`), `/dev/ui` (`404`) og `/api/places`.
- *(Fase 2)* `DATABASE_URL` (Neon pooled secret), `DATABASE_URL_DIRECT` (Neon direct secret for migreringer), `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_API_KEY`, `FIREBASE_WEB_AUTH_DOMAIN`, `FIREBASE_WEB_PROJECT_ID` (runtime web-config, skjult bak `?labs=konto` — se [Spec 26](specs/26-database-og-konto-grunnmur.md) og [Oppsettguide](database-oppsett.md)).
- *(Fase 3)* `R2_*` (Cloudflare R2)

## 6. Skall, temaer, ytelse og tilgjengelighet (Spec 11–15)
- **Én MapLibre-instans:** `SogndalMap` monterer `MapCanvas` én gang i samme DOM-posisjon på tvers av bruddpunkt (`1024 px`) og temabytter (`ResizeObserver` → `map.resize()`). Kun ett skall (`DesktopShell` eller `MobileShell` med `BottomSheet` og `BottomNav`) er synlig om gangen.
- **Fire temaer:** `Skred` (`AvalancheTheme`), `Snø` (`SnowTheme`), `Vær` (`WeatherTheme`) og `Kamera` (`CameraTheme`) deler felles 10-dagers `DayStrip` (`?dag=YYYY-MM-DD`) og samlet `PointCard` (`usePointDetails`).
- **Ytelsesvurdering (`next/dynamic`):** `MapCanvas` (LCP-flate) og `AvalancheTheme` (standardtema) holdes som statiske importer for å unngå ekstra nettverkshopp ved oppstart. `SnowTheme`, `WeatherTheme` og `CameraTheme` gjenbruker interne UI-primitiver uten tunge eksterne biblioteker, så statiske importer gir null chunk-ventetid og null CLS ved temabytte. All datakilde- og kartlaghenting er fortsatt strengt lazy.
- **Designsystem & internt utstillingsvindu:** Farger, radius og skygge er definert via `@theme` i `src/app/globals.css` (`Schibsted Grotesk` via `next/font/google`, `tabular-nums`, ingen `slate-*`/`sky-*`/`text-[9..11px]`). `/dev/ui` (`src/app/dev/ui/page.tsx`) kjører med `dynamic = "force-dynamic"` og returnerer `notFound()` når `APP_ENV === "production"`.
- **Tilgjengelighet og mobil E2E:** `@axe-core/playwright` (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`) kjører i CI både på desktop `1440 × 900` (`e2e/tests/a11y.spec.ts`) og i Playwright-prosjektet `mobile` (`devices["Pixel 7"]`, `e2e/tests/mobile-redesign.spec.ts`). Originaldesignskisser ligger uendret i `docs/specs/assets/redesign/`.
