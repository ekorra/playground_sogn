# AGENTS.md — Arbeidsregler for utvikling i `playground_sogn`

Denne filen beskriver reglene alle utviklingsagenter (og utviklere) skal følge i dette repoet.

## 1. Beskyttet E2E-mappe (`e2e/`)
- **`e2e/` er et beskyttet område.**
- Du har **ikke** lov til å opprette, endre eller slette filer i `e2e/` (inkl. `e2e/playwright.config.ts`) uten eksplisitt godkjenning fra brukeren først.
- Hvis en funksjonsendring påvirker eksisterende E2E-tester, skal du forklare hva som bør endres og be om tillatelse.

## 2. Git-flyt (Branch + PR + Auto-merge)
- **Hent alltid siste versjon av koden før implementering:** Kjør alltid `git fetch origin` før du starter på en oppgave, og opprett nye branches fra oppdatert `origin/main` (f.eks. `git checkout -b <branch> origin/main`). Jobber du videre på en eksisterende branch, synkroniser/rebase mot `origin/main` før du implementerer eller åpner PR. Sjekk også `origin/main` for neste ledige oppgavenummer i `backlog/tasks/` og `docs/specs/` for å unngå nummerkonflikter.
- **Ingen direkte push til `main`:** `main` er beskyttet av GitHub Ruleset (**Protect main**), og Antigravity remote-miljøets proxy blokkerer også direkte push til `main`.
- Jobb alltid på en ny branch (`feat/...`, `fix/...`, `ci/...`, `chore/...`, `docs/...`).
- **Commit fortløpende** i små, logiske steg med tydelige commit-meldinger (Conventional Commits: `feat:`, `fix:`, `docs:`, `test:`, `chore:`, `ci:`).
- **Spør alltid brukeren før du kjører `git push`** til GitHub (med mindre brukeren allerede har bedt om det i oppgaven).
- **PR-flyt:** Opprett PR med `gh pr create` og aktiver auto-merge med `gh pr merge --auto --squash` (`allow_auto_merge` og `delete_branch_on_merge` er aktivert på repoet).
- **Automatisk PR-overvåking og feilretting:** Etter at en PR er opprettet (og auto-merge er aktivert), skal agenten automatisk følge opp PR-en til den enten er **merget** eller stoppet av noe som krever brukerens beslutning:
  - Overvåk `gh pr view <pr> --json state,mergedAt,mergeStateStatus,statusCheckRollup` til begge CI-sjekkene er ferdige.
  - Dersom en sjekk feiler: hent feildetaljer (f.eks. via `gh run view --log-failed` eller `gh api repos/<owner>/<repo>/check-runs/<job_id>/annotations`), rett årsaken i samme branch, commit og push på nytt — og fortsett overvåkingen.
  - Dersom en job henger urimelig lenge (f.eks. treg/låst runner): avbryt og kjør kun den aktuelle jobben på nytt.
  - Dersom `mergeStateStatus` blir `DIRTY` (konflikt mot `main`): hent `origin/main`, merge/løs konflikten ryddig, push og overvåk ny CI-kjøring.
  - Hold `e2e/`-regelen (seksjon 1): be alltid om tillatelse før endringer i `e2e/` dersom brukeren ikke allerede har godkjent det for oppgaven.
  - Når PR-en er merget, oppdater lokal `main` (`git checkout main && git pull --ff-only origin main`).
- **Påkrevde CI-sjekker (uten krav til manuell godkjenning):**
  - `Lint, Typecheck, Tests & Build`
  - `E2E Smoke Tests (Playwright)`
  - Begge kjøres automatisk via `.github/workflows/ci.yml` på PR og push til `main`. PR-er som kun endrer `docs/`, `backlog/` eller rot-`*.md` hopper automatisk over tung bygg/test/E2E (~5–10 s) og utløser ikke ny Cloud Run-deploy.
- **Ruleset:** `Protect main` hindrer sletting/force-push, krever PR (`required_approving_review_count: 0`) og krever at begge CI-sjekkene er grønne før merge.

