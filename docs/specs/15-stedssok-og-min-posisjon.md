# Spec 15: Stedssøk og min posisjon

**Status:** Planned  
**Fase:** 1 / 2 (UX)  
**Backlog:** `task-030` (stedssøk), `task-031` (min posisjon)  
**Forutsetter:** Spec 12 (skall). Spec 14 (punktkort) for full nytte.

## Mål
La brukeren finne et hvilket som helst fjell i området, og se hvor de selv er. I dag finnes bare sju faste hurtigvalg.

---

## Del A: Stedssøk (`task-030`)

### Datakilde
Kartverkets stedsnavn-API, åpent og uten nøkkel:
`GET https://ws.geonorge.no/stedsnavn/v1/navn?sok=<tekst>*&fuzzy=false&utkoordsys=4258&treffPerSide=<n>&kommunenummer=<nr>`

Kontrollert 2026-12-25:
- `sok=Rindabotn*&fuzzy=false&kommunenummer=4640` gir ett treff, «Rindabotnen», type `Botn`. Jokertegn på slutten virker.
- **`fuzzy=true` skal ikke brukes sammen med kommunefilter.** `sok=tog*&fuzzy=true&kommunenummer=4640` ga over 12 000 treff, også utenfor kommunen.
- Kommune 4640 er Sogndal. `SOGNDAL_BBOX` dekker også deler av nabokommuner (blant annet Luster), så ett kommunenummer er ikke nok.

Les API-dokumentasjonen på <https://ws.geonorge.no/stedsnavn/v1/> for gjeldende felt før implementering. Lisens og kreditering: *Stedsnavn: © Kartverket*.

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
  readonly attribution: string;
}
```
- `q`: 2–60 tegn etter trimming. Tegnene `*`, `?` og `&` fjernes. Ellers `400` med `no-store`.
- Behold bare treff innenfor `SOGNDAL_BBOX`.
- Tillatte typer ligger i `src/config/places.ts`: fjell, topper, egger, rygger, botner, daler, skar, breer, vann, støler, hytter, skisteder og tettsteder. Hent de nøyaktige typenavnene fra API-et, ikke gjett. Eiendom, gårdsnavn og adresser utelates.
- Rangering: egne skisteder, så navn som starter med søket, så fjell og topper foran andre typer, så alfabetisk på norsk (`localeCompare(…, "nb")`).
- Fjern doble treff med samme navn innenfor 300 m.
- Cache 24 timer per normalisert søk, maks 500 nøkler. `MemoryCache` har ingen øvre grense i dag, så den må utvides med `maxEntries` eller pakkes inn, ellers kan frie søk fylle minnet på Cloud Run.
- Tidsavbrudd 4 s, `stale: true` ved feil når cache finnes, ellers `502`. Egne skisteder skal kunne søkes selv om Kartverket er nede.

### UI
- `role="combobox"` med tilhørende `listbox`, etter mønsteret i WAI-ARIA APG. Pil opp/ned, Enter, Escape. `aria-activedescendant` for aktivt treff.
- 250 ms forsinkelse, `AbortController` ved ny inntasting, ingen kall under to tegn.
- Tomt felt med fokus viser de sju skistedene.
- Hvert treff viser navn, type og kommune. Marker treffteksten med vekt, ikke farge.
- Valg flyr kartet (`zoom` minst 12) og åpner punktkort. Hvis `task-029` ikke er ferdig, brukes dagens værpanel.
- Ingen treff: «Fant ingen steder i Sogndal-området.»
- **Web:** felt i panelhodet, liste under feltet over innholdet.
- **Mobil:** felt øverst på kartet. Ved fokus fyller søket hele skjermen med tilbakeknapp, slik at tastaturet ikke skjuler treffene. Felt med 16 px skrift, `inputmode="search"` og `enterkeyhint="search"`.
- Tastesnarveiene i `keyboard-3d.ts` ignorerer allerede skjemafelt. Legg til test for søkefeltet.
- Søk lagres og logges ikke.

### Tester
- Enhet: normalisering av søk, bbox-filter, rangering, fjerning av dubletter, æ/ø/å.
- Integrasjon: `400`, treff, tomt svar, oppstrømsfeil med og uten cache, øvre grense for cache.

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
- [ ] Søk på «Togga» gir fjellet i Sogndal som første treff og åpner riktig sted.
- [ ] Søk virker med tastatur og skjermleser, og på mobil uten at tastaturet skjuler treffene.
- [ ] Egne skisteder kan søkes når Kartverket er nede.
- [x] Appen ber om posisjon bare etter trykk.
- [x] Posisjonen forlater ikke nettleseren uten at brukeren åpner et punkt.
- [x] Foreldet eller unøyaktig posisjon er tydelig merket.
