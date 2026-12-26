# Spec 15: Stedssøk og min posisjon

**Status:** Implemented (`task-030` og `task-031`)  
**Fase:** 1 / 2 (UX)  
**Backlog:** `task-030` (stedssøk), `task-031` (min posisjon)  
**Forutsetter:** Spec 12 (skall). Spec 14 (punktkort) for full nytte.

## Mål
La brukeren finne et hvilket som helst fjell i området, og se hvor de selv er. I dag finnes bare sju faste hurtigvalg.

---

## Del A: Stedssøk (`task-030`)

### Datakilde
Kartverkets stedsnavn-API, åpent og uten nøkkel:
`GET https://api.kartverket.no/stedsnavn/v1/navn?sok=<tekst>*&fuzzy=false&utkoordsys=4258&treffPerSide=<n>&side=1&kommunenummer=<nr>`

*(Flyttet fra `ws.geonorge.no/stedsnavn/v1` til `api.kartverket.no/stedsnavn/v1` medio desember 2023 ifølge Kartverkets Swagger-dokumentasjon; det gamle endepunktet videresender som proxy.)*

Kontrollert 2026-12-25:
- `sok=Rindabotn*&fuzzy=false&kommunenummer=4640` gir ett treff, «Rindabotnen», type `Botn`. Jokertegn på slutten virker.
- **`fuzzy=true` skal ikke brukes sammen med kommunefilter.** `sok=tog*&fuzzy=true&kommunenummer=4640` ga over 12 000 treff, også utenfor kommunen.
- `SOGNDAL_BBOX` (`6.45–7.85°Ø`, `61.05–61.55°N`) dekker deler av åtte Vestland-kommuner: `4640` Sogndal (inkl. tidl. Leikanger/Balestrand), `4644` Luster, `4639` Vik, `4642` Lærdal, `4643` Årdal, `4641` Aurland, `4647` Sunnfjord (Kjøsnesfjorden / østre Jølster) og `4638` Høyanger. Proxyen spør kommunene i parallell (`Promise.allSettled`) og filtrerer strengt på `SOGNDAL_BBOX`.
- **Implementasjonsmerknad (`task-030`, 2026-12-25):** Direkte oppslag mot `api.kartverket.no` fikk tillatelsestimeout i remote VM under implementeringen. Test-fixtures (`tests/fixtures/kartverket-stedsnavn-*.json`) er derfor dokumentasjonsbaserte ut fra OpenAPI v1 / `brukarrettleiing-stadnamn-api` og verifiserte koordinater fra `src/config/ski-spots.ts` (merket i `_comment`). Verifiser `navneobjekttype`-listen mot live `GET /stedsnavn/v1/navneobjekttyper` etter deploy.

Les API-dokumentasjonen på <https://ws.geonorge.no/stedsnavn/v1/> / <https://www.kartverket.no/api-og-data/stedsnavndata/brukarrettleiing-stadnamn-api> for gjeldende felt. Lisens og kreditering: *Stedsnavn: © Kartverket*.

### `GET /api/places?q=<tekst>`
```ts
export interface PlaceResult {
  readonly id: string;            // "spot:togga" eller "ssr:<stedsnummer>"
  readonly name: string;
  readonly type: string;          // navneobjekttype, f.eks. "Fjell"
  readonly municipality: string | null;
  readonly lat: number;
  readonly lon: number;
  readonly elevationM: number | null; // kun kjent for egne skisteder
}
export interface PlaceSearchResponse {
  readonly query: string;
  readonly results: readonly PlaceResult[]; // maks 8
  readonly stale: boolean;
  readonly degraded?: boolean;    // satt når Kartverket feiler delvis eller helt
  readonly attribution: string;
}
```
- `q`: 2–60 tegn etter trimming. Tegnene `*`, `?` og `&` fjernes, og rene spesialtegn uten bokstaver/tall avvises med `400` (`no-store`).
- Behold bare treff innenfor `SOGNDAL_BBOX`.
- Tillatte typer ligger i `src/config/places.ts`: fjell, topper, egger, rygger, botner, daler, skar, breer, vann, støler, hytter, skisteder og tettsteder. Eiendom, gårdsnavn og adresser utelates (kun hviteliste).
- Rangering: egne skisteder, så navn som starter med søket, så fjell og topper foran andre typer, så alfabetisk på norsk (`localeCompare(…, "nb")`).
- Fjern doble treff med samme navn innenfor 300 m.
- Cache 24 timer per normalisert søk, maks 500 nøkler (`MemoryCache(500)` med LRU-utkastelse i `src/lib/cache.ts`). Delvise oppstrømsfeil lagres ikke i 24 t-cache.
- Tidsavbrudd 4 s. Ved full oppstrømsfeil: `stale: true` når cache finnes, `200` med `stale: true, degraded: true` og lokale skisteder når et lokalt sted matcher, ellers `502` (`no-store`). Egne skisteder er dermed alltid søkbare.