## 3. Spec-first, oppgavestyring og oppdaterte prosjektfiler
- Ingen feature skal kodes før den har en oppdatert spesifikasjon i `docs/specs/` og en tilhørende oppgave i `backlog/tasks/`.
- **Hold alltid prosjektfilene oppdatert** underveis (`AGENTS.md`, `README.md`, `docs/`, `backlog/tasks/`), slik at nye agenter og økter alltid har oppdatert kontekst på tvers av prosjekter og samtaler.
- **Oppdater oppgave og dokumentasjon i samme PR:** Før PR-en opprettes skal tilhørende oppgave i `backlog/tasks/` være oppdatert med `status: Done` og avhukede akseptansekriterier (`[x]`), og eventuelle endringer i arkitektur, konfigurasjon eller brukerflyt skal være oppdatert i `docs/`/`README.md` i samme PR.
- Små, sporbare leveranser: én datakilde eller funksjon per feature-oppgave.

## 4. Testkrav
- Alle nye moduler, API-ruter og datatransformasjoner skal ha **enhetstester** (Vitest) og der det er relevant **integrasjonstester** (Vitest med mockede eksterne API-er).
- Playwright E2E-tester (når godkjent av bruker) skal mocke alle eksterne API-er, kartfliser og bildeendepunkter deterministisk og bruke presise locators (`{ exact: true }` ved behov) for å unngå strict-mode-kollisjoner (f.eks. `Rv 5` mot `Rv 55`).
- Testbrukere skal **kun** eksistere i isolert dev/test-miljø (Firebase Auth Emulator + lokal `postgis/postgis`-container i CI eller Neon dev branch), aldri i produksjon (håndhevet av guardrails i `scripts/seed-test-users.ts`).
- Før en oppgave regnes som ferdig skal `npm run lint`, `npm run typecheck`, `npm run test` og `npm run build` kjøre grønt.

## 5. Gratis-først (hobbybudsjett)
- Prosjektet skal i størst mulig grad holde seg innenfor gratisnivåer:
  - **Hosting:** Google Cloud Run (Docker) + GitHub Actions
  - **Auth (fase 2):** Firebase Authentication (Spark free tier, Google Sign-In i prod + Auth Emulator i dev/CI)
  - **Database (fase 2):** Neon PostgreSQL + PostGIS med Drizzle ORM (free tier, branching for dev/test; lokal `postgis/postgis`-container i CI)
  - **Objektlagring (fase 3):** Cloudflare R2 (free tier, 0 kr egress for timelapse)
  - **Eksterne API-er:** Kartverket, NVE, **Varsom Avalanche Forecast API v6.3.2** (standardregion **Indre Sogn**, `RegionId = 3029`, Type A, NLOD / CC BY 3.0) og **Regobs API v5** (`POST https://api.regobs.no/v5/Search`, snø `SelectedGeoHazards: [10]`, nøkkelfritt for lesing under NLOD / CC BY 4.0), MET Norway/Frost, Statens vegvesen (**OGC API Features** på `https://ogckart-sn1.atlas.vegvesen.no/ogc/features/v1`, nøkkelfritt under NLOD for `datex_3_1:CctvSimple_v2` og `datex_3_1:WeatherSimple_v2`; eldre `webkamera.atlas.vegvesen.no` er lagt ned og rå DATEX II XML krever registrering), samt kuraterte lokale webkameraer (Sogndal Skisenter / Norway Live, Sogn Skisenter, Turtagrø Hotel)
- Unngå å innføre betalte tjenester (som Cloud SQL) uten å avklare med brukeren først.

