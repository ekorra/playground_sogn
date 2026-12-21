# AGENTS.md — Arbeidsregler for utvikling i `playground_sogn`

Denne filen beskriver reglene alle utviklingsagenter (og utviklere) skal følge i dette repoet.

## 1. Beskyttet E2E-mappe (`e2e/`)
- **`e2e/` er et beskyttet område.**
- Du har **ikke** lov til å opprette, endre eller slette filer i `e2e/` (inkl. `e2e/playwright.config.ts`) uten eksplisitt godkjenning fra brukeren først.
- Hvis en funksjonsendring påvirker eksisterende E2E-tester, skal du forklare hva som bør endres og be om tillatelse.

## 2. Git-flyt
- **Commit fortløpende** i små, logiske steg med tydelige commit-meldinger (Conventional Commits: `feat:`, `fix:`, `docs:`, `test:`, `chore:`, `ci:`).
- **Spør alltid brukeren før du kjører `git push`** til GitHub.

## 3. Spec-first og oppgavestyring (`Backlog.md`)
- Ingen feature skal kodes før den har en oppdatert spesifikasjon i `docs/specs/` og en tilhørende oppgave i `backlog/tasks/`.
- Hold status og akseptansekriterier oppdatert i `backlog/tasks/` underveis.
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
- Bruk alltid server-side proxy/API-lag i Next.js med caching (`Cache-Control` / in-memory cache) slik at nettleseren ikke hamrer mot offentlige API-er.
- Send alltid en beskrivende `User-Agent`-header til **MET Norway / Yr** (påkrevd i deres vilkår).
- Legg aldri API-nøkler (f.eks. Frost `clientId`, Firebase admin credentials) i klientkode eller Git.
