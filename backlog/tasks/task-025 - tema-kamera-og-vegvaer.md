---
id: task-025
title: Tema Kamera – bildekort og vegvær
status: To Do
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
3. **Type:** «Alle», «Fjell» (`provider: "local"`), «Veg» (`provider: "vegvesen"`). Gruppen heter fortsatt `Kilde` for e2e, og knappene beholder tilgjengelig navn `Lokale` og `Vegvesen` hvis brukeren ikke godkjenner testendring.
4. **Bildekort:**
   - `resolveCameraDisplayMode` og `buildRefreshableImageUrl` gjenbrukes.
   - `embedAllowed: false` eller feil ved lasting: nøytral flate med «Se bildet hos kilden ↗». Ikke omgå kildens begrensning.
   - `object-contain`, ikke `object-cover`. `rightsNotes` for Norway Live krever at logoen ikke klippes, og e2e sjekker klassen i modalen. Fyll restflaten med `fill-strong`.
   - `loading="lazy"`, `decoding="async"`, `referrerPolicy` som i dag, fast `aspect-ratio: 16 / 10` så listen ikke hopper.
   - Kamera med flere retninger på samme sted samles i ett kort med «3 retninger» (bruk logikken for `siblingCameras`).
5. **Alder:** Vegvesen har tidspunkt, lokale kamera har ikke. Vis «4 min siden» eller «Tidspunkt ukjent». Gjett aldri.
6. **Gammelt (> 60 min) og utilgjengelig** merkes med tekst på kortet. Bryteren «Skjul utilgjengelige» erstatter «Kamerastatus».
7. **Rekkefølge:** fjell før veg, deretter etter navn.
8. **`CameraModal`:** samme funksjoner. Fullskjerm på mobil, sveip eller faner mellom retninger, «Vis i kartet». Fokus holdes i dialogen og går tilbake til kortet ved lukking. I dag fanges ikke fokus.
9. **Vegvær:** `LayerSwitch` og liste. `VegvesenWeatherDetailPanel` beholder innhold og navn.
10. **Datatrafikk:** mobil i fjellet har dårlig dekning. Last bare bilder som er synlige, og ikke oppdater automatisk.

## E2E (beskyttet, krever godkjenning først)
`vegvesen.spec.ts`: listen vises uten «Vis kameraer (N)», telleren «3/3» og «Kamerastatus» endres. Legg frem konkret diff for brukeren før testen endres.

## Tester
- Enhet: gruppering av retninger, sortering, alderstekst, regel for når data hentes.

## Acceptance Criteria
- [ ] Kamerabilder er synlige med ett trykk fra start
- [ ] Bilder lastes først når de er synlige
- [ ] Logo og bilde klippes aldri
- [ ] Gammelt, utilgjengelig og ukjent tidspunkt er merket med tekst
- [ ] Feil hos Vegvesen skjuler ikke lokale kamera, og omvendt
- [ ] Modalen fanger fokus, lukkes med `Escape` og gir fokus tilbake
- [ ] Vegvær med liste, detaljer og oppdatering er bevart
- [ ] E2E er endret bare etter godkjenning, og alle sjekker er grønne