## 6. God skikk mot eksterne API-er og hemmeligheter
- Bruk alltid server-side proxy/API-lag i Next.js med caching (`Cache-Control` / in-memory cache) for JSON-API-er og dynamiske WMS/export-tjenester (f.eks. `/api/tiles/nve-runout`), slik at nettleseren ikke hamrer mot offentlige API-er.
- **Unntak for statiske, ferdigcachede WMTS-fliser:** Kartverket og NVE `Bratthet_2024` hentes direkte i nettleseren for å spare Cloud Run-trafikk på gratisnivået.
- **Unntak for lokale webkameraer (v1):** Kuraterte lokale kamerabilder (`src/config/local-cameras.ts`) lastes direkte i nettleser (`<img>` med `object-contain`, `referrerPolicy="no-referrer"` og tydelig attribusjon/kildelenke) uten server-side bildeproxy, for 0 kr båndbredde og for å unngå uautorisert redistribusjon. Bruk `embedAllowed: false` eller automatisk `onError`-fallback til `"link-only"` ved behov.
- **Stillbilder & origin-allowlist (Statens vegvesen):** Begrens eksterne paginerings- og bilde-URL-er med eksplisitt origin-allowlist (`https://ogckart-sn1.atlas.vegvesen.no` for OGC `next`-lenker og `https://kamera.atlas.vegvesen.no/api/images/{cameraId}` for vegkamera-stillbilder). Stillbilder fra Statens vegvesen leverer ikke `ETag`/`Last-Modified`, og lastes derfor direkte i nettleser (`referrerPolicy="no-referrer"`) med monotont `?cacheBuster=` (`Math.max(Date.now(), prev + 1)`) ved manuell oppdatering for 0 kr bilde-egress over Cloud Run.
- **Varsom & Regobs (datakontrakt, tidssone, bilder & kreditering):** Varsom v6.3.2 leverer `DangerLevel` som streng på rotnivå (`"0"`–`"5"`) og tall i `AvalancheProblems`, naive `Europe/Oslo`-tidspunkter (`ValidFrom`/`ValidTo` må vurderes i `Europe/Oslo`, ikke UTC), tendensvarsler (`IsTendency: true`) med `AvalancheProblems: null`/`AvalancheAdvices: null`, og NVE-feltet `TriggerSenitivityPropagationDestuctiveSizeText` (med kjent skrivefeil i API-et). Vis alltid Varsom-kreditering og ansvarsfraskrivelse. Regobs v5 krever kreditering av både `Regobs.no` og observatør (`NickName`, evt. gruppe/fotograf/copyright); godta kun `https://`-bilde-URL-er og last dem direkte i nettleser (`referrerPolicy="no-referrer"`). Cache ufiltrert datasett per `days`-vindu (7 min TTL) på server slik at kategoribytte bruker varm cache (Varsom: 20 min TTL).
- Send alltid en beskrivende `User-Agent`-header til **MET Norway / Yr** (påkrevd i deres vilkår), **Statens vegvesen** og andre offentlige API-er. `MET_USER_AGENT` krever ingen registrering og har trygg innebygd fallback (`playground-sogn/0.1 (https://github.com/ekorra/playground_sogn)`).
- Legg aldri API-nøkler (f.eks. Frost `clientId`, Firebase admin credentials) i klientkode, Git eller plain GitHub Actions Variables. Produksjonshemmeligheter (som `FROST_CLIENT_ID`) lagres som **GitHub Actions Repository Secrets** og sendes til Cloud Run via `env_vars` i `.github/workflows/deploy-cloud-run.yml`.
- Alle datakilder i fase 1 utenom MET Frost (`FROST_CLIENT_ID`, gratis fra `frost.met.no`) er åpne uten API-nøkkel.

## 7. Antigravity remote VM (kjente begrensninger)
- **`registry.npmjs.org`:** Remote VM har som standard ikke nettverkstilgang til `registry.npmjs.org`. `npm install` og generering av `package-lock.json` (sporet i `backlog/tasks/task-010 - chore-package-lock-og-npm-cache-i-ci.md`) må derfor kjøres lokalt (eller med eksplisitt nettverkstilgang), og lint/typecheck/test/build verifiseres via GitHub Actions CI.
- **Backlog.md web-UI:** `backlog.md`-CLI-en er ikke installert i remote VM, og en `localhost`-server der er ikke tilgjengelig fra brukerens nettleser. For redigerbar tavle kjøres `npx backlog.md browser` lokalt (port `6420`, konfigurert i `backlog/config.yml`).
- **Offline verifisering & CI-logger:** Ren TypeScript-logikk og syntaks kan sjekkes lokalt med Node 22 (`node --experimental-strip-types`) og global Prettier før push. Dersom `gh run view --log-failed` feiler fordi `results-receiver.actions.githubusercontent.com` ikke er nåbar fra remote VM, hent feildetaljer (inkl. Playwright-feil) via `gh api repos/ekorra/playground_sogn/check-runs/<job-id>/annotations`.

