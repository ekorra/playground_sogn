---
id: task-006
title: Sogndal Skisenter og lokale webkameraer
status: To Do
priority: medium
labels:
  - mvp
  - cameras
  - map
milestone: "M2: MVP Sogndal Ski Web App"
dependencies:
  - task-005
---

## Description
Legg til kuraterte lokale webkameraer rundt Sogndal (**Sogndal Skisenter Hodlekve & Rindabotn**, **Sogn Skisenter Hafslo Botn/Topp** og **Turtagrø Hotel**) i samme `CameraSource`-modell, kartlag og kameramodal som Statens vegvesen-kameraene (`task-005`), med dokumentert rettighetsmatrise, direkte bildevisning (`embedAllowed: true` i v1, ubeskåret med `object-contain` og attribusjon) og pen automatisk fallback til kildelenke når `embedAllowed: false` eller et bilde feiler å laste.

Se fullstendig, godkjent spesifikasjon: `docs/specs/05-lokale-kamera-sogndal.md`.

## Implementation Notes
- **Start fra oppdatert `origin/main` etter at `task-005` er merget**, og gjenbruk `CameraSource`, kamerapunkt-laget og kameramodalen som etableres der.
- Ingen server-side bildeproxy for lokale kameraer i v1 (last direkte i nettleser `<img>` når `embedAllowed: true`, alltid ubeskåret med `object-contain` og tydelig kildekreditering + lenke til `pageUrl`).
- Hent `/api/cameras/local` og `/api/vegvesen/cameras` uavhengig (`Promise.allSettled`) når kameralaget aktiveres, slik at feil i én kilde ikke skjuler den andre.
- **Beskyttet `e2e/`-mappe:** Ikke opprett eller endre filer i `e2e/` i denne oppgaven — dekk alt grundig med Vitest enhets- og integrasjonstester i `tests/`.

## Acceptance Criteria
- [ ] Rettigheter/bruksvilkår dokumentert per kamera i `docs/specs/05-lokale-kamera-sogndal.md` og `src/config/local-cameras.ts`
- [ ] Konfigurasjonsfil `src/config/local-cameras.ts` med validering (`validateLocalCameras`), eksplisitt `embedAllowed`, `attribution`, `pageUrl` og `rightsStatus`
- [ ] `GET /api/cameras/local` med `bbox`-validering og filtrering på `SOGNDAL_BBOX`
- [ ] Integrert i felles kamerapunkt-lag og kameramodal fra `task-005`, med tydelig kildemerking, manuell bildeoppdatering og pen fallback-lenke ved `embedAllowed: false` eller lastefeil
- [ ] Enhets- og integrasjonstester i `tests/unit/local-cameras.test.ts` og `tests/integration/local-cameras-api.test.ts` som passerer grønt sammen med `lint`, `typecheck`, `test`, `build` og `test:e2e`
