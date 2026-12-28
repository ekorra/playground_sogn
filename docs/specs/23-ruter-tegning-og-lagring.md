# Spec 23: Tegne og lagre skiruter uten innlogging

**Status:** Draft / Venter på godkjenning  
**Fase:** 2 (UX & lokal lagring)  
**Backlog:** `task-047` (bryter, tegning og lagring), `task-048` (GPX og delbar lenke), `task-049` (høydeprofil)  
**Avhengigheter:** `task-018` (`MapSelection`), `task-021` (mobil bottom sheet), `task-045` (mønster for lokal lagring)

---

## Mål
1. Brukeren kan tegne en skirute i kartet, gi den navn, lagre den og åpne, endre eller slette den senere.
2. Rutene lagres i nettleseren (`localStorage`). Ingen innlogging, database eller serverkall.
3. Ruter kan flyttes mellom PC og mobil med GPX-fil eller delbar lenke.
4. Funksjonen ligger bak en feature switch, slik at den kan testes i produksjon før andre får se den.

## Utenfor denne specen
- Automatisk rutevalg eller «snapping» til stier og løyper. Punktene bindes sammen med rette linjer.
- Vurdering av bratthet eller skredfare langs ruta. Brukeren ser ruta oppå bratthets- og utløpslagene som allerede finnes.
- Synkronisering via innlogging, GPS-sporing (`task-009`) og offline-kart.

---

## Leveranser

| Oppgave | Innhold | Resultat når den er ferdig |
| --- | --- | --- |
| `task-047` | Feature switch, tegning, redigering, lagring og ruteliste | Ruter kan brukes på én enhet |
| `task-048` | GPX-eksport/-import og delbar lenke | Ruter kan flyttes mellom enheter og sikkerhetskopieres |
| `task-049` | Høydeprofil, stigning og fall | Ruta kan vurderes som tur |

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
| Sett inn punkt mellom to | Dra midtpunktet på linjen | Dra midtpunktet på linjen |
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
- Trykk på en rute viser den i kartet og tilpasser utsnittet. `MapSelection` utvides med `{ kind: "route"; routeId: string }`.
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
- Ugyldige filer gir en forståelig feilmelding og endrer ikke lagrede ruter.

### Delbar lenke
- Format: `/#rute=1.<data>`, der `1` er formatversjon og `<data>` er navn og punkter i kompakt, URL-sikker koding.
- Ruta ligger etter `#`, og den delen sendes ikke til serveren. Turplanen havner derfor ikke i serverloggene.
- Lenker over 2 000 tegn lages ikke, fordi enkelte apper kutter dem. Brukeren tilbys GPX i stedet.
- Mottakeren ser ruta som en forhåndsvisning med **«Lagre i mine ruter»** og **«Lukk»**. Ingenting lagres før mottakeren velger det.
- Innholdet valideres like strengt som lagrede data. Rutenavnet vises bare som tekst, aldri som HTML.
- `#rute` må leses før første URL-synk, som ellers fjerner den.
- Mens `released` er `false`, virker lenken bare på enheter der bryteren er på. Ellers åpnes kartet som vanlig.
- Den som har lenken, kan se ruta. Delingsdialogen sier dette.

---

## 5. Høydeprofil (`task-049`)
- Viser høydeprofil, samlet stigning, samlet fall og høyeste punkt. Peker på profilen markerer samme sted i kartet.
- **Kilde:** Terrarium-flisene appen alt bruker til 3D (`src/config/terrain.ts`), lest direkte i nettleseren. Flisene tillater dette (`Access-Control-Allow-Origin: *`), og turplanen sendes ikke til vår server. En kontrollert flis ved Sogndal oppgir Kartverkets 10 m-terrengmodell som kilde.
- Høyden leses med jevn avstand langs ruta, og små utslag glattes så støy ikke blåser opp stigningen.
- Verdiene merkes som omtrentlige. Manglende fliser gir «Høydeprofil er ikke tilgjengelig», aldri 0 moh.
- Profilen skal kontrolleres mot kjente høyder i `SOGNDAL_SKI_SPOTS` før oppgaven er ferdig.

---

## Testkrav
- **`task-047`, enhetstester:** bryteren (på, av, ukjent ID, korrupt lager, `released`), validering, grenser, sikkerhetskopi ved korrupt data, feilet skriving, utkast, angre/gjør om, innsetting og sletting av punkt, og rutelengde mot kjent avstand.
- **`task-048`, enhetstester:** GPX fram og tilbake, spesialtegn i navn, ugyldig og for stor fil, forenkling, lenke fram og tilbake, ødelagt lenke og ukjent formatversjon.
- **`task-049`, enhetstester:** dekoding av Terrarium-piksler, prøvetaking, glatting og manglende fliser.
- **Regresjon:** med bryteren av er grensesnitt og klikkoppførsel uendret, og eksisterende E2E-tester går grønt uten endringer.
- **E2E:** nye tester for tegning, lagring og oppfriskning på web og `Pixel 7` foreslås, men `e2e/` er beskyttet og krever egen godkjenning.
- **Manuell test:** Espen tester på egen PC og mobil før `released` settes til `true`.

## Kriterier for å slippe til andre
- `task-047` og `task-048` er ferdige. Uten eksport kan Safari-brukere miste ruter uten mulighet til sikkerhetskopi.
- Espen har testet på PC og mobil og sagt ja.
- Slippet er en egen PR som setter `released: true` og legger ruter inn på veikartet.

## Åpent spørsmål
Er appen mest for toppturer eller for fjellski og langrenn? Svaret endrer ikke `task-047` eller `task-048`. For toppturer er bratthet langs ruta et naturlig neste steg etter `task-049`, mens fjellski og langrenn heller trenger at ruta følger løyper og stier.
