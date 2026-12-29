# Spec 23: Tegne og lagre skiruter uten innlogging

**Status:** Sluppet til alle (`released: true`). Ruteforslag (`task-053`, Spec 24) ligger bak `?labs=ruteforslag`  
**Fase:** 2 (UX & lokal lagring)  
**Backlog:** `task-047` (bryter, tegning og lagring), `task-048` (GPX og delbar lenke), `task-049` (høydeprofil), `task-050` (frihåndstegning), `task-051` (terrengvarsel), `task-052` (tidsanslag)  
**Bygger videre i:** Spec 24, ruteforslag mellom to punkter (`task-053`)  
**Avhengigheter:** `task-018` (`MapSelection`), `task-021` (mobil bottom sheet), `task-045` (mønster for lokal lagring)

---

## Mål
1. Brukeren kan tegne en skirute i kartet, gi den navn, lagre den og åpne, endre eller slette den senere.
2. Rutene lagres i nettleseren (`localStorage`). Ingen innlogging, database eller serverkall.
3. Ruter kan flyttes mellom PC og mobil med GPX-fil eller delbar lenke.
4. Appen sier fra når ruta går i skredterreng eller utløpssoner, og anslår hvor lang tid turen tar.
5. Løsningen er laget for toppturer på ski, men skal også kunne brukes til fjellski og gåturer.
6. Funksjonen ligger bak en feature switch, slik at den kan testes i produksjon før andre får se den.

## Utenfor denne specen
- Automatisk ruteforslag. Det har egen spec (Spec 24).
- «Snapping» til stier og løyper.
- Vurdering av dagens skredfare langs ruta. Appen varsler om terrenget, ikke om forholdene.
- Synkronisering via innlogging, GPS-sporing (`task-009`) og offline-kart.

---

## Leveranser

| Oppgave | Innhold | Resultat når den er ferdig |
| --- | --- | --- |
| `task-047` | Feature switch, tegning, redigering, lagring og ruteliste | Ruter kan brukes på én enhet |
| `task-048` | GPX-eksport/-import og delbar lenke | Ruter kan flyttes mellom enheter og sikkerhetskopieres |
| `task-049` | Høydeprofil, stigning og fall | Ruta kan vurderes som tur |
| `task-050` | Frihåndstegning | Ruta følger terrenget slik brukeren ønsker, uten mange enkeltpunkter |
| `task-051` | Varsel om skredterreng og utløpssoner | Brukeren ser hvilke deler av ruta som krever vurdering |
| `task-052` | Tidsanslag med egen fart | Brukeren vet omtrent hvor lang tid turen tar |

Hver oppgave er en egen PR. Alle ligger bak samme bryter til funksjonen slippes.

---

## 1. Feature switch (`task-047`)

### Slik slås den på
- `https://<appen>/?labs=ruter` slår funksjonen på i den nettleseren lenken åpnes i.
- `https://<appen>/?labs=-ruter` slår den av igjen. Lagrede ruter slettes ikke.
- Valget huskes i `playground_sogn:features:v1`, så lenken trengs bare én gang per enhet og nettleser.

### Regler
- `src/config/features.ts` har én oppføring per funksjon: `{ id: "ruter", released: false }`.
- Funksjonen er synlig når `released === true` eller den er slått på lokalt. Slipp til alle skjer med en PR som setter `released: true`.
- `labs` leses før første URL-synk. Dagens `syncUrlWithState` bygger URL-en på nytt og fjerner ukjente parametere, så `labs` forsvinner ved første kartbevegelse og følger ikke med når kartlenken deles.
- Ukjente ID-er ignoreres. Korrupt eller utilgjengelig `localStorage` betyr at bryteren er av.
- Første render på server og klient viser alltid funksjonen som av når `released` er `false`, for å unngå hydreringsfeil.
- Mens bryteren er på og `released` er `false`, viser rutepanelet merket **«Under testing»**.

