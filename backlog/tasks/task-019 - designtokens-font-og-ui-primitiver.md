---
id: task-019
title: Designtokens, skrift og UI-primitiver
status: To Do
priority: high
labels:
  - design
  - ux
milestone: "M6: Redesign web & mobil"
dependencies:
  - task-017
---

## Description
Legg grunnlaget for nytt uttrykk: farger som tokens, Schibsted Grotesk som skrift, ett ikonsett og et lite sett gjenbrukbare komponenter. Komponentene tas i bruk fra `task-020`. Denne oppgaven skal ikke endre dagens paneler.

Se spesifikasjon: `docs/specs/12-redesign-web-og-mobil.md`, «Designsystem» (alle verdier, størrelser og ikonstier).

## Implementation Notes
1. **Tokens:** `@theme` i `src/app/globals.css` med navnene fra specen. Bruk `--color-outline` (`#6F838B`) for bryter i av-stilling, ikke `#8C9EA5` fra skissene, som har for lav kontrast.
2. **Skrift:** `next/font/google` i `src/app/layout.tsx`, eksponert som `--font-sans`. Bygging krever nett til Google Fonts. Test at Docker-bygget og CI får hentet fonten. Hvis ikke, bruk `next/font/local`.
3. **Ikke bytt `body`-farger ennå.** Dagens paneler forutsetter mørk bakgrunn og lys tekst. Det gjøres i `task-020`.
4. **Komponenter i `src/components/ui/`:** `Icon`, `IconButton`, `SegmentedControl`, `LayerSwitch`, `DangerBadge`, `StatusNote`, `Card`. `SnowBars` lages i `task-023`.
5. `LayerSwitch` er en ekte `<input type="checkbox">`, visuelt skjult med synlig bryter. **Ikke `role="switch"`**, siden e2e-testene bruker `getByRole("checkbox")`. Støtter eget tilgjengelig navn (`accessibleName`) når synlig tekst er kortere.
6. `DangerBadge` bruker `DANGER_LEVEL_META`. Navnet er «Faregrad 3: Betydelig», som e2e sjekker i dag.
7. **Oversikt for kontroll:** lag en intern side `src/app/dev/ui/page.tsx` som viser alle komponenter i alle tilstander. Den skal gi `notFound()` når `APP_ENV` er `production`.

## Tilstander som må finnes på hver komponent
Normal, hover (bare når `(hover: hover)`), fokus fra tastatur, trykket/valgt, deaktivert. `StatusNote`: laster, feil med handling, utdatert, tom, ikke konfigurert.

## Tester
- Enhet: navn og tilstand for hver komponent. Repoet har ikke testbibliotek for React i dag. Test ren logikk (klassevalg, navn) uten ny avhengighet, eller avklar `@testing-library/react` med brukeren.
- Kontrasttest: ren funksjon som regner ut kontrast for parene i spec-tabellen og krever 4,5 : 1 for tekst og 3 : 1 for kontroller.

## Acceptance Criteria
- [ ] Alle tokens fra specen finnes og virker som Tailwind-klasser
- [ ] Schibsted Grotesk lastes fra eget domene, uten kall til Google i nettleseren
- [ ] Alle komponenter finnes med alle tilstander på `/dev/ui`, og siden er utilgjengelig i produksjon
- [ ] Alt kan betjenes med tastatur, og fokus er synlig på lys og mørk flate
- [ ] Kontrasttesten passerer
- [ ] Dagens UI ser likt ut, bortsett fra skriften
- [ ] `lint`, `typecheck`, `test`, `build` og `test:e2e` er grønne uten endringer i `e2e/`
