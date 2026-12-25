---
id: task-025
title: Tema Kamera – bildekort og vegvær
status: Done
priority: medium
labels:
  - cameras
  - ux
milestone: "M6: Redesign web & mobil"
dependencies:
  - task-020
---

## Description
I dag må brukeren slå på laget, velge filter, åpne en liste og klikke et navn for å se ett kamerabilde. Vis bildene som kort med en gang temaet åpnes, og samle vegvær samme sted.

Se spesifikasjon: `docs/specs/12-redesign-web-og-mobil.md`, «Temaene → Kamera», og bildene `web-kamera-3d.jpg` og `mobil-kamera.jpg`.

## Implementation Notes
1. **`src/components/themes/CameraTheme.tsx`** erstatter `VegvesenLayerControls`. Regionen beholder navnet «Kameraer og vegvær».
2. **Kartlag og liste skilles.** Kortene vises når temaet er åpent, også når kartlaget er av. `useCameras` henter når temaet åpnes **eller** laget slås på, og bare én gang.
3. **Type:** «Alle», «Fjell» (`provider: "local"`), «Veg» (`provider: "vegvesen"`). Implementert med `SegmentedControl` (`label="Type"`) og bruker-godkjent E2E-oppdatering (`Fjell` / `Veg` / `Skjul utilgjengelige`, Binding Decision #4).
4. **Bildekort:**
   - `resolveCameraDisplayMode` og `buildRefreshableImageUrl` gjenbrukes.
   - `embedAllowed: false` eller feil ved lasting: nøytral flate med «Se bildet hos kilden ↗». Ikke omgå kildens begrensning.
   - `object-contain`, ikke `object-cover`. `rightsNotes` for Norway Live krever at logoen ikke klippes, og e2e sjekker klassen i modalen. Fyll restflaten med `fill-strong`.
   - `loading="lazy"`, `decoding="async"`, `referrerPolicy` som i dag, fast `aspect-ratio: 16 / 10` så listen ikke hopper.
   - Kamera med flere retninger på samme sted samles i ett kort med «N retninger» (delt logikk i `src/lib/cameras/view-model.ts`).
5. **Alder:** Vegvesen har tidspunkt, lokale kamera har ikke. Vis «4 min siden» eller «Tidspunkt ukjent». Gjett aldri.
6. **Gammelt (> 60 min) og utilgjengelig** merkes med nøytral ikon+tekst på kortet. Bryteren «Skjul utilgjengelige» erstatter «Kamerastatus».
7. **Rekkefølge:** fjell før veg, deretter etter navn.
8. **`CameraModal`:** samme funksjoner. Fullskjerm på mobil, sveip, piltaster eller faner mellom retninger, «Vis i kartet». Fokus holdes fanget i dialogen og går tilbake til kortet ved lukking.
9. **Vegvær:** `LayerSwitch` og inline-liste når laget er på. `VegvesenWeatherDetailPanel` beholder innhold og navn.
10. **Datatrafikk:** mobil i fjellet har dårlig dekning. Last bare bilder som er synlige (`loading="lazy"`), uten automatisk polling eller unødig cache-buster på kortvisning.

## E2E (godkjent av bruker, Binding Decision #4)
- `e2e/tests/vegvesen.spec.ts`: oppdatert for lazy henting ved åpning av Kamera-tema, åpent bildekort-rutenett uten `Vis kameraer (N)`, `Type`-filter (`Alle`/`Fjell`/`Veg`), `Skjul utilgjengelige`, gruppering (`2 retninger`), fokusfelle/fokusretur og `Vis i kartet` i `CameraModal`, samt inline vegværliste (med temperatur-regex `/[−-]4,2 °C/` og `/[−-]0,5 °C/` samordnet med `task-024`).
- `e2e/tests/mobile-shell.spec.ts`: fjernet utdatert klikk på `Vis kameraer (1)` før valg av kamerakort (godkjent for denne PR-en).

## Tester
- Enhet (`tests/unit/camera-view-model.test.ts`): gruppering av retninger, sortering (fjell før veg), alderstekst, statusmerking, oppsummering, regel for når data hentes, sveip mellom retninger og kompakt værformatering.
- Token-/skriftkontrakt (`tests/unit/themes.test.ts`): oppdatert til å kontrollere `src/components/themes/CameraTheme.tsx`.

## Acceptance Criteria
- [x] Kamerabilder er synlige med ett trykk fra start
- [x] Bilder lastes først når de er synlige
- [x] Logo og bilde klippes aldri
- [x] Gammelt, utilgjengelig og ukjent tidspunkt er merket med tekst
- [x] Feil hos Vegvesen skjuler ikke lokale kamera, og omvendt
- [x] Modalen fanger fokus, lukkes med `Escape` og gir fokus tilbake
- [x] Vegvær med liste, detaljer og oppdatering er bevart
- [x] E2E er endret bare etter godkjenning, og alle sjekker er grønne