### Dette er skjuling, ikke tilgangskontroll
Repoet er offentlig, så den som leser koden kan finne lenken og slå på funksjonen. Det er akseptabelt fordi rutene bare finnes i brukerens egen nettleser. En hemmelig kode på serveren ville gitt mer arbeid uten å beskytte noe.

---

## 2. Datamodell (`src/lib/preferences/routes.ts`)

```ts
export interface RoutePoint {
  readonly lat: number; // -85..85, 5 desimaler (ca. 1 m)
  readonly lng: number; // -180..180, 5 desimaler
}

export interface SavedRoute {
  readonly id: string;        // "route:<uuid>"
  readonly name: string;      // trimmet, 1–60 tegn
  readonly points: readonly RoutePoint[]; // 2–500
  readonly createdAt: string; // ISO-8601
  readonly updatedAt: string; // ISO-8601
}

export interface RoutesStoragePayload {
  readonly version: 1;
  readonly items: readonly SavedRoute[];
  readonly updatedAt: string;
}
```

- **Nøkler:** `playground_sogn:routes:v1` for lagrede ruter og `playground_sogn:route-draft:v1` for ruta som tegnes nå.
- **Grenser:** 50 ruter og 500 punkter per rute.
- **Utkast:** lagres etter hver endring og hentes fram igjen etter oppfriskning eller krasj.
- **Mislykket lagring:** vis «Ruta ble ikke lagret» og behold utkastet på skjermen. En rute skal aldri se lagret ut når den ikke er det.
- **Korrupt data:** ugyldige enkeltruter droppes ved lesing. Hvis hele innholdet er uleselig eller noe droppes, kopieres råteksten til `playground_sogn:routes:v1:backup` før neste skriving. Ruter er brukerens eget arbeid og skal ikke overskrives stille, i motsetning til preferanser.
- **Flere faner:** `useRoutes` følger mønsteret i `useFavorites` (`useSyncExternalStore` og `storage`-event). Les lageret på nytt rett før hver skriving, så en gammel fane ikke fjerner ruter lagret i en annen.
- **Flere sikkerhetskopier:** finnes det alt en annen kopi, lagres den nye med tidsstempel bak nøkkelen. Feiler kopieringen, avbrytes lagringen.

