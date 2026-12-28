# Spec 06: Autentisering, testbrukere og database-grunnmur (Fase 2)

**Status:** Partially Implemented (`task-007` Done, `task-062` i arbeid, `task-011` To Do)  
**Fase:** 2  
**Backlog:** `task-007` (grunnmur), `task-062` (prod-herding og `?labs=konto`), `task-011` (favorittsteder med PostGIS), `task-063` (skiruter med PostGIS)  
**Videreført i:** [Spec 26](26-database-og-konto-grunnmur.md) og [Oppsettguide for Neon & Firebase](../database-oppsett.md)

## Mål
Etablere en sikker, gratis-først grunnmur for brukerkontoer og geografisk database:
1. **Innlogging med Google** (klargjort for å utvides med Apple/andre senere) via Firebase Authentication.
2. **Server-side verifisering** av Firebase ID-token (`Authorization: Bearer <token>`) i Next.js API-ruter, slik at samme auth-modell kan gjenbrukes direkte fra Android / Pixel Watch i Fase 4.
3. **PostgreSQL + PostGIS** med Drizzle ORM for skjema og migreringer (`users`-tabell og `postgis`-extension).
4. **Deterministiske, isolerte testbrukere** via Firebase Auth Emulator (e-post/passord i dev/test) + lokal PostGIS i CI, uten at testbrukere noen gang berører produksjon.

*(Brukerfunksjonen «Favorittsteder i kartet» er splittet ut i `task-011` slik at `task-007` holder seg til ren auth- og DB-grunnmur.)*

## Valgt løsning (gratis-først)
- **Firebase Authentication** (Spark gratisnivå, ~50K MAU, settes ikke på pause, best støtte for Android/Pixel Watch).
  - **Produksjon:** Google Sign-In (`GoogleAuthProvider`, med automatisk fallback til `signInWithRedirect` på mobil), skjult bak `?labs=konto` til synkronisering er testet ferdig (Spec 26). Enkelt å utvide med Apple (`OAuthProvider('apple.com')`) senere.
  - **Lokal dev / CI:** **Firebase Auth Emulator** (`FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`) med deterministiske testbrukere (e-post/passord).
- **Neon PostgreSQL + PostGIS** (gratisnivå, skalerer til 0, database branching for dev/staging/prod). Bruker pooled `DATABASE_URL` i app-runtime og direkte `DATABASE_URL_DIRECT` til migreringer.
- **Drizzle ORM** (`drizzle-orm` + `pg` + `drizzle-kit`) for typesikre spørringer og versjonerte SQL-migreringer (`src/db/schema.ts`, `drizzle/`).
- **CI-database:** `postgis/postgis` service-container i GitHub Actions slik at PR-tester er 100 % deterministiske, uten eksterne nettverkskall eller delte DB-secrets mellom PR-er.

## Arkitektur og API-kontrakter
- **Klient-auth:** `src/lib/firebase/client.ts` + `src/lib/firebase/config.ts` leser runtime-config (`FIREBASE_WEB_*` med fallback til `NEXT_PUBLIC_FIREBASE_*`) injisert fra `src/app/page.tsx` via `AuthProvider`, og kobler automatisk til Auth Emulator når `FIREBASE_AUTH_EMULATOR_HOST` / `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST` er satt (utenfor produksjon).
- **Server-side verifisering:** `src/lib/auth/verify-token.ts` bruker `firebase-admin/auth` til å verifisere `Authorization: Bearer <idToken>`. På Cloud Run brukes Application Default Credentials automatisk (ingen service account-nøkkelfil i Git).
- **Brukersynk (`users`-tabell):**
  - Kolonner: `id` (`uuid`, PK), `firebase_uid` (`text`, unique, not null), `email` (`text`), `display_name` (`text`), `avatar_url` (`text`), `created_at` (`timestamptz`), `updated_at` (`timestamptz`).
  - Idempotent upsert ved første/senere verifiserte kall til beskyttede endepunkter.
- **API-endepunkter:**
  - `GET /api/auth/me`
    - Krever `Authorization: Bearer <idToken>`.
    - Returnerer `401 Unauthorized` med `{ error: "unauthorized" }` hvis token mangler, er ugyldig eller utløpt.
    - Returnerer `200 OK` med `{ user: { id, firebaseUid, email, displayName, avatarUrl } }` etter upsert i `users`.
    - Returnerer `503 Service Unavailable` (`database_not_configured` / `database_unavailable` / `auth_not_configured`) hvis database eller auth ikke er tilgjengelig.
  - `DELETE /api/account` (Spec 26)
    - Krever `Authorization: Bearer <idToken>`.
    - Sletter brukeren (og kaskaderte rader) i `users` og returnerer `200 OK` med `{ deleted: true, existed }`.
- **UI (minimal grunnmur):**
  - Felles `AuthProvider` / `useAuth()` + innloggingskomponent (`AuthStatus`) som viser innlogget bruker (navn/e-post), «Logg ut» og «Slett lagrede data», eller «Logg inn med Google» (samt test-innlogging når Auth Emulator er aktiv).
  - Henter `/api/auth/me` med Bearer-token og viser bekreftet brukerprofil fra serveren. Skjules i produksjon med mindre `?labs=konto` er aktivert.

## Testbrukere og sikkerhetsguardrails
- Seed-script (`npm run db:seed:test-users` / `scripts/seed-test-users.ts`) oppretter deterministiske testbrukere (f.eks. `test-skier@example.test`) i Firebase Auth Emulator og tilhørende rader i `users`.
- **Harde guardrails i seed-scriptet (kaster feil og avbryter umiddelbart hvis brutt):**
  1. `APP_ENV === "production"` eller `NODE_ENV === "production"` er forbudt.
  2. `FIREBASE_AUTH_EMULATOR_HOST` **må** være satt og peke på localhost/127.0.0.1.
  3. `DATABASE_URL` **må** peke på lokal/test-database (ikke produksjons-URL).
- Ingen testpassord eller secrets committes i Git (konfigureres via `.env.example` / env vars).

## Akseptansekriterier (`task-007`)
- [x] Spec 06 oppdatert med konkrete API-kontrakter, DB-skjema og guardrails
- [x] Drizzle ORM + PostGIS-migrering (`postgis`-extension + `users`-tabell) på plass og verifisert
- [x] Server-side JWT-verifisering (`firebase-admin`) og `GET /api/auth/me` implementert
- [x] Isolert seed-script for testbrukere med harde prod-guardrails
- [x] Enkel innloggingskomponent i UI (Google Sign-In + emulator-støtte)
- [x] Enhets- og integrasjonstester (Vitest) dekker JWT-verifisering, `/api/auth/me` (401/200/503) og seed-guardrails
- [x] E2E-test i `e2e/` og CI-oppsett med PostGIS-container verifisert
