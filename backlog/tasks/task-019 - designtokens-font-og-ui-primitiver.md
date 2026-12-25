---
id: task-019
title: Designtokens, skrift og UI-primitiver
status: Done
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
2. **Skrift:** `next/font/google` (`Schibsted_Grotesk`, variable font 400–900) i `src/app/layout.tsx`, koblet til `--font-sans` via `@theme inline` i `src/app/globals.css`. Verifisert i GitHub Actions CI-bygg.
3. **Ikke bytt `body`-farger ennå.** Dagens paneler forutsetter mørk bakgrunn og lys tekst (`bg-slate-950 text-slate-100`). Det gjøres i `task-020`.
4. **Komponenter i `src/components/ui/`:** `Icon`, `IconButton`, `SegmentedControl`, `LayerSwitch`, `DangerBadge`, `StatusNote`, `Card` (med rene hjelpefunksjoner i `src/lib/ui/tokens.ts` og `src/lib/ui/primitives.ts`). `WeatherIcon.tsx` står urørt. `SnowBars` lages i `task-023`.
5. `LayerSwitch` er en ekte `<input type="checkbox">` (dekker bryterflaten med `opacity-0`), **ikke `role="switch"`**, siden e2e-testene bruker `getByRole("checkbox")`. Støtter eget tilgjengelig navn (`accessibleName`) når synlig tekst er kortere, og kobler hjelpetekst via `aria-describedby` utenfor `<label>` så tilgjengelig navn forblir rent.
6. `DangerBadge` bruker `DANGER_LEVEL_META` med `role="img"`. Navnet er «Faregrad 3: Betydelig», som e2e sjekker i dag. Faregrad 1–3 bruker `ink` som tekstfarge, 4–5 bruker `surface`, og 0/tom («–») bruker `fill-strong` med `ink`.
7. **Oversikt for kontroll:** intern side `src/app/dev/ui/page.tsx` (`export const dynamic = "force-dynamic"`, `notFound()` når `process.env.APP_ENV === "production"`) med `UiShowcase.tsx` som viser alle tokens, typografi, ikoner og komponenter i alle tilstander. `APP_ENV=production` er satt i `.github/workflows/deploy-cloud-run.yml`.

## Tilstander som må finnes på hver komponent
Normal, hover (bare når `(hover: hover)` — innebygd i Tailwind v4), fokus fra tastatur (`.ui-focus-ring` / `.ui-focus-ring-on-ink`), trykket/valgt, deaktivert. `StatusNote`: laster, feil med handling, utdatert, tom, ikke konfigurert.

## Tester
- Enhet: rene Vitest-tester i `tests/unit/ui-primitives.test.ts` og `tests/unit/design-tokens.test.ts` (ingen `@testing-library/react` eller nye avhengigheter i `package.json`).
- Kontrasttest: ren funksjon i `src/lib/ui/tokens.ts` som regner ut WCAG 2.2-kontrast for parene i spec-tabellen og `DANGER_LEVEL_META`, og krever 4,5 : 1 for tekst og 3,0 : 1 for kontroller (samt verifiserer at skissefargen `#8C9EA5` feiler).

## Acceptance Criteria
- [x] Alle tokens fra specen finnes og virker som Tailwind-klasser
- [x] Schibsted Grotesk lastes fra eget domene, uten kall til Google i nettleseren
- [x] Alle komponenter finnes med alle tilstander på `/dev/ui`, og siden er utilgjengelig i produksjon
- [x] Alt kan betjenes med tastatur, og fokus er synlig på lys og mørk flate
- [x] Kontrasttesten passerer
- [x] Dagens UI ser likt ut, bortsett fra skriften
- [x] `lint`, `typecheck`, `test`, `build` og `test:e2e` er grønne uten endringer i `e2e/`
