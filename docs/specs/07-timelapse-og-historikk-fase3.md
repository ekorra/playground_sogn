# Spec 07: Timelapse-bilder og værsnapshots (Fase 3)

**Status:** Planned (ikke påbegynt i v1)  
**Fase:** 3  
**Backlog:** `task-008`

## Mål
Lagre periodiske snapshots av utvalgte kameraer samt temperatur-/værdata over tid slik at brukeren kan se utvikling (f.eks. siste 24t / 7 dager) og spille av **timelapse**.

## Planlagt gratis-arkitektur
- **Cloud Scheduler** (3 gratis jobber/mnd) trigger en **Cloud Run Job** eller sikret API-rute.
- **Cloudflare R2** (10 GB gratis, **0 kr utgående trafikk**) for lagring av JPEG-snapshots og genererte timelapse-videoer/frames.
- **Neon PostgreSQL** for tidsserier (`weather_snapshots`, `camera_snapshots`) med indekser på `(source_id, captured_at)`.

## Retensjon og kostnadskontroll
- Automatisk sletting av råbilder eldre enn f.eks. 14 dager (holde oss godt under 10 GB på R2).
- Rate limiting og kun hente bilder fra kilder der lagring/bruk er tillatt.

## Akseptansekriterier (når oppgaven startes)
- [ ] Planlagt jobb lagrer vær- og kamerasnapshots idempotent.
- [ ] API for å hente historikk og snapshot-liste per stasjon/kamera.
- [ ] Enkel tidsvelger/slider i UI for å bla gjennom bilder og se temperaturkurve.
