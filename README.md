# Playground Sogn — Ski-app for Sogndal

Kartbasert webapplikasjon (web og mobil med fire temaer: **Skred**, **Snø**, **Vær** og **Kamera**) for skikjøring i **Sogndal-området** med stedssøk (Kartverket Stedsnavn + lokale skisteder), felles 10-dagers dagvelger (`?dag=YYYY-MM-DD`), samlet punktkort (vær, snødybde og høydevurdert skredvarsel ved ett trykk i kartet), live «Min posisjon» i nettleser (kun etter trykk, uten lagring eller URL-sporing), 3D-terreng og PC-/berøringsnavigasjon, bratthetskart, utløpssoner for skred, snøkart fra NVE seNorge (snødybde, nysnø per døgn, avspilling og punkt-snødybde), værvarsel, live målestasjoner, tegning og deling av skiruter med høydeprofil og varsel om skredterreng (lagret i nettleseren), webkameraer og Varsom/Regobs-integrasjon.

## Teknologistack (gratis-først)
- **Web & API:** Next.js (App Router, TypeScript) + Tailwind CSS v4 (`Schibsted Grotesk`, egne `@theme`-tokens)
- **Kart:** MapLibre GL JS (Kartverket topokart + 3D-terreng og terrengskygge fra Kartverkets 1 m-modell via Mapterhorn + NVE bratthet, utløpssoner & seNorge snøkart)
- **Testing:** Vitest (unit + integration) og Playwright (`e2e/` – desktop `chromium`, mobil `Pixel 7` og WCAG 2.2 AA `@axe-core/playwright`)
- **Hosting & CI/CD:** Google Cloud Run (Docker) + GitHub Actions
- **Fase 2 (grunnmur):** Firebase Authentication (Google Sign-In + Auth Emulator) + Neon PostgreSQL/PostGIS med Drizzle ORM
- **Planlagt fase 3:** Cloudflare R2 + Cloud Scheduler (timelapse & snapshots)

## Skjermbilder (live produksjon)
Tatt fra live Cloud Run (`https://playground-sogn-ma4i6ivj4a-nw.a.run.app`, revisjon `playground-sogn-00032-g65`, commit `e00a300`). Alle 8 bilder ligger i [`docs/specs/assets/implemented/`](./docs/specs/assets/implemented/) (se også [Spec 12](./docs/specs/12-redesign-web-og-mobil.md#implementert-app-live-produksjon)).

| Web — Skred (`1440 × 900`) | Web — Punktkort (`1440 × 900`) |
| :--- | :--- |
| ![Skred på web](./docs/specs/assets/implemented/desktop-skred.png) | ![Samlet punktkort på web](./docs/specs/assets/implemented/desktop-punktkort.png) |

| Mobil — Skred (`390 × 844`) | Mobil — Punktkort (`390 × 844`) | Mobil — Kamera (`390 × 844`) |
| :--- | :--- | :--- |
| ![Skred på mobil](./docs/specs/assets/implemented/mobile-skred.png) | ![Samlet punktkort på mobil](./docs/specs/assets/implemented/mobile-punktkort.png) | ![Kamera på mobil](./docs/specs/assets/implemented/mobile-kamera.png) |

## Kom i gang lokalt

```bash
npm install
cp .env.example .env.local
npm run dev
```

Åpne `http://localhost:3000`.

### Nyttige kommandoer
| Kommando | Beskrivelse |
| :--- | :--- |
| `npm run dev` | Starter lokal utviklingsserver |
| `npm run build` | Bygger produksjonsversjon |
| `npm run lint` | Kjører ESLint |
| `npm run typecheck` | Kjører TypeScript-sjekk |
| `npm run test` | Kjører alle enhets- og integrasjonstester (Vitest) |
| `npm run test:e2e` | Kjører Playwright E2E-tester fra beskyttet `e2e/` |
| `npm run db:migrate` | Kjører Drizzle/PostGIS-migreringer mot `DATABASE_URL` |
| `npm run db:seed:test-users` | Seeder deterministiske testbrukere i Auth Emulator + lokal test-DB |
| `npx backlog.md browser` | Åpner redigerbar Backlog.md-tavle lokalt (port `6420`) |

## Dokumentasjon og oppgaver
- [AGENTS.md](./AGENTS.md) — Arbeidsregler (inkl. beskyttet `e2e/`, Git/PR-flyt og CI-krav)
- [docs/architecture.md](./docs/architecture.md) — Arkitektur og stack-valg
- [docs/testing-strategy.md](./docs/testing-strategy.md) — Teststrategi og testbrukere
- [docs/specs/](./docs/specs/) — Detaljerte feature-spesifikasjoner
- [backlog/](./backlog/) — Oppgaveliste i **Backlog.md**-format
- **`/roadmap` (offentlig veikart):** Statisk generert feature-tavle bygget fra opt-in YAML-frontmatter (`roadmap: true`, `roadmap_summary`) i `backlog/tasks/*.md` — se [Spec 17](./docs/specs/17-roadmap-feature-tavle.md). Tilgjengelig fra **Veikart**-lenken nederst i **Kartvalg**.

## Utviklingsflyt (PR & CI)
- `main` er beskyttet av GitHub Ruleset (**Protect main**): ingen direkte push, sletting eller force-push.
- Lag feature-branch → push → opprett PR → `gh pr merge --auto --squash`.
- Auto-merge skjer automatisk når `Lint, Typecheck, Tests & Build` og `E2E Smoke Tests (Playwright)` er grønne, og branchen slettes etter merge.
- Agenter skal automatisk overvåke PR-en til den er merget (rette CI-feil, kjøre om hengende runnere og løse merge-konflikter mot `main` — se [AGENTS.md](./AGENTS.md)).
- **Versjonssjekk i prod:** Se den diskrete `v<version> · <shortSha>`-taggen nederst i **Kartvalg** (med full SHA/Cloud Run-revisjon i tooltip) eller kall `GET /api/health`.
