---
id: task-011
title: Favorittsteder i kartet med PostGIS-synk (Fase 2)
status: To Do
priority: low
labels:
  - phase-2
  - map
milestone: "M3: Auth & DB (Phase 2)"
dependencies:
  - task-002
  - task-007
  - task-045
roadmap: true
roadmap_title: "Synkroniser favoritter på tvers av enheter"
roadmap_summary: "Synkroniser dine lagrede favorittsteder til databasen når du logger inn, slik at du har dem på både PC og mobil."
roadmap_order: 2
---

## Description
Utvid lokale favoritter (`task-045`) slik at innloggede brukere synkroniserer sine favorittsteder/topper rundt Sogndal til PostgreSQL + PostGIS (`favorite_locations` med `geography(Point, 4326)`), eksponert via beskyttede API-ruter (`GET/POST/DELETE /api/favorites`).

Lokal lagring og UI (Favoritter-liste, stjerneknapp i søk og punktkort, samt navngivning av navnløse kartpunkter) implementeres først i `task-045`.

Se spesifikasjon: `docs/specs/06-auth-og-db-fase2.md` og `docs/specs/21-favoritter-localstorage.md`.

## Acceptance Criteria
- [ ] Drizzle-migrering for `favorite_locations` med `geography(Point, 4326)` og foreign key til `users`
- [ ] Beskyttede API-ruter `GET /api/favorites`, `POST /api/favorites` og `DELETE /api/favorites/[id]` med brukerisolasjon
- [ ] Synkronisering mellom lokal `FavoritePlace`-liste (`task-045`) og server ved innlogging
- [ ] Enhets- og integrasjonstester for brukerisolasjon og PostGIS-spørringer
