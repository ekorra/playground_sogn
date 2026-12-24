---
id: task-006
title: Sogndal Skisenter og lokale webkameraer
status: In Review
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

## Beslutninger (implementert 2026-12-23)
- **Delt `CameraSource`-kontrakt (`src/types/cameras.ts`):** Flyttet felles typer til `src/types/cameras.ts` med valgfrie felt for lokale kameraer (`area`, `direction`, `rightsStatus`, `rightsNotes`) og re-eksportert fra `src/types/vegvesen.ts` for full bakoverkompatibilitet.
- **Direkte bildevisning uten proxy i v1:** Alle 5 kameraene lastes direkte i nettleserens `<img>` med `object-contain` og `referrerPolicy="no-referrer"`, og `buildRefreshableImageUrl` legger på `?t=<ms>` (`?cacheBuster=<ms>` for Vegvesen).
- **Felles kameralag og kildefilter:** `SogndalMap` henter `/api/vegvesen/cameras` og `/api/cameras/local` uavhengig med `Promise.allSettled` slik at feil i én kilde ikke skjuler den andre. Lokale markører har egen lilla farge/kant (`#8b5cf6` / `#f5f3ff`) i MapLibre-laget, og panelet **Kameraer og vegvær** tilbyr kildefilter (**Alle / Vegvesen / Lokale**) i tillegg til statusfilter (**Alle / Tilgjengelige**).
- **Fallback ved `embedAllowed: false` eller `onError`:** `CameraModal` bytter automatisk til `"link-only"`-kort med metadata, attribusjon og **«Se webkamera hos kilde ↗»** (pluss **«Prøv igjen»** ved midlertidig lastefeil).
- **E2E-test (godkjent av bruker):** Oppdaterte `e2e/tests/vegvesen.spec.ts` til felles kamerakontroll (`Kameraer og vegvær` / `Webkameraer` / `Liste over kameraer`), la til mocking av `/api/cameras/local`, samt nye E2E-tester for lokale kameraer (kildefilter, `object-contain`, `?t=`-refresh, `onError`-fallback, `embedAllowed: false`) og `Promise.allSettled`-robusthet ved `502` fra Vegvesen.

## Acceptance Criteria
- [x] Rettigheter/bruksvilkår dokumentert per kamera i `docs/specs/05-lokale-kamera-sogndal.md` og `src/config/local-cameras.ts`
- [x] Konfigurasjonsfil `src/config/local-cameras.ts` med validering (`validateLocalCameras`), eksplisitt `embedAllowed`, `attribution`, `pageUrl` og `rightsStatus`
- [x] `GET /api/cameras/local` med `bbox`-validering og filtrering på `SOGNDAL_BBOX`
- [x] Integrert i felles kamerapunkt-lag og kameramodal fra `task-005`, med tydelig kildemerking, manuell bildeoppdatering og pen fallback-lenke ved `embedAllowed: false` eller lastefeil
- [ ] Enhets- og integrasjonstester i `tests/unit/local-cameras.test.ts` og `tests/integration/local-cameras-api.test.ts` samt oppdaterte E2E-tester i `e2e/tests/vegvesen.spec.ts` som passerer grønt sammen med `lint`, `typecheck`, `test`, `build` og `test:e2e`
