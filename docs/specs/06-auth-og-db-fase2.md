# Spec 06: Autentisering, testbrukere og database-grunnmur (Fase 2)

**Status:** Partially Implemented (`task-007` Done, `task-011` To Do)  
**Fase:** 2  
**Backlog:** `task-007` (grunnmur), `task-011` (favorittsteder med PostGIS)

## Mål
Etablere en sikker, gratis-først grunnmur for brukerkontoer og geografisk database:
1. **Innlogging med Google** (klargjort for å utvides med Apple/andre senere) via Firebase Authentication.
2. **Server-side verifisering** av Firebase ID-token (`Authorization: Bearer <token>`) i Next.js API-ruter, slik at samme auth-modell kan gjenbrukes direkte fra Android / Pixel Watch i Fase 4.
3. **PostgreSQL + PostGIS** med Drizzle ORM for skjema og migreringer (`users`-tabell og `postgis`-extension).
4. **Deterministiske, isolerte testbrukere** via Firebase Auth Emulator (e-post/passord i dev/test) + lokal PostGIS i CI, uten at testbrukere noen gang berører produksjon.

*(Brukerfunksjonen «Favorittsteder i kartet» er splittet ut i `task-011` slik at `task-007` holder seg til ren auth- og DB-grunnmur.)*

## Valgt løsning (gratis-først)
- **Firebase Authentication** (Spark gratisnivå, ~50K MAU, settes ikke på pause, best støtte for Android/Pixel Watch).
  - **Produksjon:** Google Sign-In (`GoogleAuthProvider`), enkelt å utvide med Apple (`OAuthProvider('apple.com')`) senere.
  - **Lokal dev / CI:** **Firebase Auth Emulator** (`FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`) med deterministiske testbrukere (e-post/passord).
- **Neon PostgreSQL + PostGIS** (gratisnivå, skalerer til 0, database branching for dev/staging/prod).
- **Drizzle ORM** (`drizzle-orm` + `pg` + `drizzle-kit`) for typesikre spørringer og versjonerte SQL-migreringer (`src/db/schema.ts`, `drizzle/`).
- **CI-database:** `postgis/postgis` service-container i GitHub Actions slik at PR-tester er 100 % deterministiske, uten eksterne nettverkskall eller delte DB-secrets mellom PR-er.

## Arkitektur og API-kontrakter
- **Klient-auth:** `src/lib/firebase/client.ts` initialiserer Firebase Client SDK kun når offentlig config (`NEXT_PUBLIC_FIREBASE_*`) er satt, og kobler automatisk til Auth Emulator når `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST` er konfigurert.
- **Server-side verifisering:** `src/lib/auth/verify-token.ts` bruker `firebase-admin/auth` til å verifisere `Authorization: Bearer <idToken>`. På Cloud Run brukes Application Default Credentials automatisk (ingen service account-nøkkelfil i Git).
- **Brukersynk (`users`-tabell):**
  - Kolonner: `id` (`uuid`, PK), `firebase_uid` (`text`, unique, not null), `email` (`text`), `display_name` (`text`), `avatar_url` (`text`), `created_at` (`timestamptz`), `updated_at` (`timestamptz`).
  - Idempotent upsert ved første/senere verifiserte kall til beskyttede endepunkter.
- **API-endepunkter:**
  - `GET /api/auth/me`
    - Krever `Authorization: Bearer <idToken>`.
    - Returnerer `401 Unauthorized` med `{ error: "unauthorized" }` hvis token mangler, er ugyldig eller utløpt.
    - Returnerer `200 OK` med `{ user: { id, firebaseUid, email, displayName, avatarUrl } }` etter upsert i `users`.
    - Returnerer `503 Service Unavailable` hvis database eller auth ikke er konfigurert.
- **UI (mininal grunnmur):**
  - Kompakt innloggingskomponent (`AuthStatus`) på forsiden som viser innlogget bruker (navn/e-post) og «Logg ut», eller «Logg inn med Google» (samt test-innlogging når Auth Emulator er aktiv).
  - Henter `/api/auth/me` med Bearer-token og viser bekreftet brukerprofil fra serveren.

## Testbrukere og sikkerhetsguardrails
- Seed-script (`npm run db:seed:test-users` / `scripts/seed-test-users.ts`) oppretter deterministiske testbrukere (f.eks. `test-skier@example.test`) i Firebase Auth Emulator og tilhørende rader i `users`.
- **Harde guardrails i seed-scriptet (kaster feil og avbryter umiddelbart hvis brutt):**
  1. `APP_ENV === "production"` eller `NODE_ENV === "production"` er forbudt.
  2. `FIREBASE_AUTH_EMULATOR_HOST` **må** være satt og peke på localhost/127.0.0.1.
  3. `DATABASE_URL` **må** peke på lokal/test-database (ikke produksjons-URL).
- Ingen testpassord eller secrets committes i Git (konfigureres via `.env.example` / env vars).

## Akseptansekriterier (`task-007`)
- [x] Spec 06 oppdatert med konkrete API-kontrakter, DB-skjema og guardrails
- [ ] Drizzle ORM + PostGIS-migrering (`postgis`-extension + `users`-tabell) på plass og verifisert
- [ ] Server-side JWT-verifisering (`firebase-admin`) og `GET /api/auth/me` implementert
- [ ] Isolert seed-script for testbrukere med harde prod-guardrails
- [ ] Enkel innloggingskomponent i UI (Google Sign-In + emulator-støtte)
- [ ] Enhets- og integrasjonstester (Vitest) dekker JWT-verifisering, `/api/auth/me` (401/200/503) og seed-guardrails
- [ ] E2E-test i `e2e/` og CI-oppsett med PostGIS-container verifisert
