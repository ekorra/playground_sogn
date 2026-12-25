# Spec 13: Felles dagvelger og flerdagers værvarsel

**Status:** Implemented (`task-027` og `task-028`)  
**Fase:** 1 / 2 (UX)  
**Backlog:** `task-027` (API), `task-028` (UI)  
**Forutsetter:** Spec 11 (`useTodayOslo`), Spec 12 (skall og temaer)

## Mål
Brukeren velger **én dag**, og skredvarsel, snøkart, snødybde og vær gjelder den dagen. I dag har skredkortet egne dagfaner, snøkartet egen tidslinje og værvarselet bare de neste 24 timene.

## Hva datakildene dekker

| Kilde | Dekning | Merknad |
| :--- | :--- | :--- |
| Varsom | I dag + 2 dager (`VARSOM_FORECAST_DAYS = 3`) | Siste dag kan være tendens (`isTendency`) med færre detaljer |
| seNorge `sd` / `sdfsw` | 1960 → i dag + 9 dager | Se «Snødøgnet» |
| MET Locationforecast | Timesoppløsning ca. 60 timer, deretter 6-timerssteg til ca. 10 dager | `/api/weather` leverer `hourly` (24 steg) + `days[]` |
| Regobs | Historikk | Følger ikke valgt dag |
| Kamera, Frost, vegvær | Nå | Følger ikke valgt dag |

UI-et skal aldri fylle hull med gjetninger. Manglende dekning vises som manglende.

### Snødøgnet (verifisert mot `senorge.no/compare`, 2026-12-25)
- **Kilde 1 — `https://www.senorge.no/compare`** (hentet via søkesnippets 2026-12-25):
  - **Snødybde (`sd`):** *«Kartet viser snødybden kl 07 denne dagen.»*
  - **Nysnødybde (`sdfsw`):** *«Kartet viser hvor mye snø som har kommet eller kommer denne dagen (til kl 07 neste dag), målt i centimeter snødybde.»*
  - Tilsvarende gjelder for `fsw` (Nysnø), Nysnø og regn og Snøsmelting (*«denne dagen (til kl 07 neste dag)»*), mens tilstandslag som Skiføre, Snølast og Snømengde gjelder *«kl 07 denne dagen»*.
- **Kilde 2 — `https://api.nve.no/doc/gridtimeseries-data-gts/`** (hentet via søkesnippets 2026-12-25): dokumenterer responsfeltene (`Theme`, `FullName`, `NoDataValue`, `X`, `Y`, `StartDate`, `EndDate`, `PrognoseStartDate`, `Unit`, `TimeResolution`, `Altitude`, `Data`), men angir ikke selv klokkeslettgrensen for `sdfsw`.
- **Begrensning i remote VM:** Direkte oppslag mot `api.nve.no` / `gts.nve.no` feilet med DNS-feil i sandkassen, og `senorge.no` svarte ikke på direkte HTTP-henting. Hvis det er ønskelig å dobbeltsjekke rå GTS-tidsstempler mot live API senere, kan `StartDate`/verdiovergang sammenlignes direkte mot `senorge.no/compare`.
- **Hjelpetekst i UI (`DAY_STRIP_SNOW_DAY_NOTE`):** Ettersom `sdfsw` ifølge `senorge.no/compare` gjelder **fra kl. 07 denne dagen til kl. 07 neste dag** (og ikke *siste døgn frem til kl. 07*), sier hjelpeteksten: *«Nysnø gjelder fra kl. 07 denne dagen til kl. 07 neste dag (seNorge).»*

---

## Del A: API (`task-027`)

### `GET /api/weather` utvides
Eksisterende felter er uendret. `hourly` er fortsatt de første 24 stegene. Nytt felt `days`:

