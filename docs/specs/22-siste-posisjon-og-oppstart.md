# Spec 22: Sist viste kartposisjon i `localStorage` og smart oppstart (PC vs. mobil)

**Status:** Approved / Ready for implementation  
**Fase:** 2 (UX & lokal lagring)  
**Backlog:** `task-046`  
**Avhengighet:** `task-031` (Min posisjon / geolokasjon)

---

## Mål
1. **PC (mus/trackpad):** Åpne kartet på brukerens **sist viste posisjon** (`lat`, `lng`, `zoom`) når appen åpnes på nytt uten posisjonsparametere i URL.
2. **Mobil (berøring):** Åpne raskt på sist viste posisjon, og flytt automatisk til **GPS-posisjon** dersom brukeren allerede har gitt GPS-tillatelse **og** GPS-posisjonen avviker betydelig (> 500 m) fra sist viste posisjon.
3. **Personvern og ryddighet:** Aldri vise uoppfordret GPS-tillatelsespopup ved første besøk (`AGENTS.md §6`), aldri lagre `pitch`/`bearing` eller gjenåpne gamle punktkort automatisk, og delte URL-lenker skal alltid vinne.

---

## Lagringsformat i `localStorage` (`src/lib/preferences/last-position.ts`)

- **Nøkkel for kartposisjon:** `playground_sogn:last-position:v1`
- **Nøkkel for tidligere gitt GPS-tillatelse (fallback der `navigator.permissions` mangler):** `playground_sogn:gps-granted:v1`
- **Type:**
```ts
export interface LastMapPosition {
  readonly version: 1;
  readonly lat: number;      // -85..85
  readonly lng: number;      // -180..180
  readonly zoom: number;     // 3..18
  readonly updatedAt: string; // ISO-8601
}
```

### Validering og konstanter
- `STARTUP_GPS_MIN_DIFF_METERS = 500`
- `STARTUP_GPS_TIMEOUT_MS = 4_000`
- `STARTUP_GPS_MAX_AGE_MS = 60_000`
- `STARTUP_GPS_MIN_ZOOM = 12`
- `loadLastMapPosition(storage?)`: trygg `try/catch`, avviser `NaN`, verdier utenfor gyldige `lat`/`lng`/`zoom`-grenser og feil `version` (returnerer `null`).
- `saveLastMapPosition(pos, storage?)`: runder `lat`/`lng` til 5 desimaler og `zoom` til 2 desimaler, trygg `try/catch`.

---

## Prioritetsrekkefølge ved oppstart

1. **Delt URL med eksplisitt posisjon (`lat`, `lng` eller `z` i `window.location.search`):**
   - Bruk URL-posisjonen direkte.
   - Hopp over både `last-position` og mobil-GPS ved oppstart.
   - Ikke overskriv `last-position` før brukeren selv panorerer/zoomer kartet.
2. **Initialt kartutsnitt (ingen `lat`/`lng`/`z` i URL):**
   - Hvis `loadLastMapPosition()` gir en gyldig posisjon → start der.
   - Ellers → start på `SOGNDAL_CENTER` (`lat: 61.2297`, `lng: 7.0967`, `zoom: 10.5`).
   - Ikke skriv `last-position` tilbake til URL-en via `replaceState` ved ren oppstart (holder `/` ren).
3. **Mobil GPS-sjekk ved oppstart (kun når `(pointer: coarse)` og ingen posisjon i URL):**
   - Sjekk om GPS-tillatelse **allerede er gitt**:
     - Primært: `navigator.permissions.query({ name: "geolocation" })` → må være `"granted"`.
     - Fallback (eldre iOS Safari uten `Permissions` API): sjekk om `playground_sogn:gps-granted:v1 === "1"` (flagget settes i `useMyLocation` først etter at brukeren selv har trykket «Min posisjon» og fått gyldig fix; fjernes ved `PERMISSION_DENIED`).
   - Hvis tillatelse **ikke** er gitt → gjør ingenting (ingen popup!).
   - Hvis tillatelse **er** gitt → kjør én enkelt `navigator.geolocation.getCurrentPosition(onSuccess, onError, { enableHighAccuracy: false, timeout: 4000, maximumAge: 60000 })`.
   - Når GPS-fix kommer tilbake:
     - Avbryt hvis komponenten er avmontert, **eller** hvis brukeren allerede har flyttet/zoomet kartet manuelt (`userInteractedRef.current === true`).
     - Evaluer ren funksjon `shouldFlyToStartupGps({ lastPosition, gpsLat, gpsLng, minDiffMeters: 500 })`:
       - Returnerer `true` hvis `lastPosition === null`, **eller** Haversine-avstand (`haversineDistanceKm * 1000`) mellom `lastPosition` og `(gpsLat, gpsLng)` er `> 500 m`.
     - Hvis `true`: flytt kartet mykt (`flyTo` / `jumpTo` ved `prefers-reduced-motion`) til `[gpsLng, gpsLat]` med `zoom: Math.max(map.getZoom(), 12)` — uten å åpne punktkort og uten å skrive brukerposisjon til URL (`AGENTS.md §6`).

---

## Når lagres `last-position`?
- Ved `moveend` etter at brukeren selv har panorert/zoomet kartet (via `commitCamera`), **unntatt** når:
  - aktiv GPS-følging (`useMyLocation`) styrer kameraet (`suppressCameraUrlSyncRef.current === true`), eller
  - det er den aller første syntetiske `moveend` ved initialisering av en delt URL.

---

## Testkrav
- `tests/unit/last-position.test.ts`:
  - `loadLastMapPosition` / `saveLastMapPosition` (gyldige grenser, avvisning av ugyldig `lat`/`lng`/`zoom`, korrupt JSON, avrunding).
  - `hasExplicitUrlPosition(search)` (`?lat=...`, `?lng=...`, `?z=...` vs. `?tema=sno` / tom query).
  - `shouldFlyToStartupGps`:
    - ingen lagret posisjon → `true`
    - avstand 120 m (≤ 500 m) → `false`
    - avstand 800 m (> 500 m) → `true`
- Grønn `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og eksisterende `npm run test:e2e` (uten endringer i `e2e/`).
