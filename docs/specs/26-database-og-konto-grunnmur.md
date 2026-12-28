# Spec 26: Database- og kontogrunnmur for produksjon (Steg 1, Fase 2)

**Status:** Implementeres i `task-062`  
**Fase:** 2 (Database, konto & synkronisering)  
**Backlog:** `task-062` (grunnmur), oppfølging: `task-044` (Varsom/L2 DB-cache), `task-042` (kartpreferanser), `task-011` (favoritter PostGIS), `task-063` (skiruter PostGIS)  
**Bygger på:** Spec 06 (`task-007`), Spec 19 (`AboutDialog`), Spec 23 (`?labs=<id>` feature switch)

## Mål
Gjøre den eksisterende database- og Firebase Auth-grunnmuren fra `task-007` produksjonsklar og trygg å koble til **Neon PostgreSQL + PostGIS** og **Firebase Authentication** — uten at innloggings-UI eller unødvendig DB-trafikk aktiveres for vanlige brukere før synkroniseringen er testet ferdig:

1. **Robust Neon PostgreSQL-tilkobling:** støtte både pooled (`DATABASE_URL`) og direkte (`DATABASE_URL_DIRECT`) tilkoblingsstreng, trygge pool-timeouts (`connectionTimeoutMillis`, `idleTimeoutMillis`, `allowExitOnIdle`) og feilhåndtering (`pool.on("error")`) slik at en droppet idle-tilkobling fra Neon scale-to-zero aldri krasjer Cloud Run-prosessen.
2. **Runtime Firebase-konfigurasjon:** lese offentlig web-config (`FIREBASE_WEB_API_KEY`, `FIREBASE_WEB_AUTH_DOMAIN`, `FIREBASE_WEB_PROJECT_ID` med fallback til `NEXT_PUBLIC_FIREBASE_*`) på serveren i `src/app/page.tsx` slik at samme Docker-image fungerer på tvers av miljøer uten build-time baking i `Dockerfile`.
3. **Feature switch (`?labs=konto`):** skjule kontoknapp og innloggingskall bak `FEATURES.konto` (`released: false`), samtidig som Auth Emulator i dev/CI alltid viser konto-UI på `/` uten `?labs=konto` (bevarer eksisterende `e2e/tests/auth.spec.ts`).
4. **Felles `AuthProvider` / `useAuth()`:** samle `onAuthStateChanged`, ID-tokenhenting og brukerprofil på ett sted, slik at kommende synkronisering av preferanser (`task-042`), favoritter (`task-011`) og ruter (`task-063`) kan gjenbruke samme auth-tilstand.
5. **Konto- og datasletting (GDPR):** tilby `DELETE /api/account` som sletter brukeren (og fremtidige kaskaderte brukertabeller) basert på verifisert Firebase ID-token, samt to-stegs bekreftelse i `AuthStatus` og personverntekst i `AboutDialog`.
6. **Sikker utrulling og overvåking:** kjøre `npm run db:migrate` betinget i `.github/workflows/deploy-cloud-run.yml` før ny Cloud Run-revisjon rulles ut, og eksponere ikke-sensitive `databaseConfigured` / `authConfigured`-flagg i `GET /api/health` uten å vekke Neon.

## Datamodell og tilkobling
- **Pool-konfigurasjon (`src/db/config.ts`):**
  - `DB_POOL_MAX = 5` (migreringspool bruker `max: 1`)
  - `DB_CONNECTION_TIMEOUT_MS = 10_000` (tåler Neon wakeup fra scale-to-zero)
  - `DB_IDLE_TIMEOUT_MS = 30_000`
  - `allowExitOnIdle: true`
  - Tvinger **ikke** `ssl` hardkodet — `pg` respekterer `?sslmode=require` i Neon-URL og vanlig TCP i lokal PostGIS CI.
- **Pooled vs. direct:**
  - App-runtime (`src/db/index.ts`) bruker `DATABASE_URL` (Neon `-pooler`).
  - Migreringer (`src/db/migrate.ts`) foretrekker `DATABASE_URL_DIRECT` og faller tilbake til `DATABASE_URL` (brukt i CI og lokalt).
- **Brukersletting (`src/db/users.ts`):**
  - `deleteUserByFirebaseUid(db, firebaseUid)` sletter raden i `users` og returnerer om raden fantes (`boolean`). Fremtidige brukertabeller bruker `ON DELETE CASCADE` mot `users.id`.

## Firebase runtime-config og feature switch
- **Konfigurasjonsleser (`src/lib/firebase/config.ts`):**
  - `readServerFirebaseClientConfig(env)` returnerer `{ apiKey, authDomain, projectId, emulatorHost }`.
  - Prioritet: `FIREBASE_WEB_*` → `NEXT_PUBLIC_FIREBASE_*` (og `FIREBASE_PROJECT_ID` som siste fallback for `projectId`).
  - Når `APP_ENV === "production"`, tvinges `emulatorHost` alltid til `null` (emulator kan aldri lekke inn i produksjon).
  - `isFirebaseConfigReady(config)` er `true` kun når både `apiKey` og `projectId` er satt, eller når `emulatorHost` er aktiv.
