# Spec 21: Favorittsteder i `localStorage` (Favoritter-liste, stjerne i søk og kart)

**Status:** Approved / Ready for implementation  
**Fase:** 2 (UX & lokal lagring)  
**Backlog:** `task-045`  
**Avhengigheter:** `task-029` (Samlet punktkort), `task-030` (Stedssøk)  
**Relatert fremtidig sak:** `task-011` (PostGIS-synk av favoritter ved innlogging)

---

## Mål
1. Døpe om listen **«Topper og skisteder»** i Vær-panelet til **«Favoritter»** slik at den viser brukerens egne favorittsteder.
2. La brukeren legge til og fjerne favoritter med en **stjerneknapp (`★` / `☆`)** direkte fra:
   - **Stedssøket** (`PlaceSearch`), og
   - **Punktkortet** (`PointCard`) når brukeren søker opp eller klikker på et punkt i kartet.
3. Dersom et valgt punkt i kartet **mangler navn**, skal brukeren kunne **navngi favoritten** før den lagres.
4. Lagre favorittlisten lokalt i `localStorage` uten krav om innlogging.

---

## Datamodell og `localStorage` (`src/lib/preferences/favorites.ts`)

- **Lagringsnøkkel:** `playground_sogn:favorites:v1`
- **Maks antall favoritter:** `20` (for å holde UI ryddig og begrense antall MET-kall i Vær-panelet).
- **Type:**
```ts
export type FavoriteSource = "default" | "search" | "map";

export interface FavoritePlace {
  readonly id: string;           // f.eks. "sogndal-skisenter" (standard) eller "fav:<uuid/slug>"
  readonly name: string;         // påkrevd, trimmet, 1–60 tegn
  readonly lat: number;          // -85..85
  readonly lng: number;          // -180..180
  readonly elevationM: number | null;
  readonly source: FavoriteSource;
  readonly createdAt: string;    // ISO-8601
}

export interface FavoritesStoragePayload {
  readonly version: 1;
  readonly items: readonly FavoritePlace[];
  readonly updatedAt: string;
}
```

### Standardfavoritter ved første besøk
- Hvis nøkkelen ikke finnes i `localStorage` (første besøk), returneres `getDefaultFavorites()` bygget fra `SOGNDAL_SKI_SPOTS` (`src/config/ski-spots.ts`) med `source: "default"`.
- Hvis brukeren aktivt fjerner alle favoritter, lagres `items: []` (listen nullstilles **ikke** tilbake til standard av seg selv).
- En diskret knapp **«Tilbakestill standardsteder»** i Favoritter-seksjonen (vises når listen mangler ett eller flere standardsteder eller er tom) lar brukeren hente tilbake standardstedene ved behov.

### Duplikatsjekk og matching (`findMatchingFavorite`)
Et sted/punkt regnes som allerede i favoritter hvis:
1. `favorite.id === candidate.id` (f.eks. `spotId` eller `placeId`), **eller**
2. avstanden mellom koordinatene er `< 150 m` (via `haversineDistanceKm` i `src/lib/geo.ts`).

---

## Hook: `src/hooks/useFavorites.ts`
Eksporterer:
- `favorites: readonly FavoritePlace[]`
- `isCustomized: boolean` (om listen avviker fra standardstedene)
- `findFavorite(candidate: { id?: string | null; lat: number; lng: number }): FavoritePlace | null`
- `addFavorite(input: { id?: string; name: string; lat: number; lng: number; elevationM: number | null; source: FavoriteSource }): { ok: true; item: FavoritePlace } | { ok: false; reason: "duplicate" | "limit" | "invalid_name" }`
- `removeFavorite(id: string): void`
- `toggleFavorite(input): "added" | "removed" | "limit" | "invalid_name"`
- `resetDefaultFavorites(): void`

---

## UI-spesifikasjon

