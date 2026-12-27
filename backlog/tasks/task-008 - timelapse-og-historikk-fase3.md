---
id: task-008
title: Timelapse-bilder og historiske værsnapshots (Cloudflare R2 + Scheduler)
status: To Do
priority: low
labels:
  - phase-3
  - cameras
  - weather
milestone: "M4: Timelapse (Phase 3)"
dependencies:
  - task-006
  - task-007
roadmap: true
roadmap_title: "Timelapse og værhistorikk"
roadmap_summary: "Bla bakover i tid med kamerabilder og værmålinger for å følge hvordan snø og sikt har utviklet seg gjennom dagen og uken."
roadmap_order: 3
---

## Description
Lagre periodiske snapshots av utvalgte kameraer (Cloudflare R2, 0 kr egress) og værmålinger (Neon) via Cloud Scheduler, med tidsvelger og enkel timelapse-avspilling i UI.

Se spesifikasjon: `docs/specs/07-timelapse-og-historikk-fase3.md`.

## Acceptance Criteria
- [ ] Planlagt jobb lagrer snapshots idempotent med retensjonspolitikk (<10 GB)
- [ ] API for historiske snapshots og temperaturkurver
- [ ] Tidsvelger/slider i UI for historikk
