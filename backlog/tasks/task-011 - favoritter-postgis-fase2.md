---
id: task-011
title: Favorittsteder i kartet med PostGIS (Fase 2)
status: To Do
priority: low
labels:
  - phase-2
  - map
milestone: "M3: Auth & DB (Phase 2)"
dependencies:
  - task-002
  - task-007
roadmap: true
roadmap_title: "Favorittsteder i kartet"
roadmap_summary: "Lagre dine egne favorittopper og turmål rundt Sogndal slik at du raskt kan hente opp vær, snø og skredforhold."
roadmap_order: 2
---

## Description
La innloggede brukere lagre, liste og slette egne favorittsteder/topper rundt Sogndal i PostgreSQL + PostGIS (`favorite_locations` med `geography(Point, 4326)`), eksponert via beskyttede API-ruter (`GET/POST/DELETE /api/favorites`) og integrert i kartvisningen.

Se spesifikasjon: `docs/specs/06-auth-og-db-fase2.md`.

## Acceptance Criteria
- [ ] Drizzle-migrering for `favorite_locations` med `geography(Point, 4326)` og foreign key til `users`
- [ ] Beskyttede API-ruter `GET /api/favorites`, `POST /api/favorites` og `DELETE /api/favorites/[id]` med brukerisolasjon
- [ ] UI for å lagre/vise/slette favorittsteder i kartet for innloggede brukere
- [ ] Enhets- og integrasjonstester for brukerisolasjon og PostGIS-spørringer
