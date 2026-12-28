---
id: task-044
title: Server-side caching og lagring av Varsom-varsler i Neon DB
status: To Do
priority: low
labels:
  - phase-2
  - avalanche
  - db
  - caching
milestone: "M3: Auth & DB (Phase 2)"
dependencies:
  - task-007
  - task-043
  - task-062
---

## Description
Lagre og cache Varsom-skredvarsler i vår egen Neon PostgreSQL-database slik at Cloud Run-instanser deler én felles cache og vi unngår unødvendig trafikk mot Varsom API-et ved kalde starter og flere samtidige brukere.

> **Merk:** Denne saken er en foreløpig backlog-oppgave som skal **spesifiseres nærmere senere** (egen spec før implementering, jf. `AGENTS.md §3`).

## Foreløpige punkter til senere spesifisering
- Datamodell i Neon DB (f.eks. tabell `varsom_forecasts` nøklet på `region_id` + `valid_date` / `publish_time`, med lagret normalisert JSON-payload og `fetched_at`, samt eventuell generell `api_cache` med `expires_at`).
- Alltid **L1 (`MemoryCache` i RAM) foran L2 (Neon DB)** slik at trafikk ikke vekker Neon unødvendig og gratisnivåets compute-timer spares.
- Oppdateringsstrategi: on-demand stale-while-revalidate mot DB (samme `nextWarningTime` / kl. 10 / kl. 16-logikk som `task-043`) og/eller lettvekts planlagt jobb.
- **Hentestedet må få svar fra NVE:** 2026-12-28 fikk Cloud Run tidsavbrudd mot Varsom, Regobs og seNorge GTS samtidig som NVE svarte normalt fra en vanlig nettleser (se Spec 25). **Besluttet retning:** Test en lettvekts **GitHub Actions cron-jobb** (eller annen region) som neste steg etter `task-062` for å fylle Varsom/Regobs i Neon DB. Klientens reservehenting (Spec 25) skal aldri skrive uverifiserte data rett inn i delt DB-cache.
- Mulighet for å beholde historiske skredvarsler i DB til senere analyse / timelapse (`task-008`).
- Sikre at ansvarsfraskrivelse, kreditering og `isWarningExpired`-sjekk alltid opprettholdes.

## Acceptance Criteria
- [ ] Detaljert spesifikasjon skrevet og godkjent i `docs/specs/` før implementering starter
- [ ] Drizzle-tabell og migrering for lagring av Varsom-varsler i Neon DB
- [ ] `/api/avalanche/forecast` leser fra og oppdaterer DB-cache før kall til Varsom API
- [ ] Enhets- og integrasjonstester verifiserer cache-hit, oppfrisking ved publiseringsvindu/utløp og fallback ved feil
