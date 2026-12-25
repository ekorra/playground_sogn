---
id: task-020
title: Appskall for web – temameny, sidepanel og kartknapper
status: To Do
priority: high
labels:
  - ux
  - design
  - map
milestone: "M6: Redesign web & mobil"
dependencies:
  - task-018
  - task-019
---

## Description
Erstatt de flytende boksene med fast oppsett på skjermer fra 1024 px: temameny (80 px), panel (380 px) og kart i resten. Dagens paneler **flyttes** inn i temaene med nytt ytre. Innholdet bygges om i `task-022`–`task-026`.

Se spesifikasjon: `docs/specs/12-redesign-web-og-mobil.md`, «Sideoppbygging → Web» og bildene `web-*.jpg`.

## Plassering i denne oppgaven

| Tema | Innhold fra dag én |
| :--- | :--- |
| Skred | `AvalancheForecastCard`, bratthet og utløp fra `LayerControlPanel`, `RegobsLayerControls` med liste |
| Snø | `SnowLayerControls` |
| Vær | `SkiSpotBar`, Frost-bryteren |
| Kamera | `VegvesenLayerControls` |
| Kartvalg (knapp på kartet) | Bakgrunnskart, terrengskygge, «Tilbake til Sogndal» |
| 3D (knapp på kartet) | `Terrain3DControls` |
| Logg inn (nederst i menyen) | `AuthStatus` i et kort |
| Nederst på kartet | Detaljpanelene, uendret |

## Implementation Notes
1. **Komponenter:** `src/components/shell/ThemeNav.tsx`, `DesktopShell.tsx`, `MapControls.tsx`, og `src/config/themes.ts`. `useMediaQuery` i `src/hooks/`.
2. **Kartet ligger ved siden av panelet**, ikke under. Containeren endrer størrelse: bruk `ResizeObserver` → `map.resize()`.
3. **Under 1024 px** beholdes dagens oppsett til `task-021` er ferdig, slik at `main` hele tiden kan brukes på telefon. Kartet må ikke monteres på nytt ved bytte.
4. **Farger:** bytt `body` til `surface`/`ink`. Panelene som flyttes, må få lyse farger samtidig. Bytt `slate-*` og `sky-*` med tokens i alle komponentene i tabellen. `*_META.badgeClass` i `src/config/avalanche.ts`, `vegvesen.ts` og `local-cameras.ts` er laget for mørk bakgrunn og må justeres, inkludert kontrast.
5. **Tekst under 12 px** fjernes i komponentene som berøres (`text-[9px]`, `text-[10px]`, `text-[11px]`).
6. **Zoom og kompass:** egne knapper i stedet for `NavigationControl`. `ScaleControl` beholdes nederst til venstre på kartet.
7. **`AuthStatus`** beholder alle fire tilstander og `data-testid`. Når Firebase ikke er konfigurert, skjules «Logg inn» helt i stedet for å vise en teknisk melding.
8. **URL:** `tema` får virkning. Temabytte bruker `replaceState`, ikke ny historikk.
9. **Ingen søkefelt eller dagstripe** før de virker (`task-028`, `task-030`).
10. Er `feat/build-version-info` merget, beholdes `data-testid="app-version"` og plasseres i Kartvalg.

## Tilgjengelighet
- `<nav aria-label="Temaer">`, `<main>` rundt kartet, panelet som `<section>` med temaets navn som overskrift.
- Tabrekkefølge: meny → panel → kartknapper → kart.
- Kort fra kartknapper lukkes med `Escape` og ved klikk utenfor, og fokus går tilbake til knappen.
- `Escape` må fortsatt lukke `CameraModal` og avslutte «Roter & vipp».

## E2E (beskyttet, krever godkjenning først)
Endringen må ligge i samme PR, ellers blir CI rød. Be om godkjenning for nøyaktig dette:

| Fil | Endring |
| :--- | :--- |
| `map-layers.spec.ts` | Klikk «Kartvalg» før bakgrunnskart, også etter `reload()`. Bratthet og utløp ligger i Skred, som er åpent fra start |
| `weather.spec.ts` | Klikk temaet «Vær» (`exact: true`) i to tester |
| `vegvesen.spec.ts` | Klikk temaet «Kamera» i tre tester |
| `auth.spec.ts` | Klikk «Logg inn» først |

Testen klikker kartet i `position: { x: 640, y: 360 }` **relativt til containeren**. Kartet er 820 px bredt på 1280 px skjerm, så punktet er fortsatt innenfor. Pass på at ingen kort ligger der.

## Acceptance Criteria
- [ ] Oppsettet stemmer med `web-skred.jpg` på 1440 × 900 (uten dagstripe, søk og punktkort)
- [ ] Alle funksjoner fra i dag kan nås på 1024, 1280 og 1440 px
- [ ] Ingen overlapp eller vannrett rulling på 1024 × 768 og 1280 × 720
- [ ] Kartet monteres ikke på nytt ved temabytte eller endring av vindusbredde
- [ ] Aktive lag beholdes ved temabytte
- [ ] `tema` i URL gjenoppretter riktig tema, og standard URL er tom
- [ ] Dagens oppsett virker fortsatt under 1024 px
- [ ] E2E er endret bare etter godkjenning, og alle sjekker er grønne
