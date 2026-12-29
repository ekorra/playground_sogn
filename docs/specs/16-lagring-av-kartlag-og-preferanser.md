# Spec 16: Lagring av kartlag og brukerpreferanser (`localStorage` + Fase 2 DB-synk)

**Status:** Approved / Ready for implementation  
**Fase:** 2 (UX & lokal lagring, med utskilt DB-synk)  
**Backlog:**
- **`task-033`** — Lokal lagring av kartlag og visningsvalg i `localStorage` *(klar nå, ingen auth-avhengighet)*
- **`task-058`** — Siden åpner alltid uten snøkartet
- **`task-042`** — Synkronisering av kartpreferanser i Neon PostgreSQL *(Fase 2, etter innlogging)*

---

## Mål
Sørge for at brukerens valgte kartlag, tema, Regobs-filter og 3D-visningsvalg **huskes mellom økter** i nettleseren via `localStorage` (`task-033`), og senere **synkroniseres på tvers av enheter** i Neon PostgreSQL for innloggede brukere (`task-042`).

---

## Hva som skal lagres (`MapPreferences` v1)

Et versjonert, rent JSON-objekt (`version: 1`) lagret under nøkkelen **`playground_sogn:preferences:v1`**:

### Kart & bakgrunn
- `basemap`: `"topo" | "graatone" | "toporaster"` (standard: `"topo"`)
- `layers`: `("steepness" | "runout")[]` (standard: `[]`)
- `steepnessOpacity`: `number` (`0..100`, standard: `DEFAULT_OVERLAY_OPACITY`)
- `runoutOpacity`: `number` (`0..100`, standard: `DEFAULT_OVERLAY_OPACITY`)
- `featureLayers`: `("stations")[]` (standard: `[]`)
- `hillshadeEnabled`: `boolean` (terrengskygge / relieff, URL-parameter `skygge=1`, standard: `false`, som betyr «ikke valgt»). Skyggen er på som standard, og et bevisst av-valg lagres i `hillshadeOff` (`skygge=0`, Spec 27)

### Tema & temalag
- `theme`: `"avalanche" | "snow" | "weather" | "cameras"` (standard: `"avalanche"`)
- `regobsEnabled`: `boolean` (standard: `false`)
- `regobsDays`: `1 | 3 | 7` (observasjoner bakover i tid, standard: `3`)
- `regobsCategory`: `"all" | "avalanche_activity" | "danger_sign" | "snow_cover" | "weather" | "general"` (standard: `"all"`)
- `snowEnabled`: `boolean` (standard: `false`). Lagres, men **gjenopprettes ikke** ved oppstart (`task-058`), se under.
- `snowTheme`: `"sd" | "sdfsw"` (Snødybde / Nysnø, standard: `"sd"`)
- `snowOpacity`: `number` (`0..100`, standard: `DEFAULT_SNOW_OPACITY`)
- `camerasEnabled`: `boolean` (standard: `false`)
- `roadWeatherEnabled`: `boolean` (vegvær fra Statens vegvesen, standard: `false`)

### 3D-terreng
- `terrain3d`: `boolean` (standard: `false`)
- `terrainExaggeration`: `1.0 | 1.3` (standard: `TERRAIN_DEFAULT_EXAGGERATION`)

### Metadata
- `version`: `1`
- `updatedAt`: ISO-8601 tidsstempel

> **Merknad (`task-028`):** Tidligere felt `snowMode` (`SnowMapMode`) er fjernet. Felles dagvelger (`DayStrip`, Spec 13) styrer historikk vs. varsel automatisk, så kun `snowTheme: "sd" | "sdfsw"` lagres.

### Hva som IKKE lagres i `MapPreferences`
- **Kartposisjon (`lat`/`lng`/`zoom`):** Håndteres i egen sak (`task-046`, Spec 22) slik at PC og mobil kan ha egen oppstartslogikk.
- **`pitch` / `bearing`:** Lagres ikke (unngår desorienterende rotert kart ved oppstart).
- **Valgt dag (`dag` / `selectedDay`):** Lagres ikke — ren åpning starter alltid på «I dag».
- **Valgt kartpunkt / detaljpanel:** Midlertidig økt-tilstand, lagres ikke.

