---
id: task-039
title: Offentlig feature-tavle (/roadmap) fra opt-in backlog-metadata
status: In Progress
priority: medium
labels:
  - ux
  - design
milestone: "M6: Redesign web & mobil"
---

## Description
Legg til en statisk generert `/roadmap`-side som viser brukervendte funksjoner fra `backlog/tasks/*.md` via opt-in frontmatter (`roadmap: true`, `roadmap_summary`, valgfri `roadmap_title` og `roadmap_order`). Siden skal fungere helt uten GitHub-tilgang den dagen repoet blir privat, og hvert kort skal ha stabil `task-XXX`-ID klargjort for fremtidig stemmegivning.

Se spesifikasjon: `docs/specs/17-roadmap-feature-tavle.md`.

## Acceptance Criteria
- [ ] Spesifikasjon i `docs/specs/17-roadmap-feature-tavle.md`
- [ ] Parser og validering i `src/lib/roadmap/` som kun leser frontmatter (aldri brødtekst) og filtrerer på `roadmap: true`
- [ ] Statisk generert `/roadmap`-side med Planlagt, Pågår og Levert, kategorifilter, nøytral infolinje om kommende stemmegivning og «Tilbake til kartet»-lenke
- [ ] Diskret lenke til `/roadmap` nederst i **Kartvalg** (både `MapControls` og `MobileKartvalgPanel`)
- [ ] Planlagte brukervendte oppgaver (`task-033`, `task-011`, `task-008`, `task-009`) merket med `roadmap: true` og ikke-teknisk `roadmap_summary`
- [ ] Enhetstester i `tests/unit/roadmap.test.ts` inkl. validering av alle publiserte oppgaver i `backlog/tasks/`
- [ ] Dokumentasjon oppdatert (`README.md`, `AGENTS.md`) og grønn CI (`Lint, Typecheck, Tests & Build` + `E2E Smoke Tests (Playwright)`)
