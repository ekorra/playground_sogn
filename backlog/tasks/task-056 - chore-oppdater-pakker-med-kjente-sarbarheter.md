---
id: task-056
title: Chore – Oppdatere pakker med kjente sårbarheter
status: Done
priority: high
labels:
  - infra
  - security
milestone: "M1: Stack & Foundation"
dependencies:
  - task-010
---

## Description
`npm audit` meldte 22 kjente sårbarheter (2 kritiske, 6 høye, 14 moderate) etter at `package-lock.json` ble committet i task-010.

## Implementation Notes
- **Oppgradert:** `drizzle-orm` 0.41 → 0.45, `drizzle-kit` 0.30 → 0.31 og `vitest` 3 → 4. `vite` 7 er lagt til som eksplisitt dev-avhengighet, slik at vitest 4 bruker samme vite-hovedversjon som før.
- **`overrides` i `package.json`:** `postcss` (via `next`), `uuid` (via `firebase-admin`), `@grpc/grpc-js` (via `@firebase/firestore`) og `esbuild` (via `@esbuild-kit/core-utils`).
- **Ikke oppgradert:** `firebase` 13 og `firebase-admin` 14 drar inn `@firebase/*`-pakker som krever Node 24.12, mens CI og `Dockerfile` bruker Node 22. `next` 16 er en egen migrering. Overstyringene kan fjernes når disse oppgraderes.
- **npm 10 (følger med Node 22):** `npm install` krasjet med `Cannot read properties of null (reading 'edgesOut')` da låsefilen skulle beregnes på nytt for vitest 4. Låsefilen er laget med `npx npm@11 install --package-lock-only` og er verifisert med `npm ci` i npm 10.

## Acceptance Criteria
- [x] `npm audit` viser 0 sårbarheter
- [x] `npm ci` fungerer med npm 10 og Node 22, uten pakker som krever nyere Node
- [x] Grønn `npm run lint`, `npm run typecheck`, `npm run test` og `npm run build`
- [x] Ingen endringer i `e2e/`
