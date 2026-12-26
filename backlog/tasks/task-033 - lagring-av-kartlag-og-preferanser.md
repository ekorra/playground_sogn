---
id: task-033
title: Lagring av kartlag og brukerpreferanser (localStorage + DB-synk)
status: To Do
priority: medium
labels:
  - ux
  - map
  - phase-2
milestone: "M3: Auth & DB (Phase 2)"
dependencies:
  - task-007
  - task-020
---

## Description
Lagre brukerens aktive kartlag, opasitet, bakgrunnskart, tema og 3D-valg i `localStorage` slik at oppsettet huskes mellom økter for ikke-innloggede brukere, og synkroniser samme preferanser til Neon PostgreSQL (`user_preferences` via `GET/PUT /api/preferences`) slik at innloggede brukere får med seg oppsettet på tvers av PC og mobil.

Se fullstendig spesifikasjon: `docs/specs/16-lagring-av-kartlag-og-preferanser.md`.

## Implementation Notes
- URL-parametere i delte lenker skal alltid ha prioritet over lagrede preferanser.
- Kun kartlag/visningsvalg lagres (ikke `lat`/`lng`/`zoom`, så en ren åpning av `/` starter over Sogndal med brukerens foretrukne lag).
- Bruk `verifyFirebaseToken` og samme `users`-mønster som `src/app/api/auth/me/route.ts` for `GET/PUT /api/preferences`.
- **Beskyttet `e2e/`-mappe:** Ikke opprett eller endre filer i `e2e/` uten eksplisitt godkjenning fra brukeren.

## Acceptance Criteria
- [ ] `src/lib/preferences/map-preferences.ts` med `MapPreferences` (v1), streng sanitering og trygg `localStorage`-lagring
- [ ] Drizzle-migrering for `user_preferences` med foreign key til `users.id`
- [ ] `GET /api/preferences` og `PUT /api/preferences` med Firebase JWT-verifisering (`401` uten token, `400` ved ugyldig payload)
- [ ] Integrert i kartets state/hooks slik at lagvalg huskes mellom økter og synkes ved innlogging
- [ ] Enhets- og integrasjonstester i `tests/` samt grønn `lint`, `typecheck`, `test`, `build` og `test:e2e`
