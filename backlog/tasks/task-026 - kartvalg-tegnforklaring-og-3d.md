---
id: task-026
title: Kartvalg, kompakt tegnforklaring og 3D for finger
status: Done
priority: medium
labels:
  - map
  - 3d
  - ux
milestone: "M6: Redesign web & mobil"
dependencies:
  - task-013
  - task-021
---

## Description
Samle bakgrunnskart, alle lagbrytere og sjeldne valg i «Kartvalg». Gjør tegnforklaringen om til én kompakt rad per aktivt lag, øverst på kartet. Tilpass 3D-kontrollene til telefon, der dagens hjelp bare beskriver mus og tastatur.

Se spesifikasjon: `docs/specs/12-redesign-web-og-mobil.md`, «Temaene → Kartvalg, tegnforklaring og 3D», og bildene `web-kamera-3d.jpg`, `web-sno.jpg` og `mobil-kartvalg.jpg`.

## Del 1: Kartvalg
- Åpnes fra knapp på kartet. Kort på web, ark i full høyde på mobil. Region: `Kartlag og bakgrunnskart`.
- Bakgrunnskart som radioknapper (`Topokart`, `Gråtone`, `Toporaster` som tilgjengelige navn).
- **Alle lag samlet:** snøkart, bratthet, utløpssoner, Regobs, værstasjoner, webkameraer, vegvær. Samme tilstand som i temaene.
- Styrke for hvert aktivt rasterlag.
- Terrengskygge, «Tilbake til Sogndal», kilder og eventuelt versjon.
- Terrengskygge ligger i dag bare i `useState`. Legg den i URL som `skygge=1`, slik at delte lenker viser det samme.

## Del 2: Tegnforklaring
- `MapLegend` viser navn, vannrett fargeskala og av-knapp per lag. Region: `Tegnforklaring`.
- Skalaene hentes fra eksisterende konstanter. Grenseverdiene står under fargen: `0 1 25 50 100 150 200 300` cm, og `27° 30° 35° 40° 45°` med «mer enn 45°» i navnet for skjermleser.
- Utløp viser Kort, Middels, Langt. De tre blåtonene ligner på snøskalaen, så navnet på laget må alltid stå.
- e2e sjekker teksten `27–30°` og `Kort utløp`. Behold hele intervallet som skjermlesertekst, eller få godkjenning til å endre testen.
- Mobil: ett lag synlig og «+ 1 til» som åpner resten.

## Del 3: 3D
| | Web | Mobil (`(pointer: coarse)`) |
| :--- | :--- | :--- |
| Himmelretning, nord opp | Ja | Ja |
| Vinkel: Topp, Skrå, Horisont | Ja | Ja |
| Skyvekontroll for vinkel | Ja | Nei |
| Roter ±45° | Ja | Nei, vri med to fingre |
| 360° sveip | Ja | Ja |
| 1,0x / 1,3x | Ja | Ja, under «Mer» |
| Panorer / Roter & vipp | Ja | Nei |
| Hjelp | Mus og tastatur | «Vri med to fingre for å rotere. Dra to fingre opp eller ned for å vippe.» |

- Kontroller at `touchPitch` og `touchZoomRotate` er på. Orbit-logikken lytter på alle pekere og slår av `dragPan`. Den skal aldri kunne aktiveres på berøringsskjerm.
- Trykk på kartet i 3D må treffe riktig punkt i terrenget, også ved 75°.
- Ytelse: mål på en middels Android-telefon. Faller den under 30 bilder i sekundet, senk `maxPitch` til 60° på mobil og noter det i Spec 10.
- `1.3x` gir falskt inntrykk av bratthet. Behold forklaringen fra `TERRAIN_EXAGGERATION_OPTIONS`, og vis «Høydene er forsterket» på kartet når den er på.

## Bevares for `terrain-3d.spec.ts`
Region `3D-terreng og navigasjon`, `data-testid="terrain-3d-toggle"` med `aria-pressed`, «Ser mot N · 0°», gruppene `Høydeoverdrivelse` og `Venstreklikk-modus`, alle knappenavn, og krediteringen `Mapzen / AWS Open Data` bare når terreng brukes. Kortet må ikke dekke området x 480–620, y 290–360 på 1280 × 800, der testen drar i kartet.

## Notater fra gjennomføring
- **Mobil Kartvalg-ark:** Beholder åpning i `half`-høyde (utvidbar til `full` med håndtak) for å bevare `e2e/tests/mobile-shell.spec.ts` uendret.
- **Ytelsesmåling Android:** Fysisk mellomklasse Android-telefon er ikke tilgjengelig i VM/CI; `maxPitch: 80` beholdes inntil reell FPS-måling, og forbeholdet er dokumentert i Spec 10.
- **Desktop `Kilder` i Kartvalg:** Bruker gjenbrukt `MapAttributionLinks` i et `<details>`-element uten å duplisere `aria-label="Kartkilder"` slik at `terrain-3d.spec.ts` treffer unikt element.

## Acceptance Criteria
- [x] Alle lag kan slås av og på fra ett sted, og tilstanden er lik i temaene
- [x] Hvert aktivt lag har tegnforklaring med av-knapp på kartet
- [x] Tegnforklaringen dekker høyst én rad på 390 px bredde
- [x] 3D kan brukes fullt ut med fingre, og hjelpen passer til enheten
- [x] Forsterket høyde er merket på kartet
- [x] Terrengskygge følger med i delte lenker
- [x] `terrain-3d.spec.ts` passerer uten endring
- [x] Spec 10 er oppdatert med mobilstyring
- [x] `lint`, `typecheck`, `test`, `build` og `test:e2e` er grønne
