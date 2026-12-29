# Spec 12: Redesign – temaer, designsystem og responsivt skall for web og mobil

**Status:** Implemented (`task-018`–`task-026`, `task-032`)  
**Fase:** 1 / 2 (UX)  
**Backlog:** `task-018`–`task-026`, `task-032`  
**Bygger på:** Spec 11 (feilretting). **Utvides av:** Spec 13 (dagvelger), Spec 14 (punktkort), Spec 15 (søk og posisjon).

## Mål
Gjøre appen enkel å bruke for turplanlegging på PC og fullt brukbar på telefon, uten å fjerne funksjoner. Ny organisering følger spørsmålene en skiløper stiller, ikke hvilken datakilde svaret kommer fra.

## Designreferanse
Bildene viser målbildet. **Tall, faregrader, skredproblemer og kamerabilder i skissene er eksempeldata.** Der bildet og teksten i specen er ulike, gjelder teksten.

| Web (1440 × 900) | |
| :--- | :--- |
| ![Skred](./assets/redesign/web-skred.jpg) | ![Snø](./assets/redesign/web-sno.jpg) |
| ![Vær](./assets/redesign/web-vaer.jpg) | ![Kamera og 3D](./assets/redesign/web-kamera-3d.jpg) |

| Start | Skred | Snø | Trykk i kartet |
| :--- | :--- | :--- | :--- |
| ![Start](./assets/redesign/mobil-start.jpg) | ![Skred](./assets/redesign/mobil-skred.jpg) | ![Snø](./assets/redesign/mobil-sno.jpg) | ![Punkt](./assets/redesign/mobil-punkt.jpg) |

| Vær | Kamera | Kartvalg |
| :--- | :--- | :--- |
| ![Vær](./assets/redesign/mobil-vaer.jpg) | ![Kamera](./assets/redesign/mobil-kamera.jpg) | ![Kartvalg](./assets/redesign/mobil-kartvalg.jpg) |

Originale designskisser er bevart uendret i `docs/specs/assets/redesign/`. Dagstripen (Spec 13, `task-028`), samlet punktkort (Spec 14, `task-029`), stedssøk (Spec 15, `task-030`) og min posisjon (Spec 15, `task-031`) er nå implementert sammen med `task-032`.

### Implementert app (live produksjon)
Skjermbildene under er tatt med Playwright Chromium mot live Cloud Run (`https://playground-sogn-ma4i6ivj4a-nw.a.run.app`, revisjon `playground-sogn-00032-g65`, commit `e00a300`) med ekte kartfliser, Varsom, NVE seNorge, MET Norway og lokale webkameraer.

| Web (1440 × 900) | |
| :--- | :--- |
| ![Skred (implementert)](./assets/implemented/desktop-skred.png) | ![Snø (implementert)](./assets/implemented/desktop-sno.png) |
| ![Vær (implementert)](./assets/implemented/desktop-vaer.png) | ![Kamera (implementert)](./assets/implemented/desktop-kamera.png) |
| ![Samlet punktkort – Togga (implementert)](./assets/implemented/desktop-punktkort.png) | |

| Mobil Skred (390 × 844) | Mobil Punktkort (390 × 844) | Mobil Kamera (390 × 844) |
| :--- | :--- | :--- |
| ![Mobil Skred (implementert)](./assets/implemented/mobile-skred.png) | ![Mobil Punktkort – Togga (implementert)](./assets/implemented/mobile-punktkort.png) | ![Mobil Kamera (implementert)](./assets/implemented/mobile-kamera.png) |