---

## Del 1: Lokal lagring i `localStorage` (`task-033`)

### 1. Ren hjelpemodul: `src/lib/preferences/map-preferences.ts`
Skal eksportere:
- `MAP_PREFERENCES_STORAGE_KEY = "playground_sogn:preferences:v1"`
- `MapPreferences` (interface) og `DEFAULT_MAP_PREFERENCES`
- `sanitizeMapPreferences(raw: unknown): MapPreferences | null`
  - Avviser ikke-objekter eller feil `version` (returnerer `null`).
  - Validerer hvert enkelt felt strengt mot tillatte verdier (faller tilbake til standardverdi for enkeltfelt som er ugyldige, clamper opasitet til heltall `0..100`, fjerner duplikater i `layers`/`featureLayers`, ignorerer ukjente felt).
- `loadMapPreferences(storage?: Pick<Storage, "getItem">): MapPreferences | null`
  - Trygg `try/catch` (tåler SSR, privat nettlesermodus og korrupt JSON).
- `saveMapPreferences(prefs: MapPreferences, storage?: Pick<Storage, "setItem">): boolean`
  - Trygg `try/catch` (tåler `QuotaExceededError` og deaktivert `localStorage`).
- `extractMapPreferences(input): MapPreferences`
  - Bygger et rent `MapPreferences`-objekt fra `MapViewState` + `snowTheme`, `snowOpacity`, `regobsDays`, `regobsCategory` og `terrainExaggeration`.
- `mergeUrlWithPreferences(search: string | URLSearchParams, prefs: MapPreferences | null, todayOslo?: string)`
  - Returnerer:
    - `viewState: MapViewState`
    - `snowTheme: SnowLayerTheme`
    - `snowOpacity: number`
    - `regobsDays: 1 | 3 | 7`
    - `regobsCategory: RegobsCategoryFilter`
    - `terrainExaggeration: TerrainExaggeration`
    - `hasExplicitUrlPreferenceOverrides: boolean`

### 2. Per-felt URL-prioritet (kritiske regler)
1. **Eksplisitte URL-parametere vinner alltid per felt:**
   - `?base=...` overstyrer `basemap`
   - `?layers=...` overstyrer `layers` og alle lagflagg i `featureLayers` (`stations`, `snow`, `regobs`, `cameras`, `roadweather`)
   - `?so=...` overstyrer `steepnessOpacity`
   - `?ro=...` overstyrer `runoutOpacity`
   - `?tema=...` overstyrer `theme`
   - `?3d=...` overstyrer `terrain3d`
   - `?skygge=...` overstyrer `hillshadeEnabled`
   - Parametere som **ikke** er med i URL-en (f.eks. når lenken bare har `/?dag=2026-12-29`) arver fra lagrede preferanser i `localStorage`.
2. **Ingen overskriving ved åpning av delt lenke:**
   - Ved oppstart hydreres tilstanden uten å skrive til `localStorage`.
   - `saveMapPreferences` kalles **kun** når brukeren aktivt endrer et lag/tema/filter/3D-valg etter at initial hydrering er fullført.
   - **Unntak, snøkartet (`task-058`):** Snøkartet er tregt å laste, så siden åpner alltid uten det når URL-en ikke har `snow` i `layers`, uansett hva `snowEnabled` er. `snowTheme` og `snowOpacity` huskes fortsatt. Laget slås på når brukeren går til Snø eller huker det av selv. Er Snø det lagrede temaet, åpner temaet med laget av.
3. **Ren URL ved oppstart:**
   - Hydrering fra `localStorage` kaller `applyInitialState(merged.viewState)` (som *ikke* kjører `window.history.replaceState`), slik at `/` forblir ren i adressefeltet til brukeren endrer noe.
4. **Personvern:**
   - Kun funksjonelle UI-preferanser lokalt på enheten — ingen sporing og ingen serverlagring.

