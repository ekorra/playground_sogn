---
id: task-004
title: Skredvarsel (Varsom) og observasjoner (Regobs) på kart
status: To Do
priority: high
labels:
  - mvp
  - avalanche
  - map
milestone: "M2: MVP Sogndal Ski Web App"
dependencies:
  - task-001
  - task-002
---

## Description
Integrer Varsom skredvarsel for Indre Sogn / Sogndal og Regobs-observasjoner (GeoJSON) som togglebart kartlag med tidsfilter og detaljpanel.

Se spesifikasjon: `docs/specs/03-varsom-skred-og-regobs.md`.

## Acceptance Criteria
- [ ] `GET /api/avalanche/forecast` og `GET /api/avalanche/observations` med caching
- [ ] Kompakt skredvarsel-kort med faregrad (1–5) og lenke til `varsom.no`
- [ ] Regobs-observasjoner plottet på kartet med filter og detaljvisning
- [ ] Ansvarsfraskrivelse synlig for brukeren
- [ ] Enhets- og integrasjonstester med mockede data
