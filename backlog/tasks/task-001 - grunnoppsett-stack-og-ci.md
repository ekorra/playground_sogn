---
id: task-001
title: Grunnoppsett – Next.js, MapLibre, Vitest, beskyttet E2E og CI/CD
status: In Progress
priority: high
labels:
  - mvp
  - infra
  - testing
milestone: "M1: Stack & Foundation"
---

## Description
Sett opp teknologistack, arkitektur- og testdokumentasjon, feature-spesifikasjoner, `Backlog.md`, Next.js (TypeScript) + MapLibre GL JS skjelett, Vitest (enhets- og integrasjonstester), beskyttet `e2e/`-mappe (Playwright), Dockerfile og GitHub Actions CI/CD for Cloud Run.

## Acceptance Criteria
- [x] `AGENTS.md`, `docs/architecture.md` og `docs/testing-strategy.md` er opprettet
- [x] Feature-spesifikasjoner `docs/specs/01..08` er opprettet
- [x] `backlog/` er strukturert i Backlog.md-format med én task per datakilde/feature
- [x] Next.js + MapLibre skjelett, Vitest-tester, beskyttet `e2e/`-oppsett, Dockerfile og GitHub Actions workflows er på plass
- [ ] Kjøre `npm install`, `npm run lint`, `npm run typecheck`, `npm run test` og `npm run build` grønt (blokkert i VM uten tilgang til `registry.npmjs.org` – kjøres lokalt/i GitHub Actions ved første push)