*Oppdatert etter audit-fiks (PR #51, `e00a300`):* Begge observasjonene fra første live-kjøring (`37af975`) er rettet og verifisert i bildene over — `DayStrip` viser rene tall uten kollisjon (`(cm)` i bildeteksten), og på mobil (`390 × 844`) holder kartet `Togga`-markøren sentrert synlig over bunnarket (`cx=195, cy=224`, `sheetTop=375`).

## Problemer i dagens UI
- Åtte flytende bokser i to stabler, delt etter datakilde (NVE, seNorge, Frost, Regobs, Vegvesen). Vær finnes tre steder.
- Venstre stabel er `min(21rem, …)` = 336 px og høyre stabel `min(19rem, …)` = 304 px. På en 390 px bred telefon konkurrerer de om samme plass.
- Kartklikk gir vær eller snø avhengig av om snølaget er på (`handleMapClick` i `SogndalMap.tsx`). Det er ikke synlig for brukeren.
- 176 klasser bruker `text-[9px]`, `text-[10px]` eller `text-[11px]`. Mange knapper er 24–28 px høye.
- `SogndalMap.tsx` er 2544 linjer med nesten 60 `useState`, og seks gjensidig utelukkende valg nullstilles for hånd i hver handler.
- 3D-hjelpen beskriver bare mus og tastatur.

## Prinsipper
1. **Fire temaer:** Skred, Snø, Vær, Kamera. Samme rekkefølge og ikoner på web og mobil.
2. **Kartet er hovedflaten.** Paneler dekker aldri mer enn de må, og valgt punkt skal være synlig.
3. **Farge er forbeholdt data.** Faregrad, bratthet, utløp, snø og Regobs-kategorier har farger. Knapper, faner og valg er mørke, hvite og grå. Slik kan ingen kontroll forveksles med en fareklasse.
4. **Kartlag er uavhengige av tema.** Et lag brukeren har slått på, blir stående ved temabytte. Aktive lag vises alltid i tegnforklaringen på kartet med egen av-knapp.
5. **Ingen funksjon forsvinner.** Se tabellen «Fra dagens UI til nytt UI».
6. **Sikkerhetsteksten er alltid med:** «Alltid sjekk offisielt varsel på varsom.no og gjør egne vurderinger i fjellet.» vises nederst i hvert tema.

---

## Fra dagens UI til nytt UI

Revidert i `task-032` mot implementert kode (390 × 844 og 1440 × 900):

| Funksjon i dag | Komponent i dag | Nytt sted | Task | Status (`task-032`) |
| :--- | :--- | :--- | :--- | :--- |
| Tittel, koordinater og zoom | `<header>` i `SogndalMap` (`MapHeader.tsx` fjernet) | Tittel i panelhodet på web (`DesktopShell`); `sr-only` h1 på mobil med søkeknapp. Koordinater i `PointCard`. Zoomnivå vises ikke | 020 | ok |
| Versjonsmerke (`data-testid="app-version"`) | `SogndalMap` | Nederst i «Kartvalg» (`MapControls` og `MobileKartvalgPanel`) | 020, 026 | ok |
| Hurtigvalg for sju steder | `SkiSpotBar` (fjernet) | Vær (`WeatherTheme`): liste med vær per sted sortert høyest først | 024 | ok |
| Skredvarsel, problemer, råd, dagfaner | `AvalancheForecastCard` (fjernet) | Skred (`AvalancheTheme`). Dagfaner flyttet til felles `DayStrip` (Spec 13) | 022, 028 | bevisst endret (dagfaner → `DayStrip`) |
| Bratthet av/på og opasitet | `LayerControlPanel` (fjernet) | Skred (`AvalancheTheme`) + Kartvalg (`AllLayersSection`) | 022, 026 | ok |
| Utløpssoner av/på og opasitet | `LayerControlPanel` (fjernet) | Skred (`AvalancheTheme`) + Kartvalg (`AllLayersSection`) | 022, 026 | ok |
| Regobs: av/på, tidsrom, type, liste | `RegobsLayerControls` + `RegobsObservationList` (begge fjernet) | Skred (`AvalancheTheme`), innebygd liste når laget er på | 022 | ok |
| Regobs-detaljer med bilder | `RegobsDetailPanel` | Detaljvisning i panel/ark (`MapDetailPanel` / `AvalancheTheme`) med «Tilbake» | 022 | ok |
| Snøkart: tema, modus, tidslinje, avspilling, periode, opasitet | `SnowLayerControls` (fjernet) | Snø (`SnowTheme`) + felles `DayStrip`. Modusvalg («Aggregert»/«Fremover») fjernet fordi valgt dag styrer historikk/prognose | 023, 028 | bevisst endret (tidslinje/modus → `DayStrip`) |
| Snødybde i punkt: sammendrag, graf, tabell | `SnowPointDetailPanel` (fjernet i `029`) | Snø (`SnowTheme`: graf og `SnowDailyTable`) + `PointCard` (`PointSnow`) | 023, 029 | ok |
| Værvarsel i punkt | `WeatherDetailPanel` (fjernet i `029`) | Punktkort (`PointCard` + `PointWeather`) | 024, 029 | ok |
| Frost-stasjoner av/på og detaljer | `LayerControlPanel`, `WeatherDetailPanel` | Vær (`WeatherTheme` + `StationDetail` med «Vis Yr-varsel her»). Markører oppdatert til designtokens i `task-032` | 024, 032 | ok |
| Vegværstasjoner: av/på, liste, detaljer | `VegvesenLayerControls`, `VegvesenWeatherDetailPanel` | Kamera (`CameraTheme`: av/på og liste) + bryter i Vær + `VegvesenWeatherDetailPanel` i `MapDetailPanel` | 024, 025 | ok |
| Webkameraer: av/på, kilde, status, liste | `VegvesenLayerControls` | Kamera (`CameraTheme`: `Alle`/`Fjell`/`Veg`, 2-kol bildekort, «Skjul utilgjengelige») | 025 | ok |
| Kamera i stort format, retninger, oppdater | `CameraModal` | Uendret funksjon + fokusfelle, fokusretur, sveip/faner og «Vis i kartet». Fullskjerm på mobil (`>= 48 px` lukk) | 025 | ok |
| Bakgrunnskart (3) | `LayerControlPanel` (fjernet) | Kartvalg (`BasemapSection` i `MapControls` og `MobileKartvalgPanel`) | 026 | ok |
| Tilbake til Sogndal | `LayerControlPanel` (fjernet) | Kartvalg (`MapControls` og `MobileKartvalgPanel`) | 026 | ok |
| Terrengskygge | `Terrain3DControls` | Kartvalg (`AllLayersSection` med `skygge=1` i URL) | 026 | ok |
| 3D: vinkel, rotasjon, sveip, overdrivelse, dra-modus, hjelp | `Terrain3DControls` | 3D-knapp med eget kort; forenklet berøringshjelp og skjult dra-modus/tastatursnarveier ved `(pointer: coarse)` | 026 | ok |
| Tegnforklaring | `MapLegend` | Øverst på kartet, kompakt og vannrett med av-knapp; `+ N til` på mobil | 026 | ok |
| Zoom og kompass | `NavigationControl` | Egne 48 px knapper på web (`MapControls`); mobil bruker fingre | 020, 021 | ok |
| Målestokk | `ScaleControl` | Beholdes nederst på kartet (skjules når mobilarket er i hel høyde) | 020 | ok |
| Innlogging | `AuthStatus` via `topLeftExtra` | Ikonknapp (`ThemeNav` / `MobileShell`) som åpner kort/dialog; skjult når Firebase ikke er konfigurert | 020, 021 | ok |
| Kildekreditering (`aria-label="Kartkilder"`) | `SogndalMap` | Alltid synlig nederst på web (`MapAttribution`); på mobil «Kilder»-knapp over og nederst i arket | 020, 021 | ok |
| Flisfeil-varsel | `SogndalMap` | Beholdes øverst på kartet (`DesktopMapOverlays` og `MobileShell`) | 020, 021 | ok |

---

## Designsystem (`task-019`)

### Farger
Legges som CSS-variabler i `@theme` i `src/app/globals.css` (Tailwind v4), slik at `bg-ink`, `text-muted` osv. virker. Komponentene skal bruke disse navnene, ikke `slate-*`/`sky-*`.

| Token | Verdi | Bruk | Kontrast |
| :--- | :--- | :--- | :--- |
| `--color-ink` | `#12242B` | Tekst, temameny, valgt tilstand | 16,0 : 1 på hvit |
| `--color-surface` | `#FFFFFF` | Paneler, kort, knapper på kartet | – |
| `--color-ground` | `#F3F6F7` | Sidebakgrunn | – |
| `--color-fill` | `#EDF2F3` | Søkefelt, uvalgte segmenter, sekundærknapper | – |
| `--color-fill-strong` | `#DCE5E8` | Tom faregrad, kompassrose | – |
| `--color-line` | `#D9E1E4` | Skillelinjer (kun dekor) | – |
| `--color-outline` | `#6F838B` | Kant på kontroller, bryter i av-stilling | 4,0 : 1 på hvit |
| `--color-muted` | `#4E626A` | Sekundærtekst | 6,4 : 1 på hvit, 5,7 : 1 på `fill` |
| `--color-on-ink-muted` | `#C9D6DA` | Uvalgte temaer i menyen | 10,8 : 1 på `ink` |
| `--color-snow-past` | `#2C8FBF` | Søyler for beregnet snødybde | 3,6 : 1 på hvit |
| `--color-snow-forecast` | `#DDF1FA` med kant `#2C8FBF` | Søyler for prognose | kant 3,6 : 1 |

- Skissene bruker `#8C9EA5` for bryter i av-stilling. Den har bare 2,8 : 1 mot hvit. Bruk `--color-outline`.
- Datafarger beholdes: `DANGER_LEVEL_META`, `STEEPNESS_LEGEND`, `RUNOUT_LEGEND`, `SENORGE_*_LEGEND` og `REGOBS_CATEGORY_META`. Tekst på faregrad 1–3 er `ink`, på 4–5 hvit.
- Feil, advarsel og utdatert data markeres med ikon og tekst på `fill`, ikke med fargede flater som kan ligne en faregrad.
- Kun lyst tema i denne omgangen. Alle farger går via tokens, slik at mørkt tema kan legges til senere.

### Skrift
- **Schibsted Grotesk** (Google Fonts, åpen lisens) via `next/font/google` med `subsets: ["latin"]`, vekter 400–800 og `display: "swap"`. Fonten hentes ved bygging, så `npm run build` trenger nett. Hvis byggemiljøet blokkerer Google Fonts, legges woff2-filen i repoet og lastes med `next/font/local`.
- `font-variant-numeric: tabular-nums` globalt. Ingen monospace for tall.

| Rolle | Web | Mobil | Vekt |
| :--- | :--- | :--- | :--- |
| Stort tall (snødybde) | 40 px | 38 px | 800 |
| Tall i punktkort | 28 px | 34 px | 800 |
| Faregrad-navn | 26 px | 26 px | 800 |
| Tittel | 20–22 px | 22–24 px | 800 |
| Seksjonstittel | 16 px | 17 px | 700 |
| Brødtekst | 15–16 px | 16–17 px | 400 |
| Hjelpetekst | 13 px | 14 px | 400 |
| Minste tillatte | 12 px (kun skala og kreditering) | 12 px (kun skala og kreditering) | 400 |

### Form og mål
- Radius: 8–10 px på små kontroller, 12 px på knapper, 16 px på punktkort, 20 px på toppen av mobilarket.
- Skygge på kartet: `0 2px 10px rgb(18 36 43 / .22)` (knapper), `0 4px 24px rgb(18 36 43 / .30)` (kort).
- Avstand i trinn på 4 px. Panelmarg 20 px på web, 16 px på mobil.
- **Trykkflate:** minst 44 × 44 px på mobil (48 px for knapper på kartet), minst 36 px høyde på web.
- Fokus: 3 px `ink`-ramme med 2 px avstand. På mørk meny: hvit ramme.

### Ikoner
Inline SVG, `viewBox="0 0 24 24"`, strek 1,8, runde ender, `currentColor`. Samles i `src/components/ui/Icon.tsx`.

| Ikon | `path d` |
| :--- | :--- |
| Skred | `M2.5 20 10 5l4 7 2-3 5.5 11zM10 5l1.5 6-3 3 2.5 6` |
| Snø | `M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5` |
| Vær | `M7 19h10.5a4 4 0 0 0 .5-8 6 6 0 0 0-11.6-1.5A4.8 4.8 0 0 0 7 19z` |
| Kamera | `M3 7h4l2-3h6l2 3h4v13H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z` |
| Kartvalg | `m12 3 9 5-9 5-9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5` |
| Posisjon | `M20.5 3.5 3.5 10.5l7 3 3 7z` |

### UI-primitiver (`src/components/ui/`)

| Komponent | Krav |
| :--- | :--- |
| `IconButton` | Påkrevd `label` (blir `aria-label`), valgfri `pressed`, størrelse 40/48 |
| `SegmentedControl` | `role="group"` med `aria-label`, knapper med `aria-pressed`. Valgt = `ink` med hvit tekst |
| `LayerSwitch` | **Ekte `<input type="checkbox">`** med bryterutseende, navn og hjelpetekst. Ikke `role="switch"`: e2e-testene bruker `getByRole("checkbox")`, som ikke treffer `switch` |
| `DangerBadge` | Tall 0–5, størrelsene 26/30/48/64, `aria-label="Faregrad N: Navn"`, tom tilstand «–» |
| `SnowBars` | Søylediagram, se `task-023` |
| `StatusNote` | Laster, feil med «Prøv igjen», utdatert, tom, ikke konfigurert. Feil bruker `role="alert"` |
| `Card` | Flate med radius og skygge |

Ren hjelpelogikk og WCAG 2.2-kontrastberegning ligger i `src/lib/ui/tokens.ts` og `src/lib/ui/primitives.ts`. Den interne kontrollsiden `/dev/ui` (`src/app/dev/ui/page.tsx`) kjører med `dynamic = "force-dynamic"` og returnerer `notFound()` når `APP_ENV === "production"` (satt i `.github/workflows/deploy-cloud-run.yml`).

---

## Sideoppbygging

### Én kartinstans
MapLibre-kartet skal monteres **én gang** og aldri monteres på nytt ved bytte mellom web og mobil, eller ved temabytte. Skallet legges rundt kartcontaineren, og `map.resize()` kalles når containerens størrelse endres (`ResizeObserver`).

### Bruddpunkt
| Bredde | Skall |
| :--- | :--- |
| `≥ 1024 px` | Web: meny + panel + kart ved siden av hverandre |
| `640–1023 px` | Mobilskall. Arket er maks 480 px bredt og ligger til venstre |
| `< 640 px` | Mobilskall i full bredde |
| Høyde `< 500 px` (telefon på tvers) | Mobilskall. Arket ligger til venstre i 360 px bredde og full høyde, bunnmenyen blir smal sidemeny |

Valget gjøres med en `useMediaQuery`-hook basert på `useSyncExternalStore`, med web som serververdi. **Render bare ett skall om gangen.** To skjulte kopier gir doble `id`-er og doble regioner, og gjør skjermleser og Playwright upålitelige.

### Web (`task-020`)
```text
┌──────┬──────────────────┬───────────────────────────────────────────┐
│ Meny │ Panel 380 px     │ Kart (resten)                             │
│ 80px │  Hode            │  [Tegnforklaring]              [Kartvalg] │
│      │  ─────────────   │                                [3D]       │
│      │  Temainnhold     │                                [+ / −]    │
│      │  (ruller)        │                                           │
│      │                  │  ┌ Punktkort (Spec 14) ─────────────────┐ │
│ Logg │                  │  └──────────────────────────────────────┘ │
│ inn  │                  │                    Kildekreditering       │
└──────┴──────────────────┴───────────────────────────────────────────┘
```
- Rot: `100dvh`, ingen rulling på siden. Bare panelets innhold ruller.
- Meny: `<nav aria-label="Temaer">`, `ink`-bakgrunn, fire knapper med ikon og tekst, `aria-pressed`. Valgt er hvit flate med mørk tekst. «Logg inn» nederst.
- Panelhodet står fast og har `<h1>Playground Sogn</h1>`.
- Kartknapper oppe til høyre, 48 px, 16 px fra kanten. Kort som åpnes, legger seg til venstre for knappene.
- Lave vinduer (høyde < 800 px): punktkortet får maks 45 % av høyden og ruller, slik at valgt punkt fortsatt er synlig.

### Mobil (`task-021`)
```text
┌─────────────────────────┐
│ [Søk…            ] [👤] │  12 px fra sikker kant
│ [Tegnforklaring  ✕]     │
│                         │
│         Kart     [Lag]  │
│                  [3D ]  │
│                  [Pos]  │
├───────── ▬ ─────────────┤  Ark: lav / halv / hel
│ Temainnhold             │
├──────┬──────┬─────┬─────┤
│Skred │ Snø  │ Vær │ Kam.│  Bunnmeny 64 px + sikker kant
└──────┴──────┴─────┴─────┘
```
- **Bunnmeny:** `<nav aria-label="Temaer">`, 64 px høy pluss `env(safe-area-inset-bottom)`.
- **Ark** (`BottomSheet`) ligger over bunnmenyen med tre høyder:

| Høyde | Verdi | Hva brukeren ser |
| :--- | :--- | :--- |
| Lav | 260 px | Dagstripe og hovedsvaret (`task-035`, maks `half − 48 px` på lave skjermer) |
| Halv | 48 % av synlig høyde | Hovedinnholdet, og valgt punkt over arket |
| Hel | Opp til 74 px under sikker topp | Alt innhold. Kartknappene skjules |

- Start: tema Skred, lav høyde.
- Trykk på et tema: åpner halv hvis arket er lavt, ellers beholdes høyden. Trykk på valgt tema når arket er halvt eller helt: lav.
- Dra i håndtaket eller i arkets topp. Slipp velger nærmeste høyde, og et raskt sveip (> 0,5 px/ms) går ett steg i sveipretningen. Fra lav høyde sveipes arket helt bort (Spec 18, `task-068`). Bruk pointer-events, `transform` for bevegelse og `touch-action: none` på håndtaket.
- Innhold som ruller: når innholdet er rullet til toppen og brukeren drar ned, flyttes arket. Ellers ruller innholdet. `overscroll-behavior: contain`.
- Håndtaket er en `<button>` med `aria-expanded` og navnet «Gjør panelet større» / «Gjør panelet mindre». Enter, mellomrom og pil opp/ned bytter høyde. `Escape` går til lav.
- `prefers-reduced-motion`: bytt høyde uten animasjon.
- **Kartet tar hensyn til arket:** `map.setPadding({ bottom: arkhøyde + menyhøyde, top: 72 })` når arket hviler, slik at `flyTo`/`easeTo` plasserer valgt punkt i den synlige delen. Ikke oppdater padding per bilde under draing.
- Kartknapper (48 px) nede til høyre, 12 px over arket: Kartvalg, 3D, Min posisjon (Spec 15).
- `viewport` i `src/app/layout.tsx`: `width=device-width`, `initial-scale=1`, `viewport-fit=cover`, `themeColor: "#12242B"`. Ikke sperr zoom.
- Skjemafelt har minst 16 px skrift, ellers zoomer iOS Safari inn ved fokus.
- Ingen funksjon kan være avhengig av hover, høyreklikk eller tastatur.

Implementert i `task-021` med `src/lib/ui/sheet.ts`, `src/hooks/useVisualViewport.ts`, `src/hooks/useMobileShellState.ts` og `src/components/shell/{MobileShell,MobileDialogs,MobileKartvalgPanel,BottomSheet,BottomNav}.tsx`. «Kilder» vises både over arket og nederst i arket slik at kreditering (`Kartkilder`) alltid kan nås i hel høyde. `LegacyMapOverlays.tsx` er fjernet.

---

## Temaene

Alle fire har samme rekkefølge: hovedsvar, detaljer, «Vis i kartet» (lagbrytere), sikkerhetstekst.

### Skred (`task-022`)
1. **Hovedsvar:** `DangerBadge` 64 px, navn på faregraden, region og dato, `mainText` i sin helhet (i dag kuttes den etter tre linjer). `emergencyWarning` over alt annet når den finnes.
2. **Skredproblemer**, åpne som standard: himmelretningsrose, problemnavn, høyde og himmelretninger i ord, utløsbarhet, størrelse og utbredelse. `causeName` og `summaryText` ligger bak «Mer om problemet».
3. **Ferdselsråd**, deretter «Svake lag og snødekke» sammenfoldet, og lenken til varsom.no.
4. **Vis i kartet:** Bratthet, Utløpssoner (hver med styrke når på), Regobs-observasjoner.
5. **Regobs** når laget er på: tidsrom, type, og listen direkte under. Valg åpner detaljer i samme panel med tilbakeknapp.

### Snø (`task-023`)
1. **Hva kartet viser:** Snødybde eller Nysnø per døgn. Snølaget slås på når temaet åpnes første gang i økten, og aldri på nytt hvis brukeren har slått det av.
2. **Hovedsvar:** sted, dag og snødybde. Uten valgt punkt: «Trykk i kartet for å se snødybde.»
3. **Søylediagram** med dager som kan velges. Fylte søyler til og med i dag, omriss for prognose, valgt dag i `ink`. Skill med form, ikke bare farge.
4. **Tilbakeblikk:** 10 dager, 30 dager, Sesong, Egne datoer. Datofeltene vises bare for «Egne datoer». Avspilling i kartet.
5. **Tabell** dag for dag, sammenfoldet. Summer: endring i snødybde, samlet nysnø, største snødybde.
6. seNorge er en **modell**. Bruk «beregnet», aldri «målt».

Implementert i `task-023` med `src/lib/snow/snow-ui.ts`, `src/hooks/useSnowAutoEnable.ts`, `src/components/ui/SnowBars.tsx`, `src/components/snow/SnowDailyTable.tsx` og `src/components/themes/SnowTheme.tsx`. Standard periode er blandet `-9..+6` dager i `useSnowLayer`, med midnatt-rullering i `src/lib/snow/dates.ts`, og i `task-028`/`task-029` er modusknappene flyttet til felles `DayStrip` og `SnowPointDetailPanel` erstattet av samlet `PointCard` (Spec 14). Dekket av `tests/unit/snow-ui.test.ts` og `e2e/tests/snow.spec.ts`.

### Vær (`task-024`)
1. **Liste over de sju stedene**, sortert etter høyde, med vær, temperatur og vind. Valg flyr kartet dit og åpner detaljene.
2. **Vis i kartet:** Værstasjoner (Frost) og Vegvær.
3. **Målestasjoner i nærheten** når laget er på.

### Kamera (`task-025`)
1. **Type:** Alle, Fjell (lokale), Veg (Vegvesen).
2. **Bildekort** i to kolonner med navn, høyde eller veg og retning, og alder på bildet.
3. **Skjul utilgjengelige** som bryter. Gamle og utilgjengelige kamera merkes med tekst på kortet.
4. **Vis i kartet:** Webkameraer, Vegværstasjoner. **Vegvær** som liste under når laget er på.

Implementert i `task-025` med `src/lib/cameras/view-model.ts`, `src/components/themes/CameraTheme.tsx`, oppdatert lazy `useCameras` (henter én gang når temaet åpnes eller kartlaget slås på) og oppgradert `CameraModal` (fokusfelle, fokusretur, sveip/piltaster/faner mellom retninger og «Vis i kartet»). `e2e/tests/vegvesen.spec.ts` og `e2e/tests/mobile-shell.spec.ts` er oppdatert etter godkjenning.

### Kartvalg, tegnforklaring og 3D (`task-026`)
- **Kartvalg** (`role="region"`, `aria-label="Kartlag og bakgrunnskart"`): bakgrunnskart, alle lagbrytere samlet, styrke per aktivt lag, terrengskygge, «Tilbake til Sogndal», kilder og versjon.
- **Tegnforklaring** øverst på kartet: én vannrett rad per aktivt lag med navn, fargeskala og av-knapp. På mobil vises ett lag om gangen med «+ 1 til» når flere er på. (`task-034`: `MapLegend` unngår dobbel `calc(100%-...)`-subtraksjon mot krympet forelder og bruker romsligere desktop-kolonner for `sd`/`sdfsw`, uten fast `min-w` på mobil/landskap.)
- **3D på web:** himmelretning, vinkel (Topp 0°, Skrå 55°, Horisont 75° og skyvekontroll), roter ±45°, nord opp, 360°, 1,0x/1,3x, dra-modus og hjelp.
- **3D på mobil:** knappen slår 3D av og på. Vri og vipp gjøres med to fingre (MapLibres `touchZoomRotate` og `touchPitch`). En kompasspil gir nord opp, og resten av valgene ligger i Kartvalg (`task-067`, Spec 10). Dra-modus og tastatursnarveier skjules når `(pointer: coarse)` gjelder.

---

## Tilstandsmodell (`task-018`)

### Ett valg om gangen
Dagens seks separate valg (`selectedObservation`, `selectedStation`, `selectedWeatherStation`, `selectedCamera`, `selectedSnowCoords`, `weatherForecast` + `selectedSpotId`) erstattes av én verdi i `src/types/selection.ts`:

```ts
export type MapSelection =
  | { readonly kind: "none" }
  | {
      readonly kind: "point";
      readonly lat: number;
      readonly lng: number;
      readonly altitudeM: number | null; // kun når høyden er kjent på forhånd
      readonly label: string | null;
      readonly spotId: string | null;
    }
  | { readonly kind: "observation"; readonly regId: number }
  | { readonly kind: "station"; readonly stationId: string }
  | { readonly kind: "roadStation"; readonly stationId: string }
  | { readonly kind: "camera"; readonly cameraId: string };
```

Detaljdata slås opp fra riktig datakilde med id-en, slik at en oppdatering av listen også oppdaterer detaljvisningen (slik kamera og vegvær virker i dag).

### Tema og URL
- `type ThemeId = "avalanche" | "snow" | "weather" | "cameras"`, i `src/config/themes.ts` med navn, ikon og rekkefølge.
- Nye, valgfrie URL-parametere i `src/lib/map-url.ts`:

| Parameter | Verdier | Utelates når |
| :--- | :--- | :--- |
| `tema` | `sno`, `vaer`, `kamera` | Skred (standard) |
| `layers` | utvides med `snow`, `regobs`, `cameras`, `roadweather` | ingen lag er på |

- Standard URL skal fortsatt være helt tom. Gamle lenker skal virke uendret. Ukjente verdier ignoreres.
- `FEATURE_LAYER_ORDER` utvides, men rekkefølgen `steepness, runout, stations, …` beholdes, siden e2e-testene sjekker `layers=steepness,runout` og `layers=stations`.
- Arkhøyde, åpne kort og snøavspilling lagres ikke i URL.

### Kartklikk
`task-018` beholder dagens oppførsel (snøpunkt når snølaget er på, ellers vær). Den endres først i Spec 14.

---

## E2E-tester som påvirkes
`e2e/` er beskyttet. **Hver oppgave under må få godkjenning fra brukeren før testene endres**, og endringen må ligge i samme PR som UI-endringen, ellers stopper den påkrevde sjekken `E2E Smoke Tests (Playwright)` merge.

For å holde endringene små skal disse tilgjengelige navnene bevares: `Playground Sogn` (h1), `Kartlag og bakgrunnskart`, `Tegnforklaring`, `Skredvarsel fra Varsom`, `Filter for Regobs-observasjoner`, `Observasjonsdetaljer`, `Værdetaljer`, `Hurtigvalg for skisteder og topper`, `Kameraer og vegvær`, `Detaljer for vegværstasjon`, `3D-terreng og navigasjon`, `Kartkilder`, samt `data-testid`-ene `map-container`, `terrain-3d-toggle`, `station-marker-*` og `auth-status-*`.

Synlig tekst kan være kortere enn det tilgjengelige navnet når den er en del av det, for eksempel synlig «Bratthet» med navnet «Bratthetskart».

| Test | Hvorfor den knekker | Oppgave | Forventet endring |
| :--- | :--- | :--- | :--- |
| `map-layers.spec.ts` | Forventer at regionen «Kartlag og bakgrunnskart» er synlig ved last på 1280 px | 020 | Åpne «Kartvalg» før bakgrunnskart velges, også etter `reload()` |
| `weather.spec.ts` (2 tester) | Stasjonsbryter og hurtigvalg ligger i Vær | 020 | Klikk temaet «Vær» først |
| `vegvesen.spec.ts` (3 tester) | Regionen «Kameraer og vegvær» ligger i Kamera | 020 | Klikk temaet «Kamera» først |
| `auth.spec.ts` | Innlogging ligger bak ikonknapp | 020 | Klikk «Logg inn» først |
| `avalanche.spec.ts` | Problemer og råd vises uten «Vis skredproblemer & råd» | 022 | Fjern utvid/skjul-stegene. Antall faner endres i Spec 13 |
| `weather.spec.ts` | Hurtigvalg blir liste, temperaturformat endres | 024 | Oppdater forventet tekst |
| `vegvesen.spec.ts` | Liste vises uten «Vis kameraer (N)» | 025 | Fjern steget som åpner listen |
| `terrain-3d.spec.ts` | Bør virke uendret. `page.mouse`-koordinatene (x 480–620) treffer kartet når meny og panel er 460 px brede | 026 | Kontroller. Panelbredde over 460 px knekker testen |

Bruk `getByRole("button", { name: "Vær", exact: true })`. Uten `exact` treffer «Vær» også andre knapper.

---

## Rekkefølge og leveranser
Hver oppgave skal kunne merges alene og etterlate en app som virker, siden `main` deployes automatisk.

```text
014–017 feilretting ─┐
018 tilstand/hooks ──┴─ 020 webskall ─ 021 mobilskall ─┬─ 022 Skred
019 designsystem ─────┘                                ├─ 023 Snø
                                                       ├─ 024 Vær
                                                       ├─ 025 Kamera
                                                       └─ 026 Kartvalg og 3D
```
I `task-020` flyttes dagens paneler inn i temaene med nytt ytre, uten at innholdet bygges om. Innholdet bygges om i `task-022`–`task-026`.

## Ikke med
- Mørkt tema, PWA og offline-kart (se Spec 08).
- Favoritter (`task-011`). Punktkortet i Spec 14 skal ha plass til en lagre-knapp senere.
- Rutetegning og GPX.
- Nye datakilder.

## Akseptansekriterier
- [x] Alle rader i «Fra dagens UI til nytt UI» er dekket og kan nås på både web og mobil (revidert i `task-032`).
- [x] På 360 × 640, 390 × 844, 768 × 1024, 1280 × 800 og 1440 × 900 er det ingen vannrett rulling og ingen kontroller som overlapper (verifisert i `mobile-shell.spec.ts`, `mobile-redesign.spec.ts` og `a11y.spec.ts`).
- [x] Ingen tekst under 12 px (`text-[9..11px]` fjernet, inkl. `useStations.ts` og `vegvesen-map-layer.ts` `text-size: 12`). Bare fargeskala og kreditering er under 13 px.
- [x] Alle trykkflater på mobil er minst 44 × 44 px (verifisert i Playwright Chromium + Pixel 7-emulering).
- [x] Kartet monteres én gang per sidelasting, også når vinduet endres forbi 1024 px (`mobile-shell.spec.ts`).
- [x] Gamle delte lenker gir samme kartutsnitt og lag som før (`map-url.test.ts`, `map-layers.spec.ts`).
- [x] Lazy loading er bevart: ingen kall til Regobs, kamera, vegvær, Frost, seNorge eller DEM før laget eller temaet trenger det.
- [x] `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` og `npm run test:e2e` (inkl. `mobile` Pixel 7 og `@axe-core/playwright`) er grønne i GitHub Actions CI.