```ts
export interface WeatherDaySummary {
  readonly date: string;                 // YYYY-MM-DD i Europe/Oslo
  readonly temperatureMinC: number | null;
  readonly temperatureMaxC: number | null;
  readonly windMaxMs: number | null;
  readonly windMaxDirectionDeg: number | null;
  readonly gustMaxMs: number | null;     // null når MET ikke leverer kast
  readonly precipitationMm: number | null;
  readonly symbolCode: string | null;
  readonly coverageHours: number;        // timer av døgnet som er dekket
}

export interface WeatherDay {
  readonly date: string;
  readonly stepHours: 1 | 6;             // groveste steg i dagen
  readonly summary: WeatherDaySummary;
  readonly entries: readonly WeatherHourlyEntry[];
}

// PointWeatherForecast får:
readonly days: readonly WeatherDay[];    // i dag først, maks 10
```

**Beregning** (rene funksjoner i ny fil `src/lib/weather/daily.ts`):
- Grupper på dato i `Europe/Oslo`, ikke UTC. Døgn med sommertidsskifte har 23 eller 25 timer.
- **Nedbør skal ikke telles dobbelt.** Avstanden til neste steg avgjør: 1 time → `precipitation1hMm`, 6 timer → `precipitation6hMm`. MET leverer begge feltene samtidig i korttidsvarselet. En 6-timersperiode som krysser midnatt, føres på dagen den starter.
- Maks vind og kast regnes over hele døgnet. Retningen hører til timen med høyest vind.
- `symbolCode` velges fra steget nærmest kl. 12 lokal tid, blant steg mellom kl. 08 og 16. Finnes ingen, brukes nærmeste steg.
- `coverageHours` brukes til å merke delvis dekkede dager. Siste dag tas bare med når den dekker minst 12 timer.
- Mangler alle verdier for et felt, er resultatet `null`, ikke `0`.

### `GET /api/weather/spots` (ny)
Vær for alle steder i `SOGNDAL_SKI_SPOTS` i ett kall, til listen i Vær.

```ts
export interface SpotWeather {
  readonly spotId: string;
  readonly status: "ok" | "error";
  readonly stale: boolean;
  readonly days: readonly WeatherDaySummary[]; // tom ved feil
}
export interface SpotWeatherResponse {
  readonly spots: readonly SpotWeather[];      // samme rekkefølge som konfigurasjonen
  readonly fetchedAt: string;
  readonly attribution: string;
}
```
- Gjenbruker `fetchPointWeatherForecast` og samme `weatherCache`, med `Promise.allSettled`.
- Ett sted som feiler, skal ikke felle de andre. `502` bare når alle feiler.
- `Cache-Control: public, max-age=300, stale-while-revalidate=1800`. `X-Cache` er `HIT` når alle kom fra cache, ellers `MISS`.
- Maks sju kall til MET per 30 minutter. Ingen parametere fra klienten.

### Tester
- `tests/unit/weather-daily.test.ts`: overgang fra time- til 6-timerssteg uten dobbelttelling, gruppering rundt midnatt, sommer- og vintertid, tomme verdier, siste delvise dag.
- `tests/integration/weather-api.test.ts`: `hourly` er uendret, `days` finnes.
- `tests/integration/weather-spots.test.ts`: alle ok, én feiler, alle feiler, cache.

---

## Del B: Dagvelger (`task-028`)

### Tilstand
- `selectedDay: string` (`YYYY-MM-DD`), standard er dagens dato fra `useTodayOslo`.
- URL: `dag=YYYY-MM-DD`, utelates for i dag. Bruker dato og ikke «+2», slik at en delt lenke peker på samme dag i morgen. Ugyldig dato eller dato utenfor `isDateInSeNorgeRange` ignoreres.
- Ved datoskifte følger reglene i Spec 11: sto brukeren på i dag, følger valget med.
- `snowSelectedDate` fjernes som egen tilstand og blir lik `selectedDay`.

### Hva som følger valgt dag

| Del | Oppførsel |
| :--- | :--- |
| Skred | Varselet med `validFrom` på valgt dag. Ellers «Ikke varslet ennå» og «Varsom varsler for i dag og to dager frem.» |
| Snøkart | Flisdato = valgt dag, med samme 150 ms forsinkelse som i dag |
| Snø i punkt | Verdien for valgt dag |
| Vær | `days[]` for valgt dag. I dag viser timer fra nå, andre dager viser hele døgnet |
| Regobs, stasjoner, vegvær | Uendret |
| Kamera | Når valgt dag ikke er i dag: «Kameraene viser nå, ikke valgt dag.» |

