---
id: task-005
title: Statens vegvesen – vegkameraer og vegværstasjoner
status: To Do
priority: medium
labels:
  - mvp
  - cameras
  - weather
milestone: "M2: MVP Sogndal Ski Web App"
dependencies:
  - task-001
  - task-002
---

## Description
Hent vegkameraer og vegværstasjoner fra Statens vegvesen for Sogndal bounding box, og vis dem på kartet med kameramodal og tidsstempel.

Se spesifikasjon: `docs/specs/04-vegvesen-kamera-og-vaer.md`.

## Acceptance Criteria
- [ ] `GET /api/vegvesen/cameras` og `GET /api/vegvesen/weather` med filtrering på Sogndal bbox
- [ ] Kamera-lag på kartet med bilde-modal og manuell oppdatering
- [ ] Tydelig merking av gamle/utilgjengelige bilder
- [ ] Enhets- og integrasjonstester med mockede responser
