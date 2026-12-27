---
id: task-040
title: Strukturert API-feillogging og dokumentert cache-strategi
status: Done
priority: medium
labels:
  - observability
  - docs
  - api
milestone: "Drift & kvalitet"
---

## Description
Ved utfall i produksjon (2026-12-27) returnerte `/api/avalanche/forecast` og `/api/snow/point` HTTP `502` etter nøyaktig ~10 s (upstream timeout mot NVE), men tomme `catch {}`-blokker i API-rutene gjorde at Cloud Run kun viste statuskode og responstid — uten oppstrøms tjeneste, feiltype eller kontekst.

Denne oppgaven legger inn en liten, strukturert JSON-logger for oppstrøms API-feil (`src/lib/log.ts`) og samler cache-strategien for alle API-ruter og direkte nettleserkilder i `docs/cache-strategi.md`, slik at drift og cache-diskusjoner kan tas uten å lese gjennom kodebasen.

## Acceptance Criteria
- [x] Strukturert logger (`src/lib/log.ts`) som skriver én-linjers JSON med `severity`, `message`, `route`, `upstream`, `errorName`, `errorMessage`, `durationMs` og valgfri `context` (kompatibel med Cloud Run `jsonPayload`)
- [x] Alle proxy-ruter under `src/app/api/` logger oppstrøms feil via `logUpstreamError` før de returnerer `502` (uten å logge hemmeligheter eller rå brukerposisjon i støylag)
- [x] Komplett cache-strategi dokumentert i `docs/cache-strategi.md` (TTL, `Cache-Control`, `X-Cache`, stale-fallback, LRU-grenser, timeout og direkte nettleser-unntak)
- [x] Enhetstester for `src/lib/log.ts` og lokal Node 22-verifisering (full `lint`/`typecheck`/`test`/`build` kjøres i CI ved push)