### 3. Integrasjon i kartets hooks
- `src/components/map/MapCanvas.tsx`: I oppstarts-`useEffect` leses `loadMapPreferences()` og slås sammen med `window.location.search` via `mergeUrlWithPreferences(...)`, og sendes til `onInitialState`.
- `src/hooks/useSnowLayer.ts`: Legg til `applySnowPreferences({ snowTheme, snowOpacity })` som oppdaterer både state og refs (`snowThemeRef`, `snowOpacityRef`).
- `src/hooks/useRegobs.ts`: Legg til `applyRegobsPreferences({ days, category })`.
- `src/hooks/useTerrain3D.ts`: Legg til `applyTerrainPreferences({ exaggeration })`.
- `src/components/map/SogndalMap.tsx`:
  - Kall `applyInitialState`, `applySnowPreferences`, `applyRegobsPreferences`, `applyTerrainPreferences` og `recordInitialUrl(merged.viewState)` i `handleInitialState`.
  - Sett en `hydratedRef.current = true` og lagre et snapshot av initial serialisert preferansestreng. I en `useEffect` over preferansefeltene: lagre kun til `localStorage` når `hydratedRef.current === true` **og** den nye serialiserte verdien avviker fra forrige lagrede/hydrerte snapshot (hindrer overskriving ved åpning av delt URL).

---

## Del 2: Synkronisering i Neon PostgreSQL for innloggede brukere (`task-042`, Fase 2)

> **Skilt ut til `task-042`:** Implementeres først når innlogging tas i bruk i UI.

1. **Database (`src/db/schema.ts` + `drizzle/0001_user_preferences.sql`):**
   - Ny tabell `user_preferences`:
     - `userId`: `uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" })`
     - `preferences`: `jsonb("preferences").$type<MapPreferences>().notNull()`
     - `updatedAt`: `timestamp("updated_at", { withTimezone: true }).defaultNow().notNull()`
2. **API-endepunkter (`src/app/api/preferences/route.ts`):**
   - `GET /api/preferences` — krever gyldig Firebase Bearer-token (`401` uten). Returnerer `{ preferences: MapPreferences | null, updatedAt: string | null }`.
   - `PUT /api/preferences` — krever gyldig Firebase Bearer-token (`401` uten). Validerer payload strengt med `sanitizeMapPreferences` (avviser ugyldig payload med `400`), upserter til `user_preferences` for `users.id` og returnerer `200`.
3. **Klient-synk og konfliktløsning:**
   - Ved innlogging (`onAuthStateChanged`) kalles `GET /api/preferences`.
   - Hvis server har preferanser og `server.updatedAt > local.updatedAt` (eller `local` er `null`), oppdateres UI (med respekt for eventuelle eksplisitte URL-parametere i økten) og `localStorage`.
   - Hvis kun `local` finnes og server returnerer `null`, synkes `local` opp med `PUT /api/preferences`.
   - Videre aktive brukerendringer lagres umiddelbart i `localStorage` og debounces (`500 ms`) til `PUT /api/preferences`.

---

## Testkrav

### `task-033` (lokal lagring)
- `tests/unit/map-preferences.test.ts`:
  - `sanitizeMapPreferences` (gyldig v1, feil versjon, korrupt typer, opasitet clamping, ukjente felt strippes, `regobsDays` kun `1 | 3 | 7`, `terrainExaggeration` kun `1.0 | 1.3`).
  - `loadMapPreferences` / `saveMapPreferences` (korrupt JSON, kastende `Storage`, manglende nøkkel).
  - `mergeUrlWithPreferences` (per-felt URL-prioritet, ren URL bruker `localStorage`, delvis URL som `?dag=...` bevarer lagrede kartlag).
- `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og eksisterende `npm run test:e2e` (uten å endre `e2e/`).

### `task-042` (DB-synk)
- `tests/integration/preferences-api.test.ts`: `401` uten token, `400` ved ugyldig payload, `200` ved gyldig `PUT` og påfølgende `GET`, brukerisolasjon og konfliktløsning på `updatedAt`.
