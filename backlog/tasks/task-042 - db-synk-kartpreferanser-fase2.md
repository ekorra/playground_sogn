---
id: task-042
title: Synkronisering av kartpreferanser i Neon DB (Fase 2)
status: To Do
priority: low
labels:
  - phase-2
  - ux
  - map
  - db
milestone: "M3: Auth & DB (Phase 2)"
dependencies:
  - task-007
  - task-033
---

## Description
Utvid lokal lagring av kartpreferanser (`task-033`) med server-side lagring i Neon PostgreSQL (`user_preferences` via `GET/PUT /api/preferences`), slik at innloggede brukere får med seg kartlag, bakgrunnskart, opasitet, Regobs-filter og 3D-valg på tvers av PC og mobil.

Se Del 2 i spesifikasjonen: `docs/specs/16-lagring-av-kartlag-og-preferanser.md`.

## Implementation Notes
- Gjenbruk `MapPreferences` (v1) og `sanitizeMapPreferences` fra `src/lib/preferences/map-preferences.ts` (`task-033`).
- Bruk `verifyFirebaseToken` og samme `users`-upsert-mønster som `src/lib/auth/me-handler.ts`.
- Legg til `user_preferences` i `src/db/schema.ts`, lag SQL-migrering `drizzle/0001_user_preferences.sql` og oppdater `drizzle/meta/_journal.json`.
- Konfliktløsning ved innlogging (`onAuthStateChanged`):
  - Server vinner hvis `server.updatedAt > local.updatedAt` (eller `local` mangler), uten å overstyre eksplisitte URL-parametere i pågående økt.
  - Hvis server returnerer `null` og lokal lagring finnes, lastes lokal lagring opp via `PUT /api/preferences`.
  - Videre brukerendringer skrives umiddelbart til `localStorage` og debounces (`500 ms`) til `PUT /api/preferences`.
- **Beskyttet `e2e/`-mappe:** Ikke opprett eller endre filer i `e2e/` uten eksplisitt godkjenning fra brukeren.

## Acceptance Criteria
- [ ] Drizzle-skjema (`src/db/schema.ts`), migrering (`drizzle/0001_user_preferences.sql` + `_journal.json`) og DB-hjelper (`src/db/preferences.ts`) for `user_preferences` med foreign key til `users.id` (`onDelete: "cascade"`)
- [ ] `GET /api/preferences` og `PUT /api/preferences` med Firebase JWT-verifisering (`401` uten token, `400` ved ugyldig payload, `200` ved suksess)
- [ ] Klient-hook som abonnerer på `onAuthStateChanged` og synkroniserer `MapPreferences` med 500 ms debounce og `updatedAt`-konfliktløsning
- [ ] Integrasjonstester i `tests/integration/preferences-api.test.ts` samt grønn `lint`, `typecheck`, `test`, `build` og `test:e2e`
