---
id: task-002
title: Kart og kartlag – Kartverket topokart, NVE bratthetskart og utløpssoner
status: Done
priority: high
labels:
  - mvp
  - map
milestone: "M2: MVP Sogndal Ski Web App"
dependencies:
  - task-001
---

## Description
Implementer interaktivt MapLibre GL JS-kart over Sogndal med bakgrunnskart fra Kartverket (`topo`, `graatone`, `toporaster`), ferdigcachet **NVE bratthetskart** (`Bratthet_2024` WMTS) og uavhengig togglebare **NVE / Varsom KAST utløpssoner** (via server-side proxy `/api/tiles/nve-runout/[z]/[x]/[y]` med caching), inkludert opasitetskontroll, tegnforklaring, URL-synk og E2E-tester.

Se spesifikasjon: `docs/specs/01-kart-og-kartlag.md`.

## Beslutninger (avklart 2026-12-23)
- **Utløpssoner:** Alternativ A — NVE / Varsom KAST utløpsområder for friluftsferdsel (`layers=show:2,3,4` fra `Bratthet_med_utlop_2024/MapServer/export`), ikke byggesak/NAKSIN.
- **Flishenting:** Direkte WMTS i nettleser for Kartverket og NVE `Bratthet_2024`; Next.js caching-proxy for dynamiske KAST-utløpsfliser.
- **Standardtilstand:** `topo` bakgrunnskart, bratthetskart og utløpssoner av som standard (`70 %` opasitet når aktivert).
- **UI & `e2e/`:** Behold synlig `<h1>Playground Sogn</h1>` i kompakt tittel-chip over kartet. Bruker har godkjent oppdatering av `e2e/` under utvikling og testing av denne oppgaven.

## Acceptance Criteria
- [x] Kartet starter sentrert over Sogndal med Kartverket topokart og synlig `<h1>Playground Sogn</h1>`
- [x] Bruker kan skru av/på bratthetskart og utløpssoner (KAST) uavhengig
- [x] Opasitet og bakgrunnskart (`topo`, `graatone`, `toporaster`) kan justeres
- [x] URL-parametere (`lat`, `lng`, `z`, `base`, `layers`, `so`, `ro`) gjenspeiler posisjon og aktive lag
- [x] Tegnforklaring vises for aktive overleggslag med kildekreditering og `varsom.no`-lenke
- [x] Server-side tile-proxy `/api/tiles/nve-runout/[z]/[x]/[y]` validerer og cacher KAST-utløpsfliser
- [x] Enhets-, integrasjons- og E2E-tester er skrevet og passerer (PR #4 merget til `main`, `eb2a8e2`)