### UI (`src/components/search/PlaceSearch.tsx`)
- `role="combobox"` med tilhørende `listbox`, etter mønsteret i WAI-ARIA APG. Pil opp/ned, Enter, Escape. `aria-activedescendant` for aktivt treff og `aria-live="polite"` kunngjøring.
- 250 ms forsinkelse, `AbortController` ved ny inntasting, ingen kall under to tegn.
- Tomt felt med fokus viser de sju skistedene.
- Hvert treff viser navn, type og kommune (og høyde for lokale skisteder). Treffteksten markeres med skriftvekt (`<strong>`), ikke farge.
- **Disambiguering av duplikate stedsnavn (`task-036`):** Dedupliseringsradiusen forblir `300 m` (`PLACES_DEDUP_RADIUS_KM = 0.3`). Dersom to eller flere treff deler samme `(name, type, municipality)` (case-insensitive `nb`) uten ulike kjente høyder (`elevationM`), utvides metateksten via `formatPlaceOptionMeta` i `src/lib/places/search.ts` med nærmeste kjente landemerke/skisted eller Sogndal sentrum (`ved <navn>` under `0,5 km`, norsk desimalkomma under `10 km`, heltall fra `10 km`) og norske koordinater (`formatPointCoordinates`, f.eks. `61,425°N 7,215°Ø`). Unike treff og duplikater med ulike kjente høyder beholdes uendret. Ved ellers lik rangering i `rankPlaces` sorteres treff nærmest `SOGNDAL_CENTER` først, deretter på `id`.
- Valg flyr kartet (`zoom` minst 12) og åpner `PointCard` via `pointDetails.selectPoint`.
- Ingen treff: «Fant ingen steder i Sogndal-området.»
- **Web:** felt i `DesktopShell.panelHeaderExtra` rett over `DayStrip`, liste under feltet over innholdet.
- **Mobil:** knapp i `MobileShell.searchSlot` (sammen med `sr-only` `<h1>Playground Sogn</h1>`) som åpner fullskjerms søkevisning (`role="dialog" aria-modal="true"`) med tilbakeknapp og `visualViewport`-høyde slik at tastaturet ikke skjuler treffene. Felt med 16 px skrift, `inputMode="search"` og `enterKeyHint="search"`.
- Tastesnarveiene i `keyboard-3d.ts` ignorerer søkefeltet (testet i `tests/unit/keyboard-3d.test.ts`).
- Kreditering «Stedsnavn: © Kartverket» vises i `MapAttribution.tsx` og nederst i søkelisten.
- Søk lagres og logges ikke.

### Tester (Del A — implementert i `task-030`)
- Enhet: `tests/unit/cache.test.ts`, `tests/unit/places-search.test.ts`, `tests/unit/keyboard-3d.test.ts`.
- Integrasjon: `tests/integration/places-api.test.ts`.
- E2E: `e2e/tests/place-search.spec.ts` (samt oppdatert `Kartverket`-locator i `e2e/tests/mobile-shell.spec.ts`).

---

## Del B: Min posisjon (`task-031`)

### Avgrensning
Vis brukerens posisjon på kartet mens appen er åpen. Lagring av spor, offline-kart og klokke hører til Spec 08 (`task-009`). Akseptansekriteriet «live geolokasjon i nettleser» der dekkes av denne oppgaven og kan krysses av når den er ferdig. PWA-manifest er ikke med her.

### Oppførsel
Knappen «Vis min posisjon» på kartet har tre tilstander:

| Tilstand | Visning | Trykk |
| :--- | :--- | :--- |
| Av | Kontur | Ber om tilgang, viser posisjon og sentrerer |
| Følger | Fylt `ink`, kartet følger | Slår av |
| Synlig, følger ikke (brukeren har flyttet kartet) | Kontur med prikk | Sentrerer og følger igjen |

