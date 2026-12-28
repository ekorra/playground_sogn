---
id: task-048
title: GPX-eksport, GPX-import og delbar lenke for skiruter
status: To Do
priority: high
labels:
  - ux
  - map
milestone: "M2: UX & lokal lagring"
dependencies:
  - task-047
---

## Description
La brukeren flytte ruter mellom PC og mobil, og ta sikkerhetskopi, uten innlogging. Ruter kan eksporteres og importeres som GPX eller deles med en lenke som inneholder hele ruta. Bruker samme feature switch som `task-047`.

Se fullstendig spesifikasjon: `docs/specs/23-ruter-tegning-og-lagring.md` (del 4).

## Implementation Notes
- Ruta ligger etter `#` i lenken, slik at den ikke sendes til serveren. Les den før første `syncUrlWithState`, som ellers fjerner den.
- Behandle GPX-filer og lenker som ukjent inndata: valider alt, og vis navn bare som tekst.
- Ikke sett `roadmap: true` før funksjonen slippes.

## Acceptance Criteria
- [ ] En rute kan eksporteres som gyldig GPX 1.1 og importeres igjen med samme navn og punkter
- [ ] Import støtter `<trk>` og `<rte>`, forenkler lange spor med beskjed og avviser ugyldige filer uten å endre lagrede ruter
- [ ] Delbar lenke viser ruta som forhåndsvisning og lagrer den først når mottakeren velger det
- [ ] For lange lenker lages ikke, og brukeren tilbys GPX i stedet
- [ ] Ødelagte lenker gir en forståelig melding og et kart som virker
- [ ] Enhetstester etter Spec 23, og grønn `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og eksisterende `npm run test:e2e`
