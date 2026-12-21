---
id: task-006
title: Sogndal Skisenter og lokale webkameraer
status: To Do
priority: medium
labels:
  - mvp
  - cameras
milestone: "M2: MVP Sogndal Ski Web App"
dependencies:
  - task-005
---

## Description
Legg til lokale webkameraer (bl.a. Sogndal Skisenter / Hodlekve) i samme `CameraSource`-modell og kameravisning som vegkameraene, etter verifisering av rettigheter/embedding.

Se spesifikasjon: `docs/specs/05-lokale-kamera-sogndal.md`.

## Acceptance Criteria
- [ ] Rettigheter/bruksvilkår dokumentert per kamera
- [ ] Konfigurasjon med eksplisitt `embedAllowed` og attribusjon
- [ ] Pen fallback-lenke dersom direkte embedding ikke er tillatt
- [ ] Enhetstester for kamerakonfigurasjon og visningslogikk
