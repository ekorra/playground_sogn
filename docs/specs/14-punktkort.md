# Spec 14: Punktkort – vær, snø og skredvarsel for ett sted

**Status:** Implemented (`task-029`)  
**Fase:** 1 / 2 (UX)  
**Backlog:** `task-029`  
**Forutsetter:** Spec 11, Spec 12 og Spec 13

## Mål
Ett trykk i kartet, eller valg av en topp, gir vær, snødybde og skredvarsel for stedet samlet. I dag får brukeren enten vær eller snø, avhengig av om snølaget er på.

## Når kortet åpnes

| Handling | Resultat |
| :--- | :--- |
| Trykk på åpent kart | Punktkort for posisjonen, uansett hvilke lag og tema som er aktive |
| Valg av topp i Vær eller i søk | Punktkort med toppens navn og kjente høyde |
| «Vis varsel her» på en målestasjon | Punktkort med stasjonens navn og høyde |
| Trykk på Regobs, kamera, stasjon eller vegvær | Som i dag: detaljvisning for objektet, ikke punktkort |

Reglene i `handleMapClick` for `suppressNextMapClickRef`, DOM-markører og `queryRenderedFeatures` på `INTERACTIVE_MARKER_LAYER_IDS` beholdes. Punktene er små å treffe med finger: bruk en søkeboks på ± 16 px rundt trykket i `queryRenderedFeatures` når `(pointer: coarse)` gjelder.

Kortet blir stående ved bytte av tema og dag. Det lukkes med lukk-knappen, `Escape` (web), eller når et annet objekt velges.

## Innhold

**Hode**
- Navn på toppen, eller «Valgt punkt».
- Høyde (`1258 moh.`) fra `location.elevationM`. Når kilden er `met-model`, vises «ca. 1258 moh.»
- Koordinater med tre desimaler: `61.355°N 6.940°Ø`. Dagens værpanel skriver `E`, snøpanelet skriver `Ø`. Bruk `Ø` begge steder.
- Lukk-knapp. Sett av plass til en lagre-knapp (`task-011`), men ikke vis den.

**Vær** fra `/api/weather`
- I dag: temperatur, vær, vind med retning og kast nå, og timer fremover i en rad som kan rulles (sju–åtte synlige på web, seks på mobil).
- Andre dager: laveste og høyeste temperatur, sterkeste vind og kast, samlet nedbør, og stegene for dagen. Ved 6-timerssteg står perioden («06–12»), ikke ett klokkeslett.
- Nedbør vises bare når den er over 0.
- Lenke til Yr (`buildYrForecastUrl`).

**Snø** fra `/api/snow/point`, periode valgt dag − 9 til i dag + 9 innenfor gyldig område
- Snødybde for valgt dag, søylediagram (`SnowBars`) og én linje om nysnø.
- Merk rutens høyde når den avviker mer enn 150 m fra punktets høyde: «Snømodellen regner for 980 moh. i denne ruten (1 × 1 km).» I bratt terreng er dette ofte tilfelle.
- `404` (vann eller utenfor rutenettet): «Ingen snødata her. Prøv et punkt på land.»

**Skredvarsel** fra allerede hentet varsel, uten nytt kall
- Faregrad for valgt dag og region.
- Hvilke skredproblemer som gjelder **høyden** til punktet, se under.
- Lenke til temaet Skred.

## Skredproblem og høyde
Ren funksjon i `src/lib/avalanche/elevation-match.ts`:

```ts
export type ElevationMatch = "inside" | "outside" | "unknown";
export function matchProblemElevation(
  band: ExposedHeightBand,
  elevationM: number | null,
): ElevationMatch;
```

`fill` tolkes likt som i `formatExposedHeight` i `src/lib/avalanche/varsom.ts`:

