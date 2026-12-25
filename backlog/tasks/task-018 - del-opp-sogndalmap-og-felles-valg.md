---
id: task-018
title: Del opp SogndalMap i hooks og innfør én felles valgmodell
status: To Do
priority: high
labels:
  - map
  - infra
milestone: "M6: Redesign web & mobil"
dependencies:
  - task-014
  - task-015
---

## Description
`src/components/map/SogndalMap.tsx` er 2544 linjer og eier kart, datahenting, alle lag, alle valg og hele oppsettet. Redesignet trenger to skall (web og mobil) rundt samme tilstand. Del opp filen og samle de seks gjensidig utelukkende valgene i én type, **uten synlige endringer for brukeren**.

Se spesifikasjon: `docs/specs/12-redesign-web-og-mobil.md`, «Tilstandsmodell».

## Målstruktur

| Ny fil | Ansvar | Hentes fra |
| :--- | :--- | :--- |
| `src/types/selection.ts` | `MapSelection` | ny |
| `src/hooks/useMapSelection.ts` | Gjeldende valg, `select`, `clear` | `selectedObservation`, `selectedStation`, `selectedWeatherStation`, `selectedCamera`, `selectedSnowCoords`, `selectedSpotId` |
| `src/hooks/usePointForecast.ts` | `/api/weather` med avbrudd | `fetchWeatherForPoint` |
| `src/hooks/useSnowLayer.ts` | Dato, periode, tema, avspilling, punktdata | alle `snow*`-tilstander og handlere |
| `src/hooks/useRegobs.ts` | Henting og filter | `regobs*` |
| `src/hooks/useCameras.ts` | Begge kilder, filter, søsken, nærmeste vegvær | `camera*`, `siblingCameras`, `nearbyWeather` |
| `src/hooks/useRoadWeather.ts` | Vegvær | `weather*` (Vegvesen) |
| `src/hooks/useStations.ts` | Frost | `stations*` |
| `src/hooks/useTerrain3D.ts` | 3D, dra-modus, sveip, tastatur | `terrain*`, `orbit*`, `drag*`, `livePitch`, `liveBearing` |
| `src/lib/map/layer-order.ts` | `getFirst…LayerId`, `ensureBasemapLayer`, `syncOverlayLayer` | toppen av `SogndalMap.tsx` |
| `src/components/map/MapCanvas.tsx` | Oppretter kartet én gang og kobler lag og klikk | init-effekten |

`SogndalMap.tsx` blir igjen som sammensetning av hooks og dagens paneler. Mål: under 500 linjer.

## Implementation Notes
1. Ta én hook per commit, og kjør testene mellom hver.
2. **Init-effekten må fortsatt kjøre én gang.** I dag holdes den stabil med `useCallback` og ref-er til handlere. Behold mønsteret: kartets lyttere leser siste verdi fra ref.
3. `clearWeatherSelection` nullstilles i dag i mange handlere. Med `MapSelection` skal ett kall til `select(...)` være nok. Datahenting avbrytes når valget endres.
4. Detaljdata slås opp fra id. Finnes ikke id-en i nytt datasett, beholdes forrige objekt slik kamera og vegvær gjør i dag (`?? current`).
5. Lagrekkefølgen er sårbar. `syncOverlayLayer`, snølag, terrengskygge og punktlag setter inn med `beforeId`. Flytt funksjonene uendret.
6. Avspilling, 360°-sveip og `suppressNextMapClickRef` beholder oppførselen.
7. Utvid `src/lib/map-url.ts` med `tema` og nye verdier i `layers` (se specen). Leses og skrives, men `tema` har ingen synlig virkning før `task-020`.

## Utenfor omfang
Nytt utseende, ny tekst, ny klikkoppførsel, nye avhengigheter. Ikke innfør global tilstandsbibliotek.

## Tester
- Enhet: `useMapSelection` som ren reducer, `map-url` med nye verdier, ukjente verdier og gamle lenker.
- Alle eksisterende tester i `tests/` og `e2e/` skal passere **uten endring**. Det er beviset på at oppførselen er lik.

## Acceptance Criteria
- [ ] Ingen synlig endring i UI
- [ ] `SogndalMap.tsx` er under 500 linjer, og ingen ny fil er over 500 linjer
- [ ] Bare ett valg kan være aktivt om gangen, sikret av typen
- [ ] Kartet opprettes én gang per sidelasting
- [ ] Lazy loading er uendret: ingen nye kall ved oppstart
- [ ] Standard URL er tom, og gamle lenker virker
- [ ] `lint`, `typecheck`, `test`, `build` og `test:e2e` er grønne uten endringer i `e2e/`
- [ ] `docs/architecture.md` beskriver `src/hooks/`
