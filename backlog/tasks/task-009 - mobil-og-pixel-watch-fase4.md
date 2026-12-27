---
id: task-009
title: Mobilapp og Pixel Watch (Wear OS) GPS-tracking
status: To Do
priority: low
labels:
  - phase-4
  - map
  - mobile
milestone: "M5: Mobile & Pixel Watch (Phase 4)"
dependencies:
  - task-007
roadmap: true
roadmap_title: "Mobilapp og Pixel Watch"
roadmap_summary: "Installer appen på mobilen og få støtte for tursporing og posisjon rett på Pixel Watch (Wear OS), også med ustabil dekning."
roadmap_order: 4
---

## Description
Gjør webappen til PWA og bygg deretter Android / Pixel Watch (Wear OS)-klient som tracker bevegelse, buffrer offline og viser posisjon og spor på kartet via felles REST-API.

Se spesifikasjon: `docs/specs/08-mobil-og-pixel-watch-fase4.md`.

## Acceptance Criteria
- [ ] OpenAPI-kontrakt for `POST /api/tracks` og `GET /api/tracks`
- [ ] PWA-manifest *(delleveranse: live geolokasjon i nettleser er levert av `task-031`)*
- [ ] Plan for Wear OS offline-kø og GPX-eksport
