---
id: task-007
title: Autentisering, testbrukere og database (Firebase Auth + Neon PostGIS)
status: To Do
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
Koble på Firebase Authentication (Spark free tier + Auth Emulator) og Neon PostgreSQL + PostGIS (free tier, branching for dev/test) med isolerte testbrukere for E2E.

Se spesifikasjon: `docs/specs/06-auth-og-db-fase2.md`.

## Acceptance Criteria
- [ ] Firebase Auth Emulator konfigurert lokalt og i CI
- [ ] Neon test branch og PostGIS-migreringer på plass
- [ ] Server-side verifisering av Firebase JWT
- [ ] Isolert seed-script for testbrukere (aldri mot prod)
