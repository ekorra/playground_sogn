# Spec 13: Felles dagvelger og flerdagers værvarsel

**Status:** Planned  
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
| MET Locationforecast | Timesoppløsning ca. 60 timer, deretter 6-timerssteg til ca. 10 dager | `/api/weather` kutter i dag etter 24 steg |
| Regobs | Historikk | Følger ikke valgt dag |
| Kamera, Frost, vegvær | Nå | Følger ikke valgt dag |

UI-et skal aldri fylle hull med gjetninger. Manglende dekning vises som manglende.

### Snødøgnet
Nedbørdøgnet for målingene bak snøkartene går fra kl. 07 til kl. 07 og føres på dagen det slutter. `sdfsw` for søndag gjelder da snø fra lørdag kl. 07 til søndag kl. 07. **Kontroller dette mot dokumentasjonen for NVE GTS før implementering.** Stemmer det, skal hjelpeteksten si: «Nysnø siste døgn frem til kl. 07.»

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
- Hver dag viser ukedag, dato (bare web), faregrad og ventet nysnø i cm. På mobil heter første dag «I dag».
- Navn for skjermleser: «søndag 27. desember, faregrad 3 betydelig, 22 cm nysnø».

| Tilstand for faregrad | Visning |
| :--- | :--- |
| Varslet | Farge og tall fra `DANGER_LEVEL_META` |
| Tendens | Som varslet, med stiplet kant og «tendens» i navnet |
| Faregrad 0 | «?» på grå flate, «ikke vurdert» |
| Utenfor varslingsperioden | «–» på `fill-strong` |
| Laster | Nøytral plassholder |
| Henting feilet | «!» på grå flate, og `StatusNote` i Skred |

- **Nysnø gjelder ett bestemt sted, og det skal stå i UI-et.** Når et punkt er valgt, brukes punktet. Ellers brukes et referansested (`DAY_STRIP_REFERENCE_SPOT_ID` i `src/config/ski-spots.ts`, forslag: `rindabotn`). Teksten under stripen er «Faregrad for Indre Sogn. Nysnø ved Rindabotn.» Skissene mangler stedsnavnet.
- Nysnø hentes med ett kall til `/api/snow/point` for i dag til i dag + 9. Mangler data (for eksempel over vann), vises «–», ikke «0 cm».
- Dagstripen erstatter dagfanene i `AvalancheForecastCard` og `+10 d` i `SnowLayerControls`.

### Historikk
- Søylediagrammet i Snø kan velge dager bakover i tid. Da er ingen dag markert i stripen, og over innholdet står «Viser 18. desember» med knappen «Gå til i dag».
- Avspilling i kartet flytter `selectedDay` hvert 900 ms gjennom perioden og stopper ved neste brukerhandling. Skredvarsel og vær hentes ikke på nytt under avspilling.

### Tester
- Enhet: serialisering av `dag`, valg av varsel for dag, oppbygging av stripen for alle tilstander i tabellen.
- E2E (krever godkjenning): velg en dag og kontroller at faregrad, snøkartets dato og vær endres sammen. `avalanche.spec.ts` må slutte å forvente `role="tab"`.

## Akseptansekriterier
- [ ] Ett dagvalg styrer skred, snøkart, snø i punkt og vær.
- [ ] Dager uten dekning sier hva som mangler og hvorfor.
- [ ] Nysnøtallet i stripen har alltid et oppgitt sted.
- [ ] Delt lenke med `dag` åpner samme dag.
- [ ] Listen i Vær viser alle sju steder for valgt dag med ett kall fra klienten.
- [ ] Nedbør for dagen med overgang fra time- til 6-timerssteg er kontrollert mot en fixture med kjent fasit.
