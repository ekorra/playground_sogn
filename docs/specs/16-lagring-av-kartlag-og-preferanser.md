# Spec 16: Lagring av kartlag og brukerpreferanser (`localStorage` + DB-synk)

**Status:** Approved / Ready for implementation  
**Fase:** 2 (UX & brukerpreferanser)  
**Backlog:** `task-033`  
**Avhengighet:** `task-007` (Firebase Auth + Neon PostgreSQL)

## Mål
Sørge for at brukerens valgte kartlag og visningsinnstillinger **huskes mellom økter** for alle brukere via `localStorage`, og **synkroniseres på tvers av enheter** (PC og mobil) i Neon PostgreSQL for innloggede brukere.

## Hva som skal lagres (`MapPreferences` v1)
Et versjonert, rent JSON-objekt (`version: 1`):
- **Kart & bakgrunn:**
  - `basemap`: `"topo" | "graatone" | "toporaster"`
  - `layers`: `("steepness" | "runout")[]`
  - `steepnessOpacity`: `0..100`
  - `runoutOpacity`: `0..100`
  - `featureLayers`: `("stations")[]`
  - `hillshadeEnabled`: `boolean` (terrengskygge / relieff, URL-parameter `skygge=1`, fungerer både i 2D og 3D)
- **Tema & temalag:**
  - `theme`: `"avalanche" | "snow" | "weather" | "cameras"`
  - `regobsEnabled`: `boolean`
  - `snowEnabled`: `boolean`
  - `snowTheme`: `"sd" | "sdfsw"` (Snødybde / Nysnø — se merknad nedenfor)
  - `snowOpacity`: `0..100`
  - `camerasEnabled`: `boolean`
  - `roadWeatherEnabled`: `boolean` (vegvær fra Statens vegvesen, URL-parameter `layers=roadweather`)
- **3D-terreng:**
  - `terrain3d`: `boolean`
- **Metadata:**
  - `version`: `1`
  - `updatedAt`: ISO-8601 tidsstempel

> **Merknad (`task-028`):** Tidligere felt `snowMode: "aggregated" | "forecast"` (`SnowMapMode`) er fjernet. Den felles dagvelgeren (`DayStrip`, Spec 13) styrer nå automatisk historikk vs. varsel på tvers av skred, snø og vær. Derfor lagres kun selve snøtemaet `snowTheme: "sd" | "sdfsw"` (snødybde eller nysnø).

*(Kartposisjon `lat`/`lng`/`zoom`, `pitch`/`bearing`, valgt dag `dag` og midlertidig valgt kartpunkt lagres **ikke** i preferanser, slik at en ren åpning av `/` alltid starter sentrert over Sogndal med dagens dato og brukerens foretrukne kartlag, mens delte lenker bruker URL-parametere.)*

## Prioritet og synkronisering ved oppstart
1. **Delte URL-lenker vinner alltid:**
   - Parametere som er eksplisitt satt i URL-en (`?base=...`, `?layers=...`, `?tema=...`, `?3d=...`, `?skygge=1` osv.) overstyrer lagrede preferanser for den økten.
2. **Ikke-innlogget bruker (kun `localStorage`):**
   - Nøkkel: `playground_sogn:preferences:v1`.
   - Ved ren åpning av `/` uten relevante URL-parametere hydreres lagene fra `localStorage`.
   - Endringer i lag/tema/3D lagres umiddelbart til `localStorage` (med trygg `try/catch` for privat nettlesermodus / full lagring og validering mot korrupt JSON).
   - **Personvern:** Kun funksjonelle UI-preferanser lokalt på enheten — ingen sporing og ingen serverlagring for ikke-innloggede brukere.
3. **Innlogget bruker (`localStorage` + Neon PostgreSQL):**
   - Ved innlogging kalles `GET /api/preferences`.
   - **Konfliktløsning:**
     - Hvis serveren har lagrede preferanser og de er nyere enn `localStorage` (eller `localStorage` er tom/standard), brukes serverens preferanser og `localStorage` oppdateres.
     - Hvis brukeren kun har lokale endringer og serveren ikke har noen ennå (`null`), synkes lokale preferanser opp til serveren med `PUT /api/preferences`.
   - Videre endringer mens brukeren er innlogget lagres umiddelbart i `localStorage` og debounces (`500 ms`) til `PUT /api/preferences`.

## Database og API (`task-007`-mønster)
1. **Database (`src/db/schema.ts` + Drizzle-migrering):**
   - Ny tabell `user_preferences`:
     - `userId`: `uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" })`
     - `preferences`: `jsonb("preferences").$type<MapPreferences>().notNull()`
     - `updatedAt`: `timestamp("updated_at", { withTimezone: true }).defaultNow().notNull()`
2. **API-endepunkter:**
   - `GET /api/preferences` — krever gyldig Firebase Bearer-token (`401` uten). Returnerer `{ preferences: MapPreferences | null, updatedAt: string | null }`.
   - `PUT /api/preferences` — krever gyldig Firebase Bearer-token (`401` uten). Validerer payload strengt (avviser ukjente/ugyldige verdier med `400`), upserter til `user_preferences` for `users.id` og returnerer `200` med lagret objekt.

## Akseptansekriterier og testkrav
- [ ] Ren hjelpemodul `src/lib/preferences/map-preferences.ts` med typer, defaults, streng validering/sanitering av ukjente felt og trygg `localStorage` read/write.
- [ ] Drizzle-skjema og migrering for `user_preferences` koblet til `users.id`.
- [ ] Beskyttede API-ruter `GET /api/preferences` og `PUT /api/preferences` med Firebase JWT-verifisering og brukerisolasjon.
- [ ] Integrasjon med `useMapViewState` / temahooks i kartet slik at lagvalg huskes i `localStorage` og synkes ved innlogging uten å overstyre delte URL-parametere.
- [ ] Enhets- og integrasjonstester i `tests/unit/` og `tests/integration/` (validering, korrupt `localStorage`, URL-prioritet, `401`/`400`/`200` på `/api/preferences` og DB-upsert).
- [ ] `e2e/` holdes urørt uten eksplisitt godkjenning, og `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og `npm run test:e2e` passerer grønt.
