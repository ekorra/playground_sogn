# Spec 11: Datakvalitet – riktige posisjoner, datoskifte, vindkast og værikoner

**Status:** Implemented (`task-014`–`task-017`)  
**Fase:** 1 (feilretting før redesign)  
**Backlog:** `task-014`, `task-015`, `task-016`, `task-017`

## Mål
Rette fire feil som gjør at appen i dag kan vise data for feil sted, feil dag eller med manglende verdier. Feilene er uavhengige av redesignet (Spec 12) og skal rettes **først**, fordi redesignet gjør de samme dataene mer synlige.

| # | Feil | Konsekvens | Task | Prioritet |
| :-- | :--- | :--- | :--- | :--- |
| 1 | Fem av sju hurtigvalg har feil koordinater | Værvarsel hentes 7–20 km fra toppen brukeren valgte | `task-014` | high |
| 2 | «I dag» og skredvarselet låses når siden lastes | En fane som står åpen over natten, viser gårsdagens skredvarsel uten advarsel | `task-015` | high |
| 3 | Vindkast er alltid tomt i punktvarselet | Kast er avgjørende i fjellet, og fraværet vises ikke | `task-016` | high |
| 4 | Værikoner er emoji | Tåke tegnes som en grå firkant på flere plattformer | `task-017` | medium |

---

## 1. Koordinater og høyder for hurtigvalg (`task-014`)

### Nåtilstand
`src/config/ski-spots.ts` (`SOGNDAL_SKI_SPOTS`) brukes av `SkiSpotBar` og `handleSelectSkiSpot` i `SogndalMap.tsx`. Valget flyr kartet til `lat`/`lon` og kaller `/api/weather` med `altitude=elevationM`. Når posisjonen er feil, blir varselet hentet for feil rute i MET-modellen, men presentert med toppens navn og høyde. Det er ingenting i UI-et som avslører feilen.

### Kontrollert mot Kartverket (2026-12-25)
Posisjon fra `https://ws.geonorge.no/stedsnavn/v1/navn`, terrenghøyde fra `https://ws.geonorge.no/hoydedata/v1/punkt` (begge `koordsys=4258`):

| `id` | I koden (lat, lon, moh.) | Kartverket (lat, lon) | Navnetype | Terrenghøyde i Kartverket-punktet | Avvik |
| :--- | :--- | :--- | :--- | :--- | ---: |
| `frudalshesten` | 61.1836, 6.7917, 1527 | **61.35819, 6.82303** | Fjell | 1550 m | 19,5 km |
| `storehaugfjellet` | 61.2981, 7.2119, 1169 | **61.17275, 7.12073** | Fjell | 1146 m | 14,8 km |
| `togga` | 61.2533, 7.0181, 1189 | **61.33508, 6.89296** | Fjell | 1203 m | 11,3 km |
| `anestolen` | 61.3414, 7.0436, 450 | **61.36539, 6.90802** | Seter/støl | 444 m | 7,7 km |
| `gunvordalsbreen` | 61.3430, 6.9240, 1460 | **61.31104, 6.80099** | Isbre | 1548 m | 7,5 km |
| `rindabotn` | 61.3045, 6.9685, 1020 | 61.29176, 6.96460 (Rindabotnen) | Botn | 644 m | 1,4 km |
| `hodlekve` | 61.2850, 6.9930, 475 | 61.29228, 6.99050 | Gard | – | 0,8 km |

Navnepunktet til Kartverket er ikke alltid selve toppunktet. Topografisk kart viser for eksempel `1205` for Togga.

### Krav
- **Frudalshesten, Storehaugfjellet, Togga, Anestølen og Gunvordalsbreen** får koordinater fra tabellen, eller fra høyeste punkt innenfor 300 m når det finnes et kartfestet toppunkt. Oppgi valgt kilde i en kommentar per sted.
- **`elevationM` skal høre til koordinaten.** Verdien skal ligge innenfor ±40 m av Kartverkets terrenghøyde i samme punkt. Avvik over dette krever begrunnelse i kommentar.
- **Hodlekve skal stå uendret.** Punktet er skisenteret (samme koordinat som kameraet `hodlekve-skisenter`), ikke garden. `e2e/tests/weather.spec.ts` forventer `altitude=475`.
- **Rindabotn må avklares med brukeren** før endring: `61.3045, 6.9685` har terrenghøyde 893 m, mens koden sier 1020 m og kameraet `rindabotn-skisenter` sier 980 m på samme koordinat. Spør hvilket punkt som er ønsket (toppen av heisen eller botnen). La verdien stå hvis det ikke er avklart.
- Rett `area`-feltet der det ikke lenger stemmer. Togga, Frudalshesten og Anestølen ligger rundt Anestølsvatnet og Frudalen.
- Oppdater stedslisten i `docs/specs/02-met-vaervarsel-og-frost.md` i samme PR, siden den gjengir de gale koordinatene.

