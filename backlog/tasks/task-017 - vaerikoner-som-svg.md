---
id: task-017
title: Værikoner som SVG i stedet for emoji
status: To Do
priority: medium
labels:
  - weather
  - design
milestone: "M2: MVP Sogndal Ski Web App"
dependencies:
  - task-003
---

## Description
Værsymbolene er emoji. Tåke (`🌫️`) vises som en grå firkant på macOS, ikonene ser ulike ut på hver plattform, og lettskyet natt vises med sol. Bytt til egne SVG-ikoner som følger tekstfargen.

Se spesifikasjon: `docs/specs/11-datakvalitet-posisjon-dato-og-vindkast.md`, del 4 (typen `WeatherIconId`, mappingregler og utgangspunkt for stier).

## Implementation Notes
1. `src/lib/weather/symbols.ts`: bytt `icon: string` med `iconId: WeatherIconId`. Behold alle norske etiketter.
2. `_night` og `_polartwilight` gir månevarianten for `clearsky`, `fair` og `partlycloudy`.
3. Ny `src/components/ui/WeatherIcon.tsx`. `role="img"` med norsk navn, eller `aria-hidden` når `decorative` er satt.
4. Bytt bruken i `WeatherDetailPanel.tsx` (nå-vær og timeraden).
5. Oppdater `tests/unit/weather-symbols.test.ts`, som sjekker emoji i dag.

Snø, regn og sludd må kunne skilles uten farge. Se på dem i 22 px, som er minste størrelse i bruk.

## Acceptance Criteria
- [ ] Ingen emoji igjen i `symbols.ts` eller i værvisningen
- [ ] Alle koder i `BASE_SYMBOL_MAP` med alle tre endelser gir gyldig `iconId`, og ukjent kode gir `unknown`
- [ ] Natt vises med måne for klart, lettskyet og delvis skyet
- [ ] Hvert ikon har norsk navn for skjermleser, uten dobbel opplesing når teksten står ved siden av
- [ ] Ingen nye avhengigheter
- [ ] `lint`, `typecheck`, `test`, `build` og `test:e2e` er grønne uten endringer i `e2e/`
