# Spec 06: Autentisering, testbrukere og database (Fase 2)

**Status:** Planned (ikke påbegynt i v1)  
**Fase:** 2  
**Backlog:** `task-6`

## Mål
Legge til brukerkontoer, favoritter/innstillinger og geografisk database for senere tracking og værhistorikk – helt på gratisnivå.

## Valgt løsning (Alternativ B)
- **Firebase Authentication** (Spark gratisnivå, ~50K MAU, settes ikke på pause, best støtte for Android/Pixel Watch).
- **Neon PostgreSQL + PostGIS** (gratisnivå, skalerer til 0, database branching for dev/test).

## Arkitektur
- Klient logger inn med Firebase Auth (Google og/eller e-post/passord).
- Next.js API-ruter verifiserer Firebase ID-token (JWT) server-side.
- `firebase_uid` lagres som unik nøkkel i `users`-tabellen i Neon Postgres.
- PostGIS-kolonner (`geography(Point, 4326)`, `geography(LineString, 4326)`) brukes for stasjoner, observasjoner og fremtidige GPS-spor.

## Testbrukere og isolasjon
- Lokal dev og CI bruker **Firebase Auth Emulator** + en egen **Neon test branch**.
- Seed-script oppretter deterministiske testbrukere (f.eks. `test-skier@example.test`) – passord/nøkler ligger i env vars / GitHub Secrets.
- Ingen E2E-testbrukere skal noen gang eksistere i produksjon.

## Akseptansekriterier (når oppgaven startes)
- [ ] Firebase Auth Emulator kjører lokalt og i CI.
- [ ] Migreringer i Neon oppretter `users` og PostGIS-extension.
- [ ] Beskyttede API-endepunkter avviser forespørsler uten gyldig token (401).
- [ ] Integrasjonstester dekker innlogging/token-verifisering og brukerisolasjon.
