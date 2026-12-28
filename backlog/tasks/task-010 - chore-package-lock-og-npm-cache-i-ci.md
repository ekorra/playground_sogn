---
id: task-010
title: Chore – Committe package-lock.json og aktivere npm-cache i CI
status: In Progress
priority: low
labels:
  - infra
milestone: "M1: Stack & Foundation"
---

## Description
`package-lock.json` mangler foreløpig i repoet (kunne ikke genereres fra Antigravity remote VM uten tilgang til `registry.npmjs.org`). Derfor er `cache: npm` midlertidig deaktivert i `.github/workflows/ci.yml`.

Når `package-lock.json` committes lokalt (eller via en maskin med npm-tilgang), kan vi aktivere `cache: npm` igjen for raskere og mer deterministiske CI-kjøringer (med `npm ci`).

## Acceptance Criteria
- [x] Kjøre `npm install` lokalt og committe generert `package-lock.json` via ny branch og PR
- [x] Aktivere `cache: npm` i begge `actions/setup-node@v4`-stegene i `.github/workflows/ci.yml`
- [ ] Verifisere at `Lint, Typecheck, Tests & Build` og `E2E Smoke Tests (Playwright)` kjører grønt med `npm ci` og npm-cache
