# Spec 27: Skarpere terreng, terrengskygge, himmel og dis

**Status:** Implementert bak `?labs=terreng` (test på ekte telefon gjenstår)
**Backlog:** `task-066`
**Bygger på:** Spec 10 (3D-terreng), Spec 16 (lagring av preferanser), Spec 23 del om `?labs=`

## Mål
Gjøre 3D-kartet tydeligere for topptur, og gi 2D-kartet terrengskygge som viser rygger, renner og søkk.

## Synlighet
Endringene ligger bak `?labs=terreng` (`?labs=-terreng` slår av) til Espen har testet på egen telefon. Uten bryteren er kartet uendret. Slippes med `released: true` i `src/config/features.ts`.

## Terrengdata
| | I dag | Nytt |
| --- | --- | --- |
| Kilde | AWS / Mapzen Terrarium | [Mapterhorn](https://mapterhorn.com/data-access) |
| Grunnlag i Norge | Kartverket 10 m (fliser fra 2017) | Kartverket DTM 1 m (CC BY 4.0) |
| Flis | 256 px, zoom 0–14 | 512 px, zoom 0–15 |
| Oppløsning på 61° N | ca. 4,6 m per piksel | ca. 1,2 m per piksel |

Mapterhorn er gratis, uten nøkkel og uten bruksgrense i dag, men vi har ikke funnet noen oppetidsgaranti.

### Reserve
Flisene går via MapLibre-protokollen `terrain-dem://{z}/{x}/{y}` (`src/lib/map/terrain-protocol.ts`):

1. Mapterhorn spørres først, med 8 s tidsgrense.
2. Feiler det, hentes dagens AWS-fliser for samme område og settes sammen til 512 px. MapLibre krever at naboflisene har samme størrelse.
3. Etter nettverksfeil, tidsavbrudd eller annen HTTP-feil enn 404 brukes AWS først i 5 minutter, så hver flis slipper å vente. 404 betyr at flisen mangler (for eksempel over åpent hav) og gjelder bare den flisen.

### Høydeprofil for ruter
`src/lib/routes/elevation.ts` bruker fortsatt AWS-kilden (`TERRAIN_DEM_CONFIG`). Finere data ville endret stigningstallene, og det er en egen vurdering.

## Terrengskygge
- Samme bryter som i dag, **Terrengskygge** i Kartvalg, gjelder både 2D og 3D. Den er på som standard når `terreng` er på.
- **2D:** lys fra fire retninger, som viser formene uten å dekke farger og stedsnavn.
- **3D:** lys fra nordvest og kraftigere kontrast.
- Skyggen ligger under bratthet, utløpssoner og snøkart.
- Brukerens valg huskes. `skygge=1` og `skygge=0` i URL-en overstyrer. Lagret `hillshadeEnabled: false` betydde tidligere bare «ikke valgt», så et bevisst av-valg lagres i `hillshadeOff: true`.

## Himmel og dis
I 3D brukes MapLibres `setSky` med blå himmel og lys dis mot horisonten.

## Kreditering
«Terreng: © Kartverket / Mapterhorn» med lenke til Mapterhorns kildeliste vises sammen med dagens kreditering, som fortsatt trengs for reserven og høydeprofilen.

## Testkrav
- Enhetstester for reserve, 404, pause etter feil, avbrudd, bytte av skyggestil, URL og preferanser.
- Eksisterende E2E-tester skal passere uten endring, siden bryteren er av.

## Ikke med
- Satellittbilder: gratis Sentinel-2 (10 m) ble uskarpt på nært hold, og Norge i bilder er begrenset til Norge digitalt-partnere.
- Bildefrekvens og databruk må måles på ekte telefon.
