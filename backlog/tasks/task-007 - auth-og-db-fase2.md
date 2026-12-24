---
id: task-007
title: Autentisering, testbrukere og database-grunnmur (Firebase Auth + Neon PostGIS)
status: Done
priority: low
labels:
  - phase-2
  - infra
  - testing
milestone: "M3: Auth & DB (Phase 2)"
dependencies:
  - task-001
---

## Description
Koble på Firebase Authentication (Google Sign-In i prod, Auth Emulator lokalt og i CI) og PostgreSQL + PostGIS med Drizzle ORM (`users`-tabell og `postgis`-extension), inkludert server-side JWT-verifisering (`GET /api/auth/me`), minimal innloggingskomponent i UI og isolert seed-script med harde guardrails mot produksjon.

Favorittsteder i kartet (`favorite_locations`) er splittet ut i `task-011`.

Se spesifikasjon: `docs/specs/06-auth-og-db-fase2.md`.

## Acceptance Criteria
- [x] Drizzle ORM + PostGIS-migrering (`postgis`-extension + `users`-tabell) på plass
- [x] Server-side verifisering av Firebase JWT (`Authorization: Bearer <token>`) og `GET /api/auth/me`
- [x] Minimal innloggingskomponent i UI (Google Sign-In + Auth Emulator-støtte)
- [x] Isolert seed-script for testbrukere med harde guardrails (aldri mot prod)
- [x] Enhets-, integrasjons- og E2E-tester + CI med PostGIS-container passerer
