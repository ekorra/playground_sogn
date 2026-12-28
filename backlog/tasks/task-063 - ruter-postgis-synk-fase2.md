---
id: task-063
title: Synkronisering av skiruter i Neon PostGIS (Fase 2)
status: To Do
priority: low
labels:
  - phase-2
  - map
  - routes
  - db
milestone: "M3: Auth & DB (Phase 2)"
dependencies:
  - task-047
  - task-062
---

## Description
Utvid lokal lagring av skiruter (`task-047`, Spec 23) med server-side synkronisering i Neon PostgreSQL + PostGIS (`user_routes` med `geography(LineString, 4326)` og `points_json`), slik at innloggede brukere får med seg egne ruter på tvers av PC og mobil uten å miste offline-støtte.

> **Merk:** Skal ha egen spesifikasjon i `docs/specs/` før implementering (`AGENTS.md §3`).

## Foreløpige punkter til senere spesifisering
- Tabell `user_routes`: `id` (`uuid` PK), `user_id` (FK → `users.id` `onDelete: "cascade"`), `client_id` (unik per bruker), `name` (`1–60` tegn), `geom` (`geography(LineString, 4326)` med GIST-indeks), `points_json` (`jsonb`), nullable felt for `length_m`, `elevation_gain_m`, `elevation_loss_m` (`task-049`), samt `created_at`, `updated_at` og `deleted_at` (soft delete/tombstone så slettede ruter ikke gjenoppstår fra andre enheter).
- Håndhev samme maksgrenser på server som i klienten (`50` ruter per bruker, `500` punkter per rute, `60` tegn navn).
- Første innlogging fletter lokale ruter opp til kontoen i stedet for å overskrive dem.
- `route-draft` forblir kun lokalt per enhet i `localStorage`.
- Tydelig synk-status i `RoutesPanel` (uten å skjule lokal lagring når brukeren er offline eller utlogget).

## Acceptance Criteria
- [ ] Detaljert spesifikasjon skrevet i `docs/specs/` før implementering starter
- [ ] Drizzle-migrering for `user_routes` med PostGIS `geography(LineString, 4326)` og `deleted_at`-tombstones
- [ ] Beskyttede API-ruter for lesing, lagring/synk og sletting med streng brukerisolasjon og maksgrenser
- [ ] Klient-synk mot `useRoutes` (`localStorage` som rask offline-cache) med tombstone-håndtering
- [ ] Enhets- og integrasjonstester for brukerisolasjon, konfliktløsning, sletting og grenseverdier
