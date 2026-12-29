# Spec 18: Skjulbart temapanel og fullskjerm kart

**Status:** Godkjent og implementert (`task-040`, sveip for å skjule i `task-068`)

## Mål
Gjøre det enkelt å vise mest mulig av kartet på både web og mobil uten å endre URL-kontrakt eller remontere MapLibre-instansen.

## 1. Web (`≥ 1024 px`)
- Sidepanelet (`<aside>`, `380 px`) er åpent ved oppstart (`desktopPanelOpen = true`).
- **Skjule panelet:**
  - Trykk på den allerede aktive temaknappen i `ThemeNav` skjuler sidepanelet slik at kartet utvider seg med `380 px` (bare `80 px` temameny blir stående).
  - En kompakt lukkeknapp (`Icon name="chevron-left"`, `aria-label="Skjul panel"`) ligger øverst til høyre i sidepanelet ved siden av «Playground Sogn».
- **Åpne panelet igjen:**
  - Trykk på en valgfri temaknapp i `ThemeNav` åpner sidepanelet med det valgte temaet.
  - Ingen ekstra flytende «Vis panel»-knapp på kartet i denne versjonen (kan vurderes senere ved behov).
- **Tilgjengelighet og tilstand:**
  - I `ThemeNav` har kun en knapp som faktisk har åpent panel `aria-pressed={true}` / `bg-surface text-ink`. Når panelet er skjult har alle temaknapper `aria-pressed={false}`.
  - `<main>` beholder nøyaktig samme DOM-posisjon slik at `MapCanvas` aldri remonteres. `ResizeObserver` tilpasser kartstørrelsen automatisk.
  - `MapDetailPanel` (`PointCard`, stasjoner, Regobs og vegvær) ligger i `<main>` og fungerer normalt selv når temapanelet er skjult.
  - `desktopPanelOpen` er ren klienttilstand (forurenser ikke URL).
  - `useSnowAutoEnable` kjøres ikke når brukeren kun skjuler sidepanelet.

## 2. Mobil (`< 1024 px`)
- **Ny ark-tilstand `"collapsed"`:**
  - `SheetSnap` utvides til `"collapsed" | "low" | "half" | "full"`, der `heights.collapsed = 0`.
  - Oppstart er fortsatt `"low"`.
  - Trykk på en temaknapp i `BottomNav` følger `resolveThemeNavAction`:
    - **Samme tema:** `"collapsed"` → `"half"`; `"low" | "half" | "full"` → `"collapsed"`.
    - **Annet tema:** `"collapsed"` eller `"low"` → bytt tema og åpne til `"half"`; ellers behold gjeldende høyde.
  - Når `snap === "collapsed"` skjules arket helt (`pointer-events-none`, `aria-hidden="true"`, `inert`), og kartknappene følger ned rett over bunnmenyen.
  - Åpning av `Kartvalg` eller valg av et objekt/punkt i kartet åpner automatisk arket fra `"collapsed"` til `"half"`.
  - `BottomNav` viser ingen knapp som aktiv (`aria-pressed={false}`) når arket er skjult (i landskap når `landscapeCollapsed === true`).
- **Sveip arket bort (`task-068`):**
  - Arket kan dras eller sveipes helt ned til `"collapsed"`, fra håndtaket, toppen av arket (også når sveipet starter på en dag i `DayStrip`) eller innholdet når det står øverst. Tidligere stoppet det på `"low"`, så sveip fra lav høyde ga ingen respons.
  - Raskt sveip (> 0,5 px/ms) går ett steg ned fra der fingeren slipper: `"full"` → `"half"` → `"low"` → `"collapsed"`. Et langt drag kan gå rett til `"collapsed"`. Rolig drag velger nærmeste høyde, og skjuler arket når det slippes 64 px eller mer under `"low"`.
  - Arket hentes fram igjen med en temaknapp i `BottomNav`, som før. Sveip rydder likt som trykk på aktiv fane: `Kartvalg`, «Ruter» og valgt stasjon/observasjon lukkes, mens et valgt punkt beholdes med markør i kartet.
  - Under rutetegning (Spec 23) stopper arket på `"low"`, fordi verktøylinjen ligger der (`dismissible={false}`).
  - Vannrett sveip (f.eks. timevarselet) og rulling i egne lister inne i arket flytter ikke arket.
  - Pil ned og `Escape` på tastatur stopper fortsatt på `"low"`. Temaknappen skjuler arket uten sveip, også for skjermlesere.
- **Egen fullskjerm-modus (`mobileFullscreen`):**
  - På mobil (`< 1024 px`) legges en tydelig knapp (`Icon name="maximize"`, `aria-label="Fullskjerm kart"`) sammen med kartknappene til høyre.
  - Når fullskjerm er aktiv:
    - Bunnark, `BottomNav` / landskapsmeny, topplinje (søkefelt + tegnforklaring), øvrige kartknapper og kilder-knapp skjules.
    - Kun selve kartet + en flytende **«Avslutt fullskjerm»**-knapp (`Icon name="minimize"`, `≥ 48×48 px`) står igjen.
    - `Escape` avslutter fullskjerm før andre handlinger.
    - Hvis brukeren trykker på et punkt/objekt i kartet (ny `detailSelectionKey`), avsluttes fullskjerm automatisk slik at detaljkortet vises.
  - `mapPadding` settes til `{ top: 0, right: 0, bottom: 0, left: 0 }` i fullskjerm slik at kartet utnytter hele skjermen.

## 3. Verifikasjon
- Enhetstester i `tests/unit/sheet.test.ts` dekker `collapsed`-høyde, sveip til `collapsed`, lås under rutetegning, `resolveThemeNavAction`, `getMapPaddingForSheet` og `resolveDesktopThemeNavAction`.
- Eksisterende E2E-tester for mobilarkets tastaturnavigasjon (`low → half → full → Escape til low`) bevares.