### Vern mot at feilen kommer tilbake
- Legg `sourceNote: string` på `SkiSpot` (kilde og kontrolldato).
- Legg fasit fra tabellen i `tests/unit/ski-spots.test.ts` og sjekk at hvert sted er **mindre enn 1 km** fra fasit (haversine) og at høyden er innenfor toleransen. Testen skal ikke gjøre nettverkskall.
- Eksisterende test i `tests/unit/weather-symbols.test.ts` (7 steder, innenfor `SOGNDAL_BBOX`, unike id-er) skal fortsatt passere. Alle punktene i tabellen ligger innenfor `SOGNDAL_BBOX`.

---

## 2. Datoskifte og utdatert skredvarsel (`task-015`)

### Nåtilstand
- `SogndalMap.tsx`: `const [todayOslo] = useState<string>(() => getTodayEuropeOslo());` har ingen setter. `snowSelectedDate`, `snowTileDate`, `snowPeriodFrom` og `snowPeriodTo` initialiseres på samme måte.
- `AvalancheForecastCard.tsx`: henter `/api/avalanche/forecast` i en `useEffect` som bare avhenger av `regionId`, altså én gang per montering.
- `formatDayLabel(validFrom, index)` i samme fil setter «I dag» på `index === 0` og «I morgen» på `index === 1`, uavhengig av dato.
- `isExpired` og `current` beregnes på serveren når svaret lages, og blir stående i klienten.
- `/api/avalanche/forecast` svarer med `Cache-Control: public, max-age=900, s-maxage=1200, stale-while-revalidate=3600`. Et svar laget 23:55 kan derfor vises en god stund etter midnatt selv ved ny henting.

**Observert:** Skjermbilde fra 25.12.2026 kl. 08:34 viser værdata for 25.12 sammen med skredvarsel datert 24.12.2026, uten merking.

### Krav
**Felles dagens dato**
- Ny hook `src/hooks/useTodayOslo.ts` som returnerer `YYYY-MM-DD` og oppdateres:
  - ved neste midnatt i `Europe/Oslo` (`setTimeout` til neste datoskifte + 5 s, planlagt på nytt etter hvert skifte),
  - ved `visibilitychange` → `visible` og ved `focus` (timere strupes i bakgrunnsfaner og stopper når maskinen sover).
- Ren hjelpefunksjon `msUntilNextOsloMidnight(now: Date): number` i `src/lib/snow/dates.ts`, testet for vanlig døgn, overgang til sommertid (23 t) og til vintertid (25 t).
- Hooken skal ikke gi ny render når datoen er uendret.

**Snøkart ved datoskifte**
- Hvis brukeren sto på «i dag» (`snowSelectedDate === forrigeDato`), følger valgt dato og periode med til ny dag.
- Hvis brukeren hadde valgt en annen dato eller periode, skal valget stå. Datoer som faller utenfor `isDateInSeNorgeRange`, klampes.

**Skredvarsel**
- Hent på nytt når dagens dato endres, når fanen blir synlig og forrige vellykkede henting er eldre enn 30 minutter, og når nettverket kommer tilbake (`online`).
- Etter datoskifte skal første henting bruke `cache: "no-store"`.
- Vis forrige varsel mens nytt hentes, men merk det. Ikke tøm kortet.
- Avgjør utløp i klienten med en ren funksjon `getForecastFreshness(day, now)` som returnerer `"current" | "expired" | "future"`, basert på `validFrom`/`validTo` i `Europe/Oslo`. Gjenbruk logikken i `isWarningExpired` ved å flytte den til en modul uten serveravhengigheter, for eksempel `src/lib/avalanche/validity.ts`.
- «I dag» og «I morgen» settes ved å sammenligne `validFrom.slice(0, 10)` med dagens dato, aldri ut fra indeks.
- Hvis ingen dag i svaret dekker dagens dato, vises teksten **«Varselet for i dag er ikke hentet ennå. Sjekk varsom.no.»** med lenke. Siste kjente varsel kan vises under med sin dato og merket «Utløpt».
- Cache på server: når nåværende tidspunkt er mindre enn `s-maxage + stale-while-revalidate` fra midnatt i Oslo, skal ruten korte ned `s-maxage`, `max-age` og `stale-while-revalidate`, slik at svaret ikke kan leveres etter midnatt. Legg beregningen i en ren funksjon med test.

**Værpanelet**
- Punktvarselet hentes på nytt når fanen blir synlig og `fetchedAt` er eldre enn 60 minutter, så lenge panelet er åpent.

### Tester
- Enhet: `msUntilNextOsloMidnight`, `getForecastFreshness`, dagsetiketter for lister som starter i går, i dag og i morgen, og klamping av snødato ved skifte.
- Integrasjon: `Cache-Control` rett før og rett etter midnatt i `tests/integration/avalanche-forecast.test.ts` med styrt klokke (`vi.setSystemTime`).

---

## 3. Vindkast fra MET (`task-016`)