| `fill` | Betydning | `inside` når |
| ---: | :--- | :--- |
| 1 | Over `height1M` (eller alle høyder når den er `null`) | `elevationM >= height1M` |
| 2 | Under `height1M` | `elevationM <= height1M` |
| 3 | Over øvre og under nedre grense | `elevationM >= maks` eller `elevationM <= min` |
| 4 | Mellom grensene | `min <= elevationM <= maks` |
| 0 eller manglende grenser | Ikke oppgitt | alltid `unknown` |

Mangler punktet høyde, er svaret alltid `unknown`.

### Tekst
Teksten skal beskrive hva varselet sier, aldri vurdere om stedet er trygt.

| Situasjon | Tekst |
| :--- | :--- |
| Minst ett problem er `inside` | «I høydelaget varselet gjelder: vedvarende svakt lag over 1100 moh.» |
| Alle er `outside` | «Skredproblemene i varselet er oppgitt for andre høyder. Skred kan likevel løsne ovenfor deg.» |
| Minst ett er `unknown`, ingen `inside` | «Varselet oppgir ikke høyde for alle problemene. Les hele varselet.» |
| Ingen varsel for dagen | «Varsom varsler for i dag og to dager frem.» |
| Tendens | «Tendens, uten detaljer om skredproblemer.» |

**Forbudt i UI:** «trygt», «lav risiko», «greit», grønn hake eller lignende. Kortet sier ikke noe om bratthet i punktet, fordi appen bare har bratthet som kartbilde. Himmelretning oppgis fra varselet, men vurderes ikke mot punktet.

## Henting og feil
- Vær og snø hentes parallelt med hver sin `AbortController`. Nytt punkt avbryter begge.
- Delene er uavhengige: feiler snø, vises vær som normalt, og snødelen viser `StatusNote` med «Prøv igjen».
- Vis kortet med navn og koordinater med en gang. Reserver plass til innholdet, slik at kortet ikke hopper når data kommer.
- Dagbytte innenfor hentet periode gir ikke nytt kall.

## Oppsett
- **Web:** kort nederst på kartet, 16 px marg, tre kolonner (vær 3 : snø 2 : skred 2) som brytes ved smal bredde. Maks 45 % av høyden, og innholdet ruller. Etter åpning flyttes kartet med `easeTo` bare hvis punktet ellers ville ligge under kortet.
- **Mobil:** vises i arket. Trykk i kartet åpner halv høyde. Rekkefølge: vær, skred, snø. Lukk går tilbake til temaet i lav høyde.
- `role="region"`, `aria-label="Værdetaljer"` beholdes på værdelen for e2e. Hele kortet har `aria-label="Valgt punkt"`. Fokus flyttes ikke ved kartklikk, men innholdet annonseres med `aria-live="polite"` når det er lastet.
- Markøren: 26 px rund, `ink` med hvit kant og mørk ytterkant, slik at den synes på både kart og snølag. Erstatter dagens blå markør og snølagets egen ring. `data-testid="selected-weather-point"` beholdes.

## Hva som erstattes
- Punktdelen av `WeatherDetailPanel` flyttes hit. Stasjonsdelen blir egen `StationDetail`.
- `SnowPointDetailPanel` fjernes når kortet og temaet Snø dekker sammendrag, graf og tabell.
- `syncSnowPointMarker` fjernes hvis den ikke lenger er i bruk.

## Tester
- `tests/unit/elevation-match.test.ts`: alle verdier av `fill`, grenseverdier, byttede grenser, manglende høyde.
- Enhet for tekstvalget i tabellen over, inkludert at ingen forbudte ord forekommer.
- E2E (krever godkjenning): trykk i kartet med snølaget på og av gir samme kort. Snø feiler, vær vises.

## Akseptansekriterier
- [x] Trykk på åpent kart gir samme kort uansett tema og aktive lag.
- [x] Vær og snø lastes og feiler uavhengig av hverandre.
- [x] Høydevurderingen følger tabellen og er testet for alle `fill`-verdier.
- [x] Ingen tekst antyder at et sted er trygt.
- [x] Valgt punkt er synlig etter at kortet er åpnet, på 390 × 844 og 1280 × 800.
