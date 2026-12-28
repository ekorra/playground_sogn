---
id: task-038
title: Oppgrader GitHub Actions fra Node.js 20 til nyere major-versjoner
status: In Progress
priority: low
labels:
  - ci
  - chore
milestone: "M1: Grunnmur og CI"
dependencies:
  - task-001
---

## Description
GitHub Actions har advart om utfasing av Node.js 20 som kjøretidsmiljø for actions. Alle actions i `.github/workflows/ci.yml` og `.github/workflows/deploy-cloud-run.yml` må oppgraderes til nyere major-versjoner (som kjører på nyere Node-runtime, f.eks. Node.js 24) for å fjerne deprecation-advarsler og unngå fremtidige brudd i CI og Cloud Run-deploy.

## Actions som må oppgraderes

| Action | Nåværende tag | Brukt i (linjer) | Siste observerte release (des. 2026) |
| :--- | :--- | :--- | :--- |
| `actions/checkout` | `@v4` | `.github/workflows/ci.yml` (l. 20, 59, 126)<br>`.github/workflows/deploy-cloud-run.yml` (l. 24) | `v7.0.1` (`@v7`) |
| `actions/setup-node` | `@v4` | `.github/workflows/ci.yml` (l. 63, 129) | `v7.2.0` (`@v7`) |
| `actions/upload-artifact` | `@v4` | `.github/workflows/ci.yml` (l. 89, 152) | `v7.0.2` (`@v7`) |
| `google-github-actions/auth` | `@v2` | `.github/workflows/deploy-cloud-run.yml` (l. 52) | `v3.1.0` (`@v3`) |
| `google-github-actions/deploy-cloudrun` | `@v2` | `.github/workflows/deploy-cloud-run.yml` (l. 60) | `v3` (`@v3`) |

## Implementation Notes
- Les release notes og `action.yml` (`runs.using`) for hver action før oppgradering for å fange opp eventuelle breaking changes i inputs/outputs (f.eks. `include-hidden-files` på `upload-artifact`, `workload_identity_provider` på `google-github-actions/auth`, og `source`/`env_vars`/`flags`/`outputs.url` på `google-github-actions/deploy-cloudrun`).
- Verifiser ved behov om `node-version: 22` i `ci.yml` fortsatt er ønsket runtime for app-bygg/test (den er uavhengig av action-runtime-en, men kan vurderes separat).
- Siden `e2e/` ikke berøres, holdes `e2e/` urørt. Endringen utløser full CI og ny Cloud Run-deploy ved merge til `main`, slik at både `ci.yml` og `deploy-cloud-run.yml` verifiseres i praksis.
- Vurder om actions skal pinnes på major-tag (som i dag, f.eks. `@v7`/`@v3`) i tråd med repoets nåværende konvensjon.

## Acceptance Criteria
- [x] Alle 5 actions (`actions/checkout`, `actions/setup-node`, `actions/upload-artifact`, `google-github-actions/auth`, `google-github-actions/deploy-cloudrun`) er oppgradert i `.github/workflows/ci.yml` og `.github/workflows/deploy-cloud-run.yml` (eventuelle breaking changes er håndtert)
- [x] `.github/workflows/ci.yml` (`Lint, Typecheck, Tests & Build` og `E2E Smoke Tests (Playwright)`) kjører grønt uten Node.js 20 deprecation-advarsler
- [ ] `.github/workflows/deploy-cloud-run.yml` kjører grønt på `main` (inkl. post-deploy smoke-verifisering av `/api/health`, `/dev/ui` og `/api/places`) uten Node.js 20 deprecation-advarsler
- [x] Ingen resterende referanser til gamle major-tags med Node.js 20-runtime i `.github/workflows/`
