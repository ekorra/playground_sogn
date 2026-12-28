---
id: task-062
title: Database- og kontogrunnmur for produksjon (Neon + Firebase bak ?labs=konto)
status: Done
priority: high
labels:
  - phase-2
  - auth
  - db
  - infra
milestone: "M3: Auth & DB (Phase 2)"
dependencies:
  - task-007
---

## Description
Gjør database- og Firebase Auth-grunnmuren fra `task-007` klar for produksjon med Neon PostgreSQL + PostGIS og Firebase Google Sign-In skjult bak feature switch `?labs=konto` inntil synkronisering av brukerdata er testet ferdig.

Se spesifikasjon: `docs/specs/26-database-og-konto-grunnmur.md` og oppsettguide: `docs/database-oppsett.md`.

## Implementation Notes
- Herd `src/db/index.ts` og `src/db/migrate.ts` med pooled `DATABASE_URL`, direkte `DATABASE_URL_DIRECT`, timeouts og `pool.on("error")`.
- Les Firebase klientkonfigurasjon på serveren i runtime (`FIREBASE_WEB_*` med fallback til `NEXT_PUBLIC_FIREBASE_*`) for å unngå Docker build-time baking.
- Legg inn `konto` i `src/config/features.ts` (`released: false`); behold alltid synlig konto-UI når Auth Emulator er aktiv (for uendret `e2e/tests/auth.spec.ts`).
- Løft auth-lytter til felles `AuthProvider` / `useAuth()`, legg til `signInWithRedirect`-fallback for mobil, `DELETE /api/account`, personverntekst i `AboutDialog`, ikke-sensitive `databaseConfigured`/`authConfigured` i `GET /api/health` og betinget migreringstrinn i `deploy-cloud-run.yml`.
- **Beskyttet `e2e/`-mappe:** Ikke endre filer i `e2e/`.
- **Merknad om verifisering:** Remote VM mangler `node_modules` og tilgang til `registry.npmjs.org`; rene TS-moduler er verifisert med `node --experimental-strip-types` og øvrig syntaks med Prettier. `lint`, `typecheck`, `test`, `build` og `test:e2e` verifiseres i GitHub Actions CI etter push.

## Acceptance Criteria
- [x] Spec 26 (`docs/specs/26-database-og-konto-grunnmur.md`) og steg-for-steg oppsettguide (`docs/database-oppsett.md`) på plass
- [x] Herdet DB-pool (`src/db/config.ts`, `src/db/index.ts`), `DATABASE_URL_DIRECT` i `src/db/migrate.ts` og `deleteUserByFirebaseUid` i `src/db/users.ts`
- [x] Runtime Firebase-config (`src/lib/firebase/config.ts`), `konto` feature switch, felles `AuthProvider`/`useAuth()` og `signInWithRedirect`-fallback i `src/lib/firebase/client.ts`
- [x] `DELETE /api/account`, herdet `GET /api/auth/me` (`database_unavailable`), `databaseConfigured`/`authConfigured` i `GET /api/health` og personvernseksjon i `AboutDialog`
- [x] Betinget `npm run db:migrate` og runtime Firebase/DB-env vars i `.github/workflows/deploy-cloud-run.yml`
- [x] Enhets- og integrasjonstester for DB-config, Firebase-config, `konto` feature switch, `DELETE /api/account`, `GET /api/auth/me` og `GET /api/health`
- [x] Oppdatert `docs/specs/06-auth-og-db-fase2.md`, `docs/architecture.md`, `.env.example`, `task-044` og opprettet `task-063`