### Nåtilstand
`src/lib/weather/met.ts` henter `https://api.met.no/weatherapi/locationforecast/2.0/compact` og leser `instant.details.wind_speed_of_gust`. MET dokumenterer at variabelen **bare finnes i `complete`** (<https://api.met.no/doc/locationforecast/datamodel>). `windGustMs` blir derfor alltid `null`, og `formatWind` i `WeatherDetailPanel.tsx` utelater «(kast …)» uten å si fra.

### Krav
- Bytt til `/complete`. Vilkårene er uendret: identifiserende `User-Agent`, maks 4 desimaler og minst 30 min cache.
- `windGustMs` fylles ut der MET leverer verdien, det vil si omtrent de første 60 timene i Norden. Etter det er `null` riktig.
- Bare feltene vi bruker, skal ligge i `MetCompactPayload` (gi typen nytt navn, for eksempel `MetForecastPayload`) og i cachen. Ikke cache rårespons, siden `complete` er vesentlig større.
- UI: vis kast når verdien finnes. Når den mangler for et tidspunkt, vises ingenting for kast, og aldri `0`.
- Oppdater Spec 02 og eventuelle fixtures som bruker `compact`-URL-en.

### Tester
- `tests/unit/weather-met.test.ts`: riktig URL, kast til stede, kast mangler.
- `tests/integration/weather-api.test.ts`: `windGustMs` følger med ut av ruten.

---

## 4. Værikoner som SVG (`task-017`)

### Nåtilstand
`BASE_SYMBOL_MAP` i `src/lib/weather/symbols.ts` mapper MET-koder til emoji. `fog` (`🌫️`) vises som en grå firkant, og utseendet varierer mellom macOS, Windows og Android. `clearsky_night` har eget ikon, mens `fair_night` og `partlycloudy_night` viser sol.

### Krav
- `WeatherSymbolMeta` får `iconId: WeatherIconId` i stedet for `icon: string`:

```ts
export type WeatherIconId =
  | "sun" | "moon"
  | "sun-cloud" | "moon-cloud"
  | "cloud" | "fog"
  | "rain" | "heavy-rain" | "sleet"
  | "snow" | "heavy-snow"
  | "thunder" | "unknown";
```

- Mapping: `fair` og `partlycloudy` → `sun-cloud`/`moon-cloud` etter `_day`/`_night`. `polartwilight` behandles som `_night`. Alt med `thunder` → `thunder`. Byger (`…showers…`) bruker samme ikon som nedbørstypen. `heavysnow*` → `heavy-snow`. Etikettene på norsk beholdes uendret, siden `e2e/tests/weather.spec.ts` sjekker «Lett snø».
- Ny komponent `src/components/ui/WeatherIcon.tsx`: inline SVG, `viewBox="0 0 24 24"`, `fill="none"`, `stroke="currentColor"`, `stroke-width="1.8"`, runde ender. Props: `symbolCode`, `size` (standard 24) og `decorative` (standard `false`). Uten `decorative` brukes `role="img"` og `aria-label` med norsk etikett.
- Ingen ny avhengighet og ingen bilder fra eksterne domener. Tegn ikonene selv. Alternativt kan MET sitt åpne ikonsett brukes etter at lisensen er kontrollert og kreditert.
- Snø og regn må kunne skilles uten farge: snø har prikker, regn har skrå streker, sludd har begge.
- Bytt alle steder som skriver ut `meta.icon` eller `currentMeta.icon`. `grep -rn "\.icon" src/components` skal ikke gi treff for værsymboler etterpå.

Utgangspunkt fra designskissen (stiene kan justeres):

| `iconId` | `path d` |
| :--- | :--- |
| `fog` | `M4 8h13M7 12h13M4 16h11M18 16h2` |
| `sun-cloud` | `M9 20h8.5a3.5 3.5 0 0 0 .3-7 5 5 0 0 0-9.6-1A4 4 0 0 0 9 20zM5.5 11.5A4 4 0 1 1 12 7M8.5 1.5v1M2.5 4l.8.8M1.5 9.5h1M14.5 4l-.8.8` |
| `snow` | `M7 14h10a3.8 3.8 0 0 0 .4-7.5A5.5 5.5 0 0 0 6.8 6 4.2 4.2 0 0 0 7 14zM8 18v.01M12 17v.01M16 18v.01M10 21v.01M14 21v.01` |

### Tester
- Alle nøkler i `BASE_SYMBOL_MAP`, med `_day`, `_night` og `_polartwilight`, gir en gyldig `WeatherIconId`. Ukjent kode og `null` gir `unknown`.
- Oppdater `tests/unit/weather-symbols.test.ts`, som i dag sjekker emoji.

---

## Akseptansekriterier
- [x] Hurtigvalg peker på riktig sted (< 1 km fra Kartverket) og har høyde som hører til punktet.
- [x] En fane som står åpen over midnatt, viser dagens skredvarsel eller sier tydelig at det mangler.
- [x] Vindkast vises i punktvarselet for de første døgnene.
- [x] Ingen værikoner er emoji.
- [x] Spec 02 er oppdatert der koordinater og MET-endepunkt endres.
- [x] `npm run lint`, `npm run typecheck`, `npm run test` og `npm run build` er grønne (`e2e/`-oppdateringer i senere redesign-PR-er er godkjent av bruker).