- **Synlighet (`shouldShowAccountUi`):**
  - `false` hvis `!configured`.
  - Ellers `emulatorEnabled || featureEnabled`.
- **Feature switch (`src/config/features.ts`):**
  - `FeatureId = "ruter" | "konto"`.
  - `konto: { id: "konto", released: false }`.
  - Slås på med `?labs=konto` og av med `?labs=-konto`.
  - Når `konto` ikke er slått på (og emulator ikke er aktiv), registrerer **ikke** `AuthProvider` `onAuthStateChanged` og gjør ingen kall mot Firebase eller `/api/auth/me`.
- **Mobil/iOS fallback (`src/lib/firebase/client.ts`):**
  - `signInWithGoogle()` bruker `signInWithPopup`, men faller automatisk tilbake til `signInWithRedirect` ved `auth/popup-blocked` eller `auth/operation-not-supported-in-this-environment`.
  - `consumePendingRedirectSignIn()` leser `getRedirectResult(auth)` trygt når konto-UI er synlig.

## API-kontrakter
- **`GET /api/health`:**
  - Eksisterende felt beholdes uendret.
  - Legger til `databaseConfigured: boolean` og `authConfigured: boolean` (rene env-sjekker — kjører ingen SQL-spørring og vekker ikke Neon).
  - `Cache-Control: no-store`.
- **`GET /api/auth/me`:**
  - Som i Spec 06, men `upsertUser` pakkes i `try/catch`. Uventede DB-feil logges strukturert via `logUpstreamError({ route: "/api/auth/me", upstream: "postgres", ... })` uten PII og returnerer `503 { error: "database_unavailable" }` med `Cache-Control: no-store`.
- **`DELETE /api/account`:**
  - Krever `Authorization: Bearer <idToken>`.
  - `401 { error: "unauthorized" }` ved manglende/ugyldig token.
  - `503 { error: "auth_not_configured" }` hvis Firebase Admin ikke er konfigurert.
  - `503 { error: "database_not_configured" }` hvis `DATABASE_URL` mangler.
  - `503 { error: "database_unavailable" }` ved uventet DB-feil (logges uten PII via `logUpstreamError`).
  - `200 { deleted: true, existed: boolean }` ved vellykket sletting (idempotent).
  - Alle svar bruker `Cache-Control: no-store`.

## Deploy og verifisering (`.github/workflows/deploy-cloud-run.yml`)
- Før `Deploy to Cloud Run from source` sjekker et eget steg (`check-db`) om `DATABASE_URL_DIRECT` eller `DATABASE_URL` er satt via steg-`env:` (ikke `secrets.*` i `if:`). Hvis satt, installeres avhengigheter og `npm run db:migrate` kjøres før ny revisjon rulles ut.
- `env_vars` til Cloud Run inkluderer:
  - `APP_ENV=production`
  - `FROST_CLIENT_ID`
  - `DATABASE_URL`
  - `FIREBASE_PROJECT_ID`
  - `FIREBASE_WEB_API_KEY`
  - `FIREBASE_WEB_AUTH_DOMAIN`
  - `FIREBASE_WEB_PROJECT_ID`
  - `APP_COMMIT_SHA`
- Post-deploy smoke-sjekk logger også `db=<bool> auth=<bool>` fra `/api/health`.

## UI og personvern
- **`ThemeNav` og `MobileShell`:** styrer synlighet med `useAuth().visible`, og beholder eksakt knappenavn `Logg inn`.
- **`AuthStatus`:** konsumerer `useAuth()`, beholder eksisterende `data-testid`-er og tekster (`Synkronisert med database`, `Logg inn med Google`, `Testinnlogging (Emulator)`, `Logg ut`), viser merket **«Under testing»** når `?labs=konto` brukes i prod, og tilbyr to-stegs inline sletting (**«Slett lagrede data»** → **«Bekreft sletting»** / **«Avbryt»**, uten `window.confirm`).
- **`AboutDialog`:** legger til kort seksjon **«Personvern og lagring»** som skiller mellom lokal lagring uten innlogging og kontolagring ved innlogging med sletteadgang.

## Avgrensning og neste steg
- Denne oppgaven legger **ikke** til nye tabeller utover eksisterende `users` (`drizzle/0000_init_postgis_users.sql`).
- Sekvensiell plan videre:
  1. `task-044`: Felles L2 DB-cache (`api_cache` / `varsom_forecasts`) + teste GitHub Actions cron for NVE-henting.
  2. `task-042`: Synkronisering av kartpreferanser (`user_preferences`).
  3. `task-011`: Synkronisering av favorittsteder (`favorite_locations`, PostGIS `Point`).
  4. `task-063`: Synkronisering av skiruter (`user_routes`, PostGIS `LineString`).

## Testkrav
- Enhetstester: `tests/unit/db-config.test.ts`, `tests/unit/firebase-config.test.ts`, utvidet `tests/unit/features.test.ts`, oppdatert `tests/unit/themes.test.ts`.
- Integrasjonstester: `tests/integration/account-delete.test.ts`, utvidet `tests/integration/auth-me.test.ts`, utvidet `tests/integration/health.test.ts`.
- Eksisterende `e2e/tests/auth.spec.ts` og øvrige E2E-tester kjører uendret og grønt i CI.