- **Aldri spør om tilgang ved sidelasting.** Bare etter trykk.
- `watchPosition` med `enableHighAccuracy: true`, `maximumAge: 5000`, `timeout: 15000`. Stopp når funksjonen slås av og når fanen skjules, og gjenoppta når den blir synlig, av hensyn til batteri.
- Prikk med nøyaktighetssirkel i meter. Vis «Nøyaktighet ca. 120 m» når den er dårligere enn 50 m.
- Posisjon eldre enn 30 s tones ned og merkes «Sist oppdatert 09:41». I fjellet er en gammel posisjon farlig hvis den ser fersk ut.
- Retning vises bare når `coords.heading` finnes og farten er over 0,5 m/s.
- Vurdering av MapLibres `GeolocateControl`: Den gir innebygd posisjon, nøyaktighetssirkel og følgemodus via `trigger()`, men dekker ikke kravene til (1) nedtoning og «Sist oppdatert HH:mm» etter 30 s, (2) eksakte norske feil- og dekningsmeldinger inkl. felles knappetilstand i både `MapControls` og `MobileShell`, (3) pause av URL-synkronisering i `useMapViewState`/`SogndalMap` mens følging er aktiv, (4) `visibilitychange`-stopp/gjenopptak, (5) retning styrt av fart > 0,5 m/s, (6) klikkbar posisjonsmarkør (`<div>`-wrapper, `AGENTS.md §8`) som åpner `PointCard`, og (7) ren enhetstestbar tilstandsmaskin. Derfor er del B implementert med `src/lib/geolocation/tracker.ts`, `src/hooks/useMyLocation.ts` og `MyLocationButton`/`MyLocationStatusBanner` i `src/components/shell/MapControls.tsx` (også koblet i `MobileShell.tsx` under `3D`).

### Feil
| Årsak | Tekst |
| :--- | :--- |
| Tilgang avslått | «Appen har ikke tilgang til posisjonen din. Du kan endre det i nettleserens innstillinger.» |
| Utilgjengelig | «Fant ikke posisjonen din. Prøv ute med fri sikt.» |
| Tidsavbrudd | «Det tar lang tid å finne posisjonen. Prøver fortsatt.» |
| Utenfor `SOGNDAL_BBOX` | Vis posisjonen, og «Du er utenfor området appen dekker best.» |
| Ikke støttet eller ikke HTTPS | Skjul knappen |

### Personvern
- Posisjonen skal **ikke** sendes til server, lagres, legges i URL eller logges av seg selv.
- Trykker brukeren på sin egen posisjon for å åpne punktkort, sendes koordinaten til `/api/weather` og `/api/snow/point` som for ethvert punkt.

### Tester
- Enhet: `tests/unit/geolocation-tracker.test.ts` (tilstandsmaskinen, foreldet posisjon > 30 s, tekster per feilkode, URL-pause, nøyaktighetssirkel, fartsstyrt retning).
- E2E: `e2e/tests/geolocation.spec.ts` (deterministisk `navigator.geolocation`-mock, ingen auto-prompt, URL-personvern, `PointCard`-klikk, draing, foreldelse, `visibilitychange`, feilmeldinger, mobil 390×844 og skjult knapp uten støtte).

## Akseptansekriterier
- [x] Søk på «Togga» gir fjellet i Sogndal som første treff og åpner riktig sted (verifisert i `tests/unit/places-search.test.ts`, `tests/integration/places-api.test.ts` og `e2e/tests/place-search.spec.ts`; live `api.kartverket.no/stedsnavn/v1/navneobjekttyper`-kontroll anbefales utenfor sandbox etter deploy).
- [x] Søk virker med tastatur og skjermleser, og på mobil uten at tastaturet skjuler treffene (verifisert med WAI-ARIA APG combobox, `visualViewport`-høyde og Pixel 7 + `@axe-core/playwright`).
- [x] Egne skisteder kan søkes når Kartverket er nede.
- [x] Appen ber om posisjon bare etter trykk.
- [x] Posisjonen forlater ikke nettleseren uten at brukeren åpner et punkt.
- [x] Foreldet eller unøyaktig posisjon er tydelig merket.
