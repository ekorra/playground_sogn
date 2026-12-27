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
roadmap: true
roadmap_title: "Lagring av kartlag og preferanser"
roadmap_summary: "Husk valgte kartlag, bakgrunnskart, opasitet og 3D-valg mellom økter — og synkroniser dem på tvers av PC og mobil når du logger inn."
roadmap_order: 1
---

## Description
Lagre brukerens aktive kartlag, opasitet, bakgrunnskart, tema og 3D-valg i `localStorage` slik at oppsettet huskes mellom økter for ikke-innloggede brukere, og synkroniser samme preferanser til Neon PostgreSQL (`user_preferences` via `GET/PUT /api/preferences`) slik at innloggede brukere får med seg oppsettet på tvers av PC og mobil.

Se fullstendig spesifikasjon: `docs/specs/16-lagring-av-kartlag-og-preferanser.md`.

## Implementation Notes
- URL-parametere i delte lenker (`?base=...`, `?layers=...`, `?tema=...`, `?3d=...`, `?skygge=1` osv.) skal alltid ha prioritet over lagrede preferanser.
- `MapPreferences` (v1) skal dekke alle gjeldende Kartvalg-innstillinger, inkludert `snowTheme: "sd" | "sdfsw"` (erstatter fjernet `snowMode` / `SnowMapMode`, som `task-028` tok bort til fordel for felles `DayStrip`), `hillshadeEnabled: boolean` (`skygge=1`) og `roadWeatherEnabled: boolean` (`layers=roadweather`).
- Kun kartlag/visningsvalg lagres (ikke `lat`/`lng`/`zoom`, `pitch`/`bearing` eller `dag`, så en ren åpning av `/` starter over Sogndal i dag med brukerens foretrukne lag).
- Bruk `verifyFirebaseToken` og samme `users`-mønster som `src/app/api/auth/me/route.ts` for `GET/PUT /api/preferences`.
- **Beskyttet `e2e/`-mappe:** Ikke opprett eller endre filer i `e2e/` uten eksplisitt godkjenning fra brukeren.

## Acceptance Criteria
- [ ] `src/lib/preferences/map-preferences.ts` med `MapPreferences` (v1) inkl. `snowTheme: "sd" | "sdfsw"` (ikke fjernet `snowMode`), `hillshadeEnabled`, `roadWeatherEnabled`, streng sanitering og trygg `localStorage`-lagring
- [ ] Drizzle-migrering for `user_preferences` med foreign key til `users.id`
- [ ] `GET /api/preferences` og `PUT /api/preferences` med Firebase JWT-verifisering (`401` uten token, `400` ved ugyldig payload)
- [ ] Integrert i kartets state/hooks slik at lagvalg (inkl. `snowTheme`, `hillshadeEnabled` og `roadWeatherEnabled`) huskes mellom økter og synkes ved innlogging uten å overstyre delte URL-parametere
- [ ] Enhets- og integrasjonstester i `tests/` samt grønn `lint`, `typecheck`, `test`, `build` og `test:e2e`
