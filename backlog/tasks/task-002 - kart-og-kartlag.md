---
id: task-002
title: Kart og kartlag – Kartverket topokart, NVE bratthetskart og utløpssoner
status: To Do
priority: high
labels:
  - mvp
  - map
milestone: "M2: MVP Sogndal Ski Web App"
dependencies:
  - task-001
---

## Description
Implementer interaktivt MapLibre GL JS-kart over Sogndal med bakgrunnskart fra Kartverket og togglebare WMS-lag for **bratthetskart** og **utløpssoner for snøskred** fra NVE, inkludert opasitetskontroll, tegnforklaring og URL-synk.

Se spesifikasjon: `docs/specs/01-kart-og-kartlag.md`.

## Acceptance Criteria
- [ ] Kartet starter sentrert over Sogndal med Kartverket topokart
- [ ] Bruker kan skru av/på bratthetskart og utløpssoner uavhengig
- [ ] Opasitet og bakgrunnskart kan justeres
- [ ] URL-parametere gjenspeiler posisjon og aktive lag
- [ ] Enhets- og integrasjonstester er skrevet og passerer
