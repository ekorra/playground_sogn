---
id: task-003
title: Værvarsel (MET / Yr) og live målestasjoner (Frost API)
status: To Do
priority: high
labels:
  - mvp
  - weather
milestone: "M2: MVP Sogndal Ski Web App"
dependencies:
  - task-001
  - task-002
---

## Description
Lag server-side proxy og caching for MET Norway Locationforecast 2.0 og Frost API, og vis live temperatur/måledata fra værstasjoner som markører på kartet pluss punkt-varsel ved klikk.

Se spesifikasjon: `docs/specs/02-met-vaervarsel-og-frost.md`.

## Acceptance Criteria
- [ ] `GET /api/weather` og `GET /api/stations` med validering, caching og `stale`-fallback
- [ ] Beskrivende `User-Agent`-header til `api.met.no`
- [ ] `FROST_CLIENT_ID` holdes kun på server
- [ ] Værstasjonslag og detaljpanel på kartet
- [ ] Enhets- og integrasjonstester med mockede responser
