---
id: task-047
title: Tegne og lagre skiruter i nettleseren bak feature switch
status: Done
priority: high
labels:
  - ux
  - map
  - localstorage
milestone: "M2: UX & lokal lagring"
dependencies:
  - task-018
  - task-021
  - task-045
roadmap: true
roadmap_title: "Tegne og lagre skiruter"
roadmap_summary: "Tegn din egen skirute i kartet, se lengde og høydeprofil, og del den som lenke eller GPX-fil. Rutene lagres i nettleseren din."
roadmap_order: 5
---

## Description
La brukeren tegne en skirute i kartet, gi den navn, lagre den i nettleseren og åpne, endre eller slette den senere. Ingen innlogging kreves. Funksjonen er skjult bak en feature switch som slås på per nettleser med `?labs=ruter`.

Se fullstendig spesifikasjon: `docs/specs/23-ruter-tegning-og-lagring.md` (del 1–3).

## Implementation Notes
- **Bryter:** `src/config/features.ts` og `playground_sogn:features:v1`. Les `labs` før første `syncUrlWithState`, som fjerner ukjente parametere.
- **Lagring:** følg mønsteret i `favorites.ts` og `useFavorites.ts`, men ta sikkerhetskopi av uleselig data før skriving og vis feil når lagring mislykkes.
- **Klikk:** i tegnemodus må både `handleMapClick` og de egne klikkhåndtererne til Regobs, kamera og vegvær vike for tegningen.
- **Veikart:** ikke sett `roadmap: true` før funksjonen slippes. `/roadmap` er offentlig.
- **Beskyttet `e2e/`-mappe:** ikke opprett eller endre filer der uten eksplisitt godkjenning fra brukeren.

## Acceptance Criteria
- [x] `?labs=ruter` slår funksjonen på og `?labs=-ruter` slår den av, valget huskes, og lagrede ruter beholdes når den slås av
- [x] Med bryteren av er grensesnitt og klikkoppførsel uendret
- [x] Ruter kan tegnes med mus og berøring, i 2D og 3D, med flytting, innsetting og sletting av punkter samt angre og gjør om
- [x] Klikk i tegnemodus åpner verken punktkort, observasjoner eller kameraer
- [x] Ruter lagres med navn og kan åpnes, endres, gis nytt navn og slettes med angremulighet
- [x] Utkast overlever oppfriskning, og mislykket lagring vises til brukeren
- [x] Ruta forblir synlig ved bytte av bakgrunnskart, tema og 2D/3D
- [x] Rutelisten forteller at rutene bare er lagret i denne nettleseren
- [x] Enhetstester etter Spec 23, og grønn `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og eksisterende `npm run test:e2e`
- [x] `AGENTS.md` §8 (klikk-prioritet) og `docs/architecture.md` er oppdatert
