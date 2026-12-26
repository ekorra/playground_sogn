---
id: task-034
title: Fiks bredde på MapLegend så lukkeknapp og skala ikke overlapper
status: Done
priority: medium
labels:
  - map
  - ux
  - design
milestone: "M6: Redesign web & mobil"
dependencies:
  - task-026
---

## Description
Når snøkartet (`Nysnø, cm` eller `Snødybde, cm`) er aktivt på desktop, rendres lukkeknappen (`×`, `aria-label="Slå av snøkart"`) oppå verdien `50` / `200`, og høyre del av fargeskalaen stikker utenfor det hvite bakgrunnskortet.

## Root Cause
- I `src/components/shell/DesktopMapOverlays.tsx:371` ligger `<MapLegend>` inni en `absolute`-posisjonert flex-beholder med `max-w-[calc(100%-5.5rem)] flex-col items-start`. Fordi `items-start` krymper beholderen til barnets naturlige bredde, blir `100%` inni `<aside>` lik radens egen bredde.
- I `src/components/map/MapLegend.tsx:181` hadde `<aside>` samtidig `lg:max-w-[calc(100%-4.5rem)]`, som trakk `72 px` (`4.5rem`) fra sin egen krympede foreldrebredde.
- Resultatet var at det hvite bakgrunnskortet ble klippet ca. `72 px` for smalt, skalaen (`sm:min-w-[224px]`) fløt ut til høyre, og `×`-knappen ble trukket inn oppå `50` / `200`.
- I tillegg brukte `getGridClass(8)` fast `sm:min-w-[224px]` (kun 28 px per kolonne), som slo inn også på liggende telefon (`844×390`, der kartoverlegget bare har ca. 320 px ledig bredde).

## Fix
- Lagt til rene, testbare layout-hjelpere i `src/lib/map/legend.ts`:
  - `getLegendContainerClassName(collapsible)` fjerner dobbel `calc(100%-...)`-subtraksjon fra `<aside>`, bruker `w-fit` på desktop (`!collapsible`) og `w-full sm:w-fit` på mobil/nettbrett (`collapsible`), med `max-w-full`.
  - `getLegendScaleLayout(swatchCount, collapsible)` gir romsligere desktop-kolonner (`lg:min-w-[276px]` for 3, `lg:min-w-[260px]` for 5, `lg:min-w-[272px]` for 8) og ingen fast `min-w-[...]` på `collapsible` for å unngå overflow på liggende mobil.
- Oppdatert `src/components/map/MapLegend.tsx` til å bruke hjelperne, med `gap-3` mellom skala og lukkeknapp (`shrink-0 border border-transparent hover:border-line rounded-control-sm`), `flex-col gap-1` når `collapsible` er `true`, og `sm:flex-row sm:items-center sm:gap-3` på desktop.
- Beholder alle eksisterende roller, synlige/skjulte etiketter (`27–30°`, `Kort utløp`, `+ N til`, `Skjul`) og tilgjengelige navn uendret, slik at `e2e/` ikke trenger endringer.
- Lagt til enhetstester i `tests/unit/legend.test.ts` og dokumentert fiksen i `docs/specs/12-redesign-web-og-mobil.md`.

## Acceptance Criteria
- [x] `<aside>` i `MapLegend` bruker ikke `calc(100%-...)` som skaper dobbel bredde-subtraksjon
- [x] Desktop (`!collapsible`) bruker `w-fit` og gir romslig skalabredde (`lg:min-w-[276px]` / `260px` / `272px`) slik at lukkeknappen ikke overlapper fargeskala eller verdier
- [x] Mobil og liggende telefon (`collapsible`) bruker `w-full sm:w-fit` uten fast `min-w-[...]` på skalabeholderen
- [x] Lukkeknappen har `gap-3`, `shrink-0` og diskret hover-ramme inni den hvite kortkanten
- [x] Eksisterende tilgjengelige navn og skjermlesertekster er bevart uten endringer i `e2e/`
- [x] Enhetstester for `getLegendContainerClassName` og `getLegendScaleLayout` er lagt til i `tests/unit/legend.test.ts`
- [x] `lint`, `typecheck`, `test`, `build` og `test:e2e` er grønne i CI