### Hvor varig er lagringen?
- Rutene forsvinner hvis brukeren sletter nettleserdata, og de finnes ikke i inkognitovinduer eller andre nettlesere.
- **Safari på iPhone og Mac** sletter `localStorage` etter sju dager med bruk uten at brukeren har vært innom nettstedet. Apper lagt til på Hjem-skjermen er unntatt, men har egen lagring adskilt fra Safari ([WebKit](https://webkit.org/tracking-prevention/)).
- Rutelisten viser derfor: «Rutene er bare lagret i denne nettleseren.» Fra `task-048` får teksten en eksporthandling ved siden av.

---

## 3. Tegning og redigering (`task-047`)

### Inngang
- Ny kartknapp **«Ruter»** i `MapControls` (web) og blant kartknappene på mobil. Den åpner listen **«Mine ruter»** med knappen **«Tegn ny rute»**.
- Ruter blir ikke et femte tema. Temaene beskriver forhold, og ruta skal kunne ses sammen med alle fire.
- Web viser et kort ved kartknappene. Mobil bruker eksisterende `BottomSheet`, i lav stilling under tegning så kartet er synlig.

### Tegnemodus

| Handling | Mus | Berøring |
| --- | --- | --- |
| Legg til punkt sist i ruta | Klikk | Trykk |
| Flytt punkt | Dra punktet | Dra punktet |
| Sett inn punkt mellom to | Dra eller klikk midtpunktet på linjen | Dra eller trykk midtpunktet på linjen |
| Slett punkt | Velg punktet, «Slett punkt» | Velg punktet, «Slett punkt» |
| Flytt kartet | Dra kartet | Dra kartet |

- Verktøylinjen har **Angre**, **Gjør om**, **Avbryt** og **Lagre**, og viser lengden i km med norsk tallformat.
- `Ctrl`/`⌘` + `Z` angrer, og `Delete` sletter valgt punkt. Snarveiene er av når fokus er i et skjemafelt.
- `Escape` opphever valgt punkt, men forkaster aldri ruta. «Avbryt» spør først når utkastet har minst to punkter.
- **Lagre** krever minst to punkter og et navn.

### Regler i kartet
- I tegnemodus går klikk til tegningen **før** punktkort og interaktive markørlag. Dette blir et nytt steg i klikk-prioriteten i `AGENTS.md` §8, etter undertrykt orbit-drag og klikk utenfor kart-canvas.
- Regobs-, kamera- og vegværlagene har egne klikkhåndterere (`bind…Interactions`). Også disse må være av i tegnemodus.
- Åpent punktkort eller annet valg lukkes når tegning starter. Dobbeltklikk-zoom er av i tegnemodus.
- I 3D brukes `event.lngLat`, som allerede treffer terrenget. «Roter & vipp» settes til «Panorer» når tegning starter.
- Ruta tegnes med GeoJSON-lag (`line` og `circle`, uten `text-field`) over raster-overleggene og under punktlagene. Den må overleve bytte av bakgrunnskart og 2D/3D.
- Linjen har lys kant og må kunne skilles fra bratthets- og utløpsfargene. Fargen velges i implementeringen og kontrolleres mot alle kartlagene.
- Berøringsflater er minst `44 × 44 px`. Treffområdet rundt punktene er større enn den synlige sirkelen.

### Mine ruter
- Listen viser navn, lengde og sist endret, med nyeste øverst.
- Trykk på en rute viser den i kartet og tilpasser utsnittet. Trykk igjen skjuler den. Hvilken rute som vises, er egen tilstand (`useRoutePlanner`) og ikke en del av `MapSelection`. Da blir ruta stående mens brukeren åpner punktkort og observasjoner langs den.
- Handlinger: **Rediger**, **Gi nytt navn** og **Slett**. Sletting kan angres i åtte sekunder.
- Redigering skjer på en kopi. «Avbryt» gir den lagrede ruta tilbake uendret.

### Trygghetsspråk
Rutepanelet viser `AVALANCHE_DISCLAIMER`. Ordene `trygg`, `anbefalt` og `lav risiko` brukes aldri om en rute.

---

## 4. GPX og delbar lenke (`task-048`)

### GPX
- **Eksport:** GPX 1.1 med ett `<trk>`, laget i nettleseren. Navn XML-escapes, og filnavnet lages fra rutenavnet.
- **Import:** `.gpx` på maks 2 MB, lest med `DOMParser`. Støtter `<trk>` og `<rte>`. Flere spor i én fil blir flere ruter.
- Spor med mer enn 500 punkter forenkles (Douglas–Peucker), og brukeren får beskjed om det.
- Ugyldige filer gir en forståelig feilmelding og endrer ikke lagrede ruter. Ett ugyldig punkt gjør hele fila ugyldig, siden ruta ellers ville endret form i stillhet. Filer med DTD avvises.
- Sporsegmenter i samme `<trk>` slås sammen, og gjentatte punkter fjernes. Høyder og tidspunkt i fila brukes ikke.

### Delbar lenke
- Format: `/#rute=1.<data>`, der `1` er formatversjon og `<data>` er navn og punkter i kompakt, URL-sikker koding.
- Ruta ligger etter `#`, og den delen sendes ikke til serveren. Turplanen havner derfor ikke i serverloggene.
- Lenker over 2 000 tegn lages ikke, fordi enkelte apper kutter dem. Brukeren tilbys GPX i stedet.
- Mottakeren ser ruta som en forhåndsvisning med **«Lagre i mine ruter»** og **«Lukk»**. Ingenting lagres før mottakeren velger det.
- Åpnes lenken mens brukeren har et utkast, vises den delte ruta først og utkastet hentes fram etterpå. Åpnes den under tegning, venter den til tegningen er lagret eller avbrutt.
- Antall punkter ligger i lenken, så en lenke som er kuttet på veien, avvises.
- Innholdet valideres like strengt som lagrede data. Rutenavnet vises bare som tekst, aldri som HTML.
- `#rute` må leses før første URL-synk, som ellers fjerner den.
- Mens `released` er `false`, virker lenken bare på enheter der bryteren er på. Ellers åpnes kartet som vanlig.
- Den som har lenken, kan se ruta. Delingsdialogen sier dette.

---

## 5. Høydeprofil (`task-049`)
- Viser høydeprofil, samlet stigning, samlet fall og høyeste punkt. Peker på profilen markerer samme sted i kartet.
- **Kilde:** Terrarium-flisene appen alt bruker til 3D (`src/config/terrain.ts`), lest direkte i nettleseren. Flisene tillater dette (`Access-Control-Allow-Origin: *`), og turplanen sendes ikke til vår server. En kontrollert flis ved Sogndal oppgir Kartverkets 10 m-terrengmodell som kilde.
- Høyden leses minst hver 20. meter langs ruta (grovere på ruter over ca. 40 km). En retningsendring telles først når den er over 5 m, så støy ikke blåser opp stigningen og toppene beholdes.
- Havbunn i flisene vises som 0 moh. Mangler én flis, vises ingen profil, så en ufullstendig profil aldri ser hel ut.
- Noen nettlesere endrer pikslene appen leser, for å hindre sporing. Appen kontrollerer dette først og viser da «Høydeprofil er ikke tilgjengelig».
- Verdiene merkes som omtrentlige. Manglende fliser gir «Høydeprofil er ikke tilgjengelig», aldri 0 moh.
- **Kontrollert 2026-12-28:** Seks av sju steder i `SOGNDAL_SKI_SPOTS` stemmer innen 3 m. Hodlekve gir 448 mot 475 moh., fordi posisjonen vår er grov (tre desimaler) og ligger lavere i bakken. Terrengmodellen når 475 moh. om lag 170 m unna.

---

## 6. Frihåndstegning (`task-050`)
- Verktøylinjen får valget **Punkter** / **Frihånd**. De to kan brukes om hverandre i samme rute.
- I **Frihånd** tegner én finger eller venstre museknapp linjen. To fingre flytter og zoomer kartet på mobil, og `Space` + dra flytter det på PC.
- Et nytt strøk fortsetter fra enden av ruta. Starter strøket et annet sted, bindes de sammen med en rett linje.
- Et enkelt trykk på frihånd setter et punkt eller velger et som finnes. Det valgte punktet kan dras. Midtpunktene kan ikke dras på frihånd, siden et drag da tegner.
- To fingre rett opp eller ned vipper vanligvis kartet. På frihånd er den bevegelsen av, slik at to fingre flytter kartet i alle retninger.
- Når strøket slippes, forenkles det (Douglas–Peucker) til vanlige rutepunkter som kan flyttes og slettes. Ett strøk er ett steg i **Angre**.
- Forenklingen skal ikke flytte linjen mer enn omtrent 10 m i terrenget, og hele ruta holdes innenfor 500 punkter.
- `Space` veksler i dag mellom «Panorer» og «Roter & vipp» i 3D. Den snarveien er av i tegnemodus.
- **Slett punkt** vises bare når et punkt er valgt, slik at valget av tegnemåte får plass på små skjermer.

---

## 7. Varsel om skredterreng (`task-051`)

### Hva det varsles om
| Treff på ruta | Varsel |
| --- | --- |
| Terreng på 30° eller brattere | «Skredterreng, 30° eller brattere» med antall meter |
| Utløpssone | «Kort», «Middels» eller «Lang utløpssone for snøskred», med antall meter for hver |
| Data mangler for en del av ruta | «Ikke kontrollert» med antall meter |
| Ingen treff | «Ingen treff i kartene» med antall meter |

- **Grensen er 30 grader, ikke 30 prosent.** 30 % er bare omtrent 17°. Bratthetskartet i appen bruker grader, og klassen «flakskred mulig» starter på 30°.
- Berørte deler markeres på ruta i kartet og i høydeprofilen. Markeringen bruker også mønster eller tykkelse, ikke bare farge.
- Varselet oppdateres under tegning og vises igjen når ruta lagres. Det hindrer ikke lagring.
- Ruta er en tykk strek med tynn mørk kant, farget etter terrenget (`task-069`, Espen 2026-12-29):

| Del av ruta | Farge |
| --- | --- |
| 30° eller brattere | Rød `#d7191c`, uten gradering, og bredere enn resten |
| Utløpssone | NVEs blåfarger for kort, middels og langt utløp |
| Ingen treff | Lys grå `#eef1f2` |
| Ikke kontrollert | Stiplet i svart og hvitt |

- Høydeprofilen har de samme fargene på selve kurven, ikke i en linje under (Espen, 2026-12-30). Bratte partier er korte langs aksen, men lange på kurven, så rødt blir lettere å se.
- Grønt brukes ikke, fordi det kan leses som at det er trygt å gå. Rødt og blått kan skilles ved rødgrønn fargeblindhet (kontrollert med simulert protanopi og deuteranopi). Bredden og meterne i varselet gjør at fargen ikke er alene om å gi beskjed.
- Til ruta er kontrollert, er streken mørk uten farge, så den ikke ser ut som den er uten treff.
- Der det er både bratt og utløpssone, vises det som bratt, men begge telles i meter.
- På mobil står «Skredterreng» også øverst i verktøylinjen, siden selve varselet ligger under knappene i det lave arket.

### Datakilde
- Samme NVE-fliser som vises i kartet: `Bratthet_2024` og KAST-utløp via `/api/tiles/nve-runout`. Da stemmer varselet med det brukeren ser når lagene er på.
- Pikselfargene leses på et fast zoomnivå, med prøver minst hver 10. meter langs ruta. Zoomnivået er 14, omtrent 5 m per piksel.
- Ruter som er lengre enn 100 km eller trenger mer enn 60 fliser per kart, meldes som «Ikke kontrollert».
- NVE gir gjennomsiktige fliser også utenfor Norge. De kan ikke skilles fra terreng uten treff, og derfor sier teksten at kartene bare gjelder Norge.
- **Kontrollert 2026-12-28:** Flisene tillater lesing i nettleseren (CORS), og fargene er rene uten mellomtoner. Prøven gjaldt fliser rundt Sogndal.

| Lag | Farger i flisene |
| --- | --- |
| Bratthet | `#38a800` 27–30°, `#ffff00` 30–35°, `#ffaa00` 35–40°, `#ff5500` 40–45°, `#ff0000` 45–50°, `#730000` over 50° |
| Utløp | `#004da8` kort, `#4c9bff` middels, `#9ab1e6` langt |

- Gradklassene og fargene er bekreftet av [UT.no](https://hjelp.ut.no/hc/no/articles/360011554920-Om-Bratthet-og-utl%C3%B8psomr%C3%A5dekart), som bruker samme kart fra NVE. En sammenligning med terrengmodellen for tre fliser ga samme rekkefølge.
- Alt fra og med `#ffff00` regnes som 30° eller brattere. En ukjent farge regnes som «ikke kontrollert», slik at en endring hos NVE ikke fjerner varsler i stillhet.
- Fargene er de samme som i `STEEPNESS_LEGEND` og `RUNOUT_LEGEND` (rettet i `task-054`), og bør leses derfra.

### Språk
- Ingen treff gir teksten «Ingen treff i NVEs kart over bratthet og utløp. Kartene gjelder bare Norge og kan ta feil, og du må vurdere forholdene selv.» Appen sier aldri at en rute er trygg eller klarert.
- Varselet lenker til dagens skredvarsel i appen, som er egen informasjon og ikke blandes inn i terrengvarselet.

---

## 8. Tidsanslag (`task-052`)

### Beregning
Munter-metoden, som er vanlig for skiturer ([Backcountry Access](https://backcountryaccess.com/en-cz/blog/p/how-to-calculate-backcountry-touring-time-based-distance-elevation-gain)). 100 høydemeter teller som 1 km:

`timer = (km + høydemeter / 100) / fart`

Ruta deles i stigning og nedkjøring. Tidene regnes hver for seg og summeres. Flate partier regnes med farten oppover.

Helningen måles over stykker på omtrent 200 m. Et stykke regnes som nedkjøring når det faller mer enn 3 %. Et flatt vann etter en nedkjøring går dermed ikke i nedkjøringsfart.

### Brukerens innstilling
| Innstilling | Standard | Grenser |
| --- | --- | --- |
| Fart på flatt og oppover | 4 km/t | 1–10 |
| Fart ned | 10 km/t | 1–30 |

- Farten oppover er det brukeren holder på flatmark. Metoden trekker selv fra for stigningen, så brukeren skal ikke gjøre det.
- 10 km/t ned gjelder ski. Teksten ved feltet ber brukeren sette den ned for gåtur.
- Innstillingen ligger i rutepanelet og lagres i `playground_sogn:tour-settings:v1`. Den gjelder alle ruter og følger ikke med i delte lenker, så mottakeren får anslag med egen fart.

### Visning
- Vises som «ca. 3 t 30 min», avrundet til nærmeste 10 minutter, med opp og ned hver for seg.
- «Uten pauser» står alltid ved anslaget. Føre, sporing og vær er heller ikke med.
- Mangler høydedata, vises ikke noe anslag.
- **Eksempel for test:** 6 km og 800 høydemeter opp, deretter samme vei ned, gir 14 / 4 + 14 / 10 = 4,9 timer, som vises som «ca. 4 t 50 min».

---

## Testkrav
- **`task-047`, enhetstester:** bryteren (på, av, ukjent ID, korrupt lager, `released`), validering, grenser, sikkerhetskopi ved korrupt data, feilet skriving, utkast, angre/gjør om, innsetting og sletting av punkt, og rutelengde mot kjent avstand.
- **`task-048`, enhetstester:** GPX fram og tilbake, spesialtegn i navn, ugyldig og for stor fil, forenkling, lenke fram og tilbake, ødelagt lenke og ukjent formatversjon.
- **`task-049`, enhetstester:** dekoding av Terrarium-piksler, prøvetaking, glatting og manglende fliser.
- **`task-050`, enhetstester:** forenkling innenfor avvik og punktgrense, sammenbinding av strøk og angring av ett strøk.
- **`task-051`, enhetstester:** fargeklasser, grensen ved 30°, summering av meter, manglende data og at trygghetsord ikke brukes.
- **`task-052`, enhetstester:** eksempelet over, bare opp, bare ned, grenser for fart og manglende høydedata.
- **Regresjon:** med bryteren av er grensesnitt og klikkoppførsel uendret, og eksisterende E2E-tester går grønt uten endringer.
- **E2E:** nye tester for tegning, lagring og oppfriskning på web og `Pixel 7` foreslås, men `e2e/` er beskyttet og krever egen godkjenning.
- **Manuell test:** Espen tester på egen PC og mobil før `released` settes til `true`.

## Kriterier for å slippe til andre
- `task-047` og `task-048` er ferdige. Uten eksport kan Safari-brukere miste ruter uten mulighet til sikkerhetskopi.
- `task-051` er ferdig, slik at andre får terrengvarselet fra første dag.
- Espen har testet på PC og mobil og sagt ja.
- Slippet er en egen PR som setter `released: true` og legger ruter inn på veikartet.
