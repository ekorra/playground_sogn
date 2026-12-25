---
id: task-005
title: Statens vegvesen – vegkameraer og vegværstasjoner
status: Done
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

## Beslutninger (verifisert 2026-12-23)
- **Åpne, nøkkelfrie OGC API Features-endepunkter:** Eldre `webkamera.atlas.vegvesen.no` er lagt ned, og rå DATEX II 3.1 XML krever registrering og Basic Auth. Vi bruker derfor `https://ogckart-sn1.atlas.vegvesen.no/ogc/features/v1` med kolleksjonene `datex_3_1:CctvSimple_v2` (kameraer) og `datex_3_1:WeatherSimple_v2` (vegvær) under NLOD.
- **Delt `CameraSource`-kontrakt:** Ble innført i `src/types/vegvesen.ts` med `provider: "vegvesen" | "local"` og `embedAllowed` for Spec 05 (`task-006`), og senere trukket ut til `src/types/cameras.ts` (re-eksportert fra `src/types/vegvesen.ts`) i `task-006`.
- **Bildehåndtering & sikkerhet:** Kun `https://kamera.atlas.vegvesen.no/api/images/{cameraId}` godtas som bilde-URL. Stillbilder hentes direkte i nettleser (`referrerPolicy="no-referrer"`) for 0 kr bilde-egress over Cloud Run, og manuell bildeoppdatering bruker monotont `?cacheBuster=<timestamp>` (`Math.max(Date.now(), prev + 1)`) siden tjenesten ikke leverer `ETag`/`Last-Modified`. Flere retninger på samme punkt (`_1`, `_2`) beholdes og kan byttes i modalen.
- **Lazy loading & z-order:** Både kamera- og værstasjonslaget starter avslått i `SogndalMap`. Punkter og clustere tegnes over bakgrunnskart, utløpssoner og bratthetskart via `getFirstPointOverlayLayerId`; cluster-tallslag legges kun til når kartstilen har `glyphs`, og canvas-genererte ikoner (`map.addImage`) sikres med `try/catch` og sirkel-fallback.
- **Caching & ferskhet:** 5 min in-memory TTL (`MemoryCache`) med stale-fallback (`X-Cache: HIT|MISS|STALE`). Kameraer og værmålinger eldre enn 60 min merkes som gamle (`stale`), og `ageMinutes`/`freshness` beregnes på nytt mot aktuelt tidspunkt ved cache-hit.
- **Enheter:** `DEPTH_OF_SNOW` fra Statens vegvesen leveres i millimeter (`mm`) og lagres eksplisitt som `snowDepthMm`. Null-verdier (`0 °C`, `0 m/s`, `0 mm/t`) bevares uendret.
- **E2E-test (godkjent av bruker) & merge:** Lagt til `e2e/tests/vegvesen.spec.ts` med deterministiske mockede svar og `{ exact: true }` strict-mode locators for vegkameraer, retningsfaner, ferskhets-/feilvarsler, bildeoppdatering med `cacheBuster`, vegværstasjoner og API-validering. Merget via PR #8 (`0691a02`) med begge påkrevde CI-sjekker grønne.

## Acceptance Criteria
- [x] `GET /api/vegvesen/cameras` og `GET /api/vegvesen/weather` med filtrering på Sogndal bbox
- [x] Kamera-lag på kartet med bilde-modal og manuell oppdatering
- [x] Tydelig merking av gamle/utilgjengelige bilder
- [x] Enhets-, integrasjons- og E2E-tester med mockede responser