### 1. Favoritter-listen i `WeatherTheme.tsx`
- Endre synlig overskrift `<h3>Topper og skisteder</h3>` → **`<h3>Favoritter</h3>`**.
- **KRITISK for beskyttede E2E-tester (`AGENTS.md §1`):** Behold `aria-label="Hurtigvalg for skisteder og topper"` på `<section>`-elementet (5 eksisterende E2E-filer og `tests/unit/format.test.ts` slår opp regionen på denne `aria-label`-en; `e2e/` må ikke endres uten brukerens eksplisitte godkjenning).
- Sorter listen høyest først (`elevationM` synkende, `null` nederst, deretter alfabetisk på norsk).
- **Værdata i listen:**
  - Favoritter som matcher en standard `SOGNDAL_SKI_SPOTS`-ID leser vær fra `/api/weather/spots` som i dag.
  - Egne tilføyde favoritter henter vær fra eksisterende `/api/weather?lat=...&lon=...` (med `AbortController`, in-memory cache per økt og maks 20 favoritter).
- Hver rad kan klikkes for å fly kartet dit og åpne `PointCard` (som i dag). Legg også til en tilgjengelig fjern-knapp (`aria-label="Fjern <navn> fra favoritter"`, min `44×44 px` på mobil) eller la brukeren fjerne fra `PointCard`.

### 2. Stjerneknapp og navngivning i `PointCard.tsx`
- Legg til en tydelig stjerneknapp (`★` fylt når favoritt, `☆` omriss når ikke favoritt) i headeren på `PointCard`, ved siden av lukkeknappen (`min-h-11 min-w-11` på mobil, `aria-pressed={isFav}`, `aria-label={isFav ? "Fjern fra favoritter" : "Lagre som favoritt"}`).
- **Når punktet har et ekte navn** (`hasResolvedName === true`, dvs. `point.label` eller `weatherForecast.location.label` finnes og ikke er `"Valgt punkt"`):
  - Klikk på stjerneknappen legger til / fjerner favoritten umiddelbart.
- **Når punktet mangler navn** (brukeren har klikket rett på et umerket punkt i kartet):
  - Klikk på stjerneknappen åpner et kompakt inline-skjema øverst i `PointCard`:
    - Tekstfelt (`input type="text"`, `maxLength={60}`, `placeholder="Gi favoritten et navn (f.eks. Bårdstølen)"`, `text-base lg:text-sm` så iOS ikke zoomer, autofokus).
    - **«Lagre»**-knapp (deaktivert ved tomt navn) og **«Avbryt»**-knapp.
    - `Enter` lagrer, `Escape` lukker kun navneskjemaet (uten å lukke hele `PointCard`).
  - Når favoritten er lagret, oppdateres tittelen i `PointCard` til det nye navnet og stjernen vises som fylt (`★`).

### 3. Stjerneknapp og favoritt-forslag i `PlaceSearch.tsx`
- Når søkefeltet er **tomt** og har fokus, vis brukerens `favorites` (konvertert til `PlaceResult`) i stedet for hardkodet `getDefaultSkiSpotPlaces()`.
- På hvert søketreff i listen: legg til en stjerneknapp (med `stopPropagation` så man kan merke favoritt uten å lukke søket/flytte kartet, eller som en sekundær handling med tydelig `aria-label="Lagre <navn> som favoritt"` / `"Fjern <navn> fra favoritter"`).
  - Merk WAI-ARIA combobox-tilgjengelighet: unngå interaktiv `<button>` *inne i* et element med `role="option"` (bruk wrapper `<li>` med en hovedknapp/`role="option"`-rad og en søsken-`<button>` for stjernen) slik at `@axe-core/playwright` (`nested-interactive`) forblir 100 % grønn!

---

## Testkrav
- `tests/unit/favorites.test.ts`:
  - `loadFavorites` / `saveFavorites` (tom `localStorage` gir standardsteder, lagret tom liste forblir tom, korrupt JSON faller tilbake trygt).
  - `addFavorite` / `removeFavorite` / `toggleFavorite` (navnetrimming, avvisning av tomt navn / > 60 tegn, maks 20 favoritter, duplikatsjekk på ID og < 150 m koordinat).
  - `resetDefaultFavorites`.
- Grønn `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og eksisterende `npm run test:e2e` (inkl. `@axe-core/playwright` WCAG 2.2 AA uten endringer i `e2e/`).