## 8. Kartkonvensjoner (`SogndalMap`, MapLibre v5 & Tailwind v4)
- **DOM-markører (`maplibregl.Marker`) + Tailwind v4:** Legg **aldri** Tailwind v4 transform-klasser (`scale-*`, `rotate-*`, `translate-*`, f.eks. `hover:scale-105`) direkte på rotelementet som sendes til `new maplibregl.Marker({ element })`. MapLibre posisjonerer rotelementet med inline `style.transform = "translate(-50%, -50%) translate(Xpx, Ypx)"`, mens Tailwind v4s frittstående `scale`-egenskap multipliserer translasjonen og flytter markøren bort fra pekeren ved hover (som ødelegger klikk for både brukere og Playwright). MapLibre overskriver også `aria-label` på rotelementet med `"Map marker"`. Pakk alltid interaktive knapper inn i en ren ytre `<div>`-wrapper (`new maplibregl.Marker({ element: wrapper })`), legg styling/hover/`aria-label` på selve `<button>` (gjerne med `block`), og stopp propagering på `pointerdown`/`mousedown`/`click`.
- **Klikk-prioritet i `SogndalMap` (`handleMapClick`):** Felles klikkhåndterer følger fast rekkefølge: (1) undertrykte orbit-drag (`suppressNextMapClickRef`), (2) klikk utenfor kart-canvas (`target !== map.getCanvas()`, f.eks. DOM-markører), (3) vektor-/symbollag i `INTERACTIVE_MARKER_LAYER_IDS` (Regobs, Vegvesen/lokale kameraer, vegvær) via `queryRenderedFeatures`, (4) punkt-snødybde (`/api/snow/point`) når NVE seNorge snøkart er aktivt, (5) ellers punkt-værvarsel (`/api/weather`).
- **Lazy loading & detaljpaneler:** Alle datalag utenom grunnkart starter **avslått som standard**, og kun **ett** nedre detaljpanel vises om gangen (`RegobsDetailPanel`, `WeatherDetailPanel`, `VegvesenWeatherDetailPanel` eller `SnowPointDetailPanel`).
- **Ren rasterstil uten `glyphs`, lagrekkefølge & unike knappetekster:** Legg kun til MapLibre `symbol`-lag med `text-field` (f.eks. clustertall) når `Boolean(map.getStyle()?.glyphs)`, og sikre canvas-genererte ikoner (`map.addImage`) med `try/catch` og sirkel-fallback. Bruk `getFirstPointOverlayLayerId` i `SogndalMap` for å holde punktlag over raster-overlegg (KAST, bratthet, seNorge). Nye kontrollpaneler skal bruke unike knappetekster (f.eks. `Vis kameraer` / `Vis målestasjoner`, ikke `Vis liste` som testes i `e2e/tests/avalanche.spec.ts`).
- **3D-terreng (`Terrain3DControls` & Terrarium DEM):** `Terrain3DControls` ligger i **nedre venstre** stabel rett over `MapLegend` (`z-20`, `items-start`), ikke under høyrestabelen (`z-10`), slik at `3D`-knappen alltid er klikkbar på desktop (`1280×800`). Bruk separate `raster-dem`-kilder (`terrain-dem-source` og `terrain-hillshade-source`), hold `keyboard: false` på MapLibre-instansen (`src/lib/map/keyboard-3d.ts` styrer tastatur), og la `Escape` alltid propagere videre så `CameraModal` lukkes. I E2E-tester må Terrarium-mock bruke gyldig `0 m` PNG (`rgb(128, 0, 0)`), ikke gjennomsiktig `rgb(0,0,0)` (`-32 768 m`).
- **MapLibre v5 GeoJSON-lag & typer:** MapLibre v5 serialiserer nestede objekter/arrayer i GeoJSON `feature.properties` ved klikk; slå alltid opp fullt typet objekt fra React-state/ref via primitiv ID (`regId`) i stedet for å lese nestede felt fra `e.features[0].properties`. `GeoJSONSource.getClusterExpansionZoom(clusterId)` returnerer `Promise<number>` (ikke callback). Ikke importer `@types/geojson` eller `geojson` direkte (ikke i `package.json`); bruk `Parameters<maplibregl.GeoJSONSource["setData"]>[0]` for typesikker `setData`.

## 9. Versjonssporing og deploy-verifisering
- **`GET /api/health` & header-badge:** [`src/lib/version.ts`](src/lib/version.ts) eksponerer `version` (fra `package.json`), `commitSha`/`shortSha` (`APP_COMMIT_SHA` / `NEXT_PUBLIC_APP_COMMIT_SHA` / `GITHUB_SHA`) og Cloud Run `revision` (`K_REVISION`). `APP_COMMIT_SHA` settes via `env_vars` i `.github/workflows/deploy-cloud-run.yml`, og headeren ved siden av *Playground Sogn* viser diskret `v<version> · <shortSha>` (med full SHA/revisjon i tooltip).
- **Test-isolasjon i CI:** GitHub Actions setter `GITHUB_SHA` automatisk; tester som verifiserer standard/`null`-tilstand i `getBuildInfo` eller `/api/health` må tømme og gjenopprette `APP_COMMIT_SHA`, `NEXT_PUBLIC_APP_COMMIT_SHA`, `GITHUB_SHA` og `K_REVISION`.
