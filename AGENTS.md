# AGENTS.md — Arbeidsregler for utvikling i `playground_sogn`

Denne filen beskriver reglene alle utviklingsagenter (og utviklere) skal følge i dette repoet.

## 1. Beskyttet E2E-mappe (`e2e/`)
- **`e2e/` er et beskyttet område.**
- Du har **ikke** lov til å opprette, endre eller slette filer i `e2e/` (inkl. `e2e/playwright.config.ts`) uten eksplisitt godkjenning fra brukeren først.
- Hvis en funksjonsendring påvirker eksisterende E2E-tester, skal du forklare hva som bør endres og be om tillatelse.

## 2. Git-flyt (Branch + PR + Auto-merge)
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
  - Begge kjøres automatisk via `.github/workflows/ci.yml` på PR og push til `main`.
- **Ruleset:** `Protect main` hindrer sletting/force-push, krever PR (`required_approving_review_count: 0`) og krever at begge CI-sjekkene er grønne før merge.

## 3. Spec-first, oppgavestyring og oppdaterte prosjektfiler
- Ingen feature skal kodes før den har en oppdatert spesifikasjon i `docs/specs/` og en tilhørende oppgave i `backlog/tasks/`.
- **Hold alltid prosjektfilene oppdatert** underveis (`AGENTS.md`, `README.md`, `docs/`, `backlog/tasks/`), slik at nye agenter og økter alltid har oppdatert kontekst på tvers av prosjekter og samtaler.
- Små, sporbare leveranser: én datakilde eller funksjon per feature-oppgave.

## 4. Testkrav
- Alle nye moduler, API-ruter og datatransformasjoner skal ha **enhetstester** (Vitest) og der det er relevant **integrasjonstester** (Vitest med mockede eksterne API-er).
- Testbrukere skal **kun** eksistere i isolert dev/test-miljø (Firebase Auth Emulator / Neon test branch), aldri i produksjon.
- Før en oppgave regnes som ferdig skal `npm run lint`, `npm run typecheck`, `npm run test` og `npm run build` kjøre grønt.

## 5. Gratis-først (hobbybudsjett)
- Prosjektet skal i størst mulig grad holde seg innenfor gratisnivåer:
  - **Hosting:** Google Cloud Run (Docker) + GitHub Actions
  - **Auth (fase 2):** Firebase Authentication (Spark free tier + Emulator lokalt)
  - **Database (fase 2):** Neon PostgreSQL + PostGIS (free tier, branching for dev/test)
  - **Objektlagring (fase 3):** Cloudflare R2 (free tier, 0 kr egress for timelapse)
  - **Eksterne API-er:** Kartverket, NVE, Varsom/Regobs, MET Norway/Frost, Statens vegvesen
- Unngå å innføre betalte tjenester (som Cloud SQL) uten å avklare med brukeren først.

## 6. God skikk mot eksterne API-er
- Bruk alltid server-side proxy/API-lag i Next.js med caching (`Cache-Control` / in-memory cache) for JSON-API-er og dynamiske WMS/export-tjenester (f.eks. `/api/tiles/nve-runout`), slik at nettleseren ikke hamrer mot offentlige API-er.
- Unntak for ferdigcachede statiske **WMTS**-fliser (Kartverket og NVE `Bratthet_2024`): disse hentes direkte i nettleseren for å spare Cloud Run-trafikk på gratisnivået.
- Send alltid en beskrivende `User-Agent`-header til **MET Norway / Yr** (påkrevd i deres vilkår).
- Legg aldri API-nøkler (f.eks. Frost `clientId`, Firebase admin credentials) i klientkode eller Git.
