---
id: task-067
title: Flytt 3D-valgene ut av kartet på mobil
status: Done
priority: high
labels:
  - ux
  - map
milestone: "M2: UX & lokal lagring"
dependencies:
  - task-026
  - task-066
---

## Description
3D-kortet dekket midten av kartet på telefon. På berøringsskjerm erstattes det av en kompasspil blant kartknappene, og resten av valgene ligger i Kartvalg.

Se spesifikasjon: `docs/specs/10-3d-terreng-og-navigasjon.md` (Mobil og berøringsskjerm).

## Implementation Notes
- Kortet beholdes i mobilskallet på enheter med mus, fordi dra-modus og hurtigtaster ligger der.
- Knappene for vinkel og retning i Kartvalg er alternativet for dem som ikke kan bruke to fingre.

## Acceptance Criteria
- [x] Kartet er fritt når 3D slås på med berøringsskjerm
- [x] Kompasspilen viser nord og dreier kartet tilbake ved trykk
- [x] Vinkel, retning, 360° sveip og høydeforsterkning ligger i Kartvalg når 3D er på
- [x] Hjelp om fingerbevegelser vises kort første gang, og ligger ellers i Kartvalg
- [x] Enhetstester, og grønn `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og eksisterende `npm run test:e2e`
