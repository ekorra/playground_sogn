---
id: task-037
title: Felt-test på ekte iPhone (Safari) og Android (Chrome)
status: To Do
priority: medium
labels:
  - testing
  - ux
  - mobile
milestone: "M6: Redesign web & mobil"
dependencies:
  - task-032
---

## Description
Gjennomfør manuell felt- og enhetstest på fysisk iPhone (iOS Safari) og Android-telefon (Chrome) for å verifisere opplevelsen som ikke lar seg fange fullstendig i Playwright Chromium / Pixel 7-emulering i remote VM (`task-032`): `safe-area-inset`, dynamisk adressefelt/`visualViewport`, berøringsgestene i `BottomSheet` og 3D-terreng, FPS på reell maskinvare, ekte GPS-posisjon utendørs over HTTPS, mobiltastatur i `PlaceSearch` og skjermleserne VoiceOver og TalkBack.

Relevante spesifikasjoner: `docs/specs/10-3d-terreng-og-navigasjon.md`, `docs/specs/12-redesign-web-og-mobil.md` og `docs/specs/15-stedssok-og-min-posisjon.md`.

## Manuell sjekkliste (iPhone Safari + Android Chrome)

### 1. `safe-area-inset` (notch / Dynamic Island / home indicator)
- [ ] Toppelementer (`PlaceSearch`-trigger, kartknapper, `MobileShell`-overlegg) havner klar av notch / Dynamic Island / statuslinje i både stående og liggende retning.
- [ ] `BottomNav` og `BottomSheet` ligger klar av home indicator / Android gestlinje (`env(safe-area-inset-bottom)`), og sideliggende `BottomNav` i liggende visning respekterer `env(safe-area-inset-left)`.
- [ ] Fullskjerms `CameraModal`, `PlaceSearch`-overlay og `MobileDialogs` er uten klippede knapper eller innhold bak systembarer.

### 2. Nettleserens adressefelt, `100dvh` og `visualViewport`
- [ ] Ingen utilsiktet sidescroll eller hoppende layout når nettleserens adressefelt trekker seg inn eller folder seg ut i iOS Safari og Android Chrome.
- [ ] Synlig høyde oppdateres ryddig via `100dvh` og `useVisualViewport` ved rotasjon mellom stående og liggende visning, samt når skjermtastaturet åpnes og lukkes.
- [ ] Kartflaten og `MapLegend` holder seg synlige uten å dekkes av bunnverktøylinje i iOS Safari.

### 3. `BottomSheet` dra-gest og scroll-overlevering
- [ ] Jevn veksling mellom `low`, `half` og `full` ved både dra-gest på håndtak og trykk.
- [ ] Scroll inni panelet (`PointCard`, skredvarsel, kameraliste, `Kartvalg`) kolliderer ikke med lukking/nedtrekking av arket (scroll-overlevering fungerer bare når innholdet er rullet helt til toppen).
- [ ] Dra på selve arket utløser ikke utilsiktet panorering eller zooming i kartet under.

### 4. To-fingers 3D-vipp/rotasjon og FPS-sjekk
- [ ] To-fingers dra for vipp (`pitch`) og rotasjon (`bearing`) fungerer naturlig uten å konflikte med panorering (`dragPan` er alltid på for berøring).
- [ ] Slå på 3D-terreng (`terrain3d`) og terrengskygge (`hillshadeEnabled`) samtidig over bratt terreng i Sogndal; vurder flyt og varmeutvikling under kontinuerlig panorering/rotering.
- [ ] Mål opplevd bildefrekvens (FPS) på en mellomklasse Android-telefon: **dersom ytelsen faller under 30 FPS, vurder å senke `maxPitch` til `60°` på mobil** (i dag `TERRAIN_MAX_PITCH = 80°` i `src/lib/map/terrain-3d.ts`; se ytelsesforbehold i Spec 10).

### 5. `Min posisjon` utendørs over HTTPS
- [ ] Tillatelsesdialog vises **kun** etter aktivt trykk på posisjonsknappen (aldri automatisk ved sideinnlasting).
- [ ] Blå prikk og nøyaktighetssirkel oppdateres riktig utendørs over `https://` mot produksjons-URL.
- [ ] Indikator for utdatert posisjon vises når siste måling er eldre enn `30 s`.
- [ ] `watchPosition` pauses/stoppes når fanen skjules eller appen sendes i bakgrunnen, og gjenopptas ryddig ved retur.
- [ ] Personvern verifiseres: posisjonskoordinater skrives aldri til URL-en eller sendes til server mens kartet følger (kun når brukeren selv åpner et punkt).

### 6. `PlaceSearch` og skjermtastatur
- [ ] Søkefeltet har minst `16px` skriftstørrelse slik at iOS Safari **ikke** auto-zoomer inn ved fokus.
- [ ] Trefflisten forblir synlig og rullbar over skjermtastaturet på begge plattformer.
- [ ] Tøm-knapp, valg av treff og Lukk/Avbryt håndterer tastaturlukking og fokusretur uten fastlåst `visualViewport`.

### 7. Skjermleser: VoiceOver (iOS) og TalkBack (Android)
- [ ] Navigasjon gjennom alle fire hovedtemaer (`Skred`, `Snø`, `Vær`, `Kamera`) i `BottomNav` annonserer aktivt tema tydelig.
- [ ] `DayStrip` annonserer dato, faregrad og ventet nysnø per dag samt referansested (`Rindabotn`) forståelig og kan betjenes uten felle.
- [ ] `PointCard` leses i logisk rekkefølge (sted, høyde, vær, snø, skredvurdering uten trygghetsord) og kan lukkes enkelt.
- [ ] Alle lagbrytere (`LayerSwitch`, ekte `<input type="checkbox">`) annonserer navn og på/av-tilstand i både temapaneler og `Kartvalg`.

## Registrering av funn
- Rapporter sammendrag, testede enheter (modell, OS-versjon, nettleserversjon) og eventuelle skjermbilder/videoer i et nytt GitHub-issue eller i PR-en for oppfølgingsfikser.
- Oppdater `docs/specs/10-3d-terreng-og-navigasjon.md` (ytelsesforbehold og eventuell endring av `maxPitch`) med faktiske FPS-observasjoner.
- Oppdater `docs/specs/12-redesign-web-og-mobil.md` (sjekkliste/avvik for mobilskall, `BottomSheet`, `safe-area-inset` og skjermleser) og opprett egne `fix`-oppgaver ved behov.

## Acceptance Criteria
- [ ] Hele sjekklisten (punkt 1–7) er gjennomført på minst én fysisk iPhone (iOS Safari) og én fysisk Android-telefon (Chrome) mot HTTPS-miljø
- [ ] Enhetsdetaljer (modell, OS, nettleser) og opplevd FPS i 3D (inkl. vurdering av `maxPitch: 60°` dersom `< 30 FPS` på mellomklasse Android) er loggført
- [ ] Alle funn er dokumentert i PR/issue samt i Spec 10 og/eller Spec 12, og kritiske feil er utbedret eller opprettet som egne oppfølgingsoppgaver