Modusvalget «Aggregert snø» / «Snø fremover» forsvinner fra UI-et, fordi valgt dag avgjør om verdien er historikk eller prognose. `SnowMapMode` kan fjernes når ingen bruker den.

### Dagstripen (`DayStrip`)
- `role="group"`, `aria-label="Velg dag"`, én `<button aria-pressed>` per dag, fra i dag til i dag + 9.
- Sju dager er synlige. Resten nås med vannrett rulling, og stripen ruller valgt dag inn i synsfeltet.
- Hver dag viser ukedag, dato (bare web), faregrad og ventet nysnø i cm (tall uten «cm» i cellen slik at tosifrede verdier får god luft; enheten står i bildeteksten og fullt navn). På mobil heter første dag «I dag».
- Navn for skjermleser: «søndag 27. desember, faregrad 3 betydelig, 22 cm nysnø».

| Tilstand for faregrad | Visning |
| :--- | :--- |
| Varslet | Farge og tall fra `DANGER_LEVEL_META` |
| Tendens | Som varslet, med stiplet kant og «tendens» i navnet |
| Faregrad 0 | «?» på grå flate, «ikke vurdert» |
| Utenfor varslingsperioden | «–» på `fill-strong` |
| Laster | Nøytral plassholder |
| Henting feilet | «!» på grå flate, og `StatusNote` i Skred |

- **Nysnø gjelder ett bestemt sted, og det skal stå i UI-et.** Når et punkt er valgt, brukes punktet. Ellers brukes et referansested (`DAY_STRIP_REFERENCE_SPOT_ID = "rindabotn"` i `src/config/ski-spots.ts`, Kartverket «Rindabotnen» `61.29176, 6.9646, 644 moh.`). Teksten under stripen er «Faregrad for Indre Sogn. Nysnø ved Rindabotn (cm).» samt snødøgn-forklaringen.
- Nysnø hentes med ett kall til `/api/snow/point` for i dag til i dag + 9 etter at kartet er lastet (`onMapLoaded`). Mangler data (for eksempel over vann), vises «–», ikke «0 cm».
- Dagstripen erstatter dagfanene i `AvalancheTheme`, egen tidslinje/modusvalg og `+10 d` i Snø.

### Historikk
- Søylediagrammet i Snø kan velge dager bakover i tid. Da er ingen dag markert i stripen, og over innholdet står «Viser 18. desember» med knappen «Gå til i dag».
- Avspilling i kartet flytter `selectedDay` hvert 900 ms gjennom perioden uten å skrive URL for hvert steg, skriver `dag=` når den stopper, og stopper ved neste brukerhandling. Skredvarsel og vær hentes ikke på nytt under avspilling.

### Tester
- Enhet: `tests/unit/day-strip.test.ts`, `tests/unit/map-url.test.ts`, `tests/unit/snow-dates.test.ts`, `tests/unit/avalanche-theme.test.ts`, `tests/unit/ski-spots.test.ts`.
- E2E (godkjent av bruker): `e2e/tests/day-strip.spec.ts` og oppdaterte `avalanche.spec.ts`, `snow.spec.ts`, `weather.spec.ts`, `mobile-shell.spec.ts`.

## Akseptansekriterier
- [x] Ett dagvalg styrer skred, snøkart, snø i punkt og vær.
- [x] Dager uten dekning sier hva som mangler og hvorfor.
- [x] Nysnøtallet i stripen har alltid et oppgitt sted.
- [x] Delt lenke med `dag` åpner samme dag.
- [x] Listen i Vær viser alle sju steder for valgt dag med ett kall fra klienten.
- [x] Nedbør for dagen med overgang fra time- til 6-timerssteg er kontrollert mot en fixture med kjent fasit (`task-027`).
