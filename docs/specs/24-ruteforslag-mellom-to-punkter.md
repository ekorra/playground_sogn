# Spec 24: Ruteforslag mellom to punkter

**Status:** Implementert bak bryteren `?labs=ruteforslag`. Slippes først når Espen har vurdert forslagene (se Testkrav).  
**Fase:** 2 (UX & lokal lagring)  
**Backlog:** `task-053`  
**Avhengigheter:** `task-047` (tegning og bryter), `task-049` (høydedata), `task-051` (terrengvarsel)

---

## Mål
Brukeren markerer start og mål, og appen foreslår en rute som i størst mulig grad unngår terreng på 30° eller brattere og utløpssoner for snøskred. Går forslaget likevel gjennom slikt terreng, får brukeren varsel om hvor.

## Brukerflyt
1. Brukeren velger **«Foreslå rute»** og markerer start og mål.
2. Appen viser forslaget i kartet med lengde, stigning, tidsanslag og terrengvarsel (Spec 23, del 7 og 8).
3. Brukeren kan legge inn et via-punkt, dra i ruta eller tegne deler på nytt. «Foreslå» er en tredje tegnemåte ved siden av «Punkter» og «Frihånd»: hvert trykk foreslår veien fra forrige punkt, så et via-punkt settes ved å trykke der først. Tegnemåtene kan kombineres i samme rute, og ett forslag er ett steg i «Angre».
4. Valget **«Prøv å unngå skredterreng»** er på som standard (Espen, 2026-12-29). Er det av, teller bare lengde og stigning. Terrengvarselet vises uansett. Endres valget rett etter et forslag, regnes forslaget ut på nytt.
5. Går ruta fortsatt gjennom skredterreng, sier appen det ved siden av tegneverktøyene.
6. Ruta lagres som en vanlig rute.

## Beregning
- Terrenget deles i et rutenett på omtrent 9 m. Appen finner veien med lavest samlet kostnad (A*).
- Kostnaden øker med lengde og stigning. Terreng på 30° eller brattere og utløpssoner får et stort tillegg, men er ikke sperret. Noen mål kan bare nås gjennom slikt terreng, og da er et tydelig varsel bedre enn ingen rute.
- Kostnaden er 1 per meter og 10 per høydemeter opp (100 høydemeter teller som 1 km). Tillegget per meter er 25 i terreng på 30° eller brattere, 2 rett ved siden av det og 8 i utløpssoner.
- Appen søker i et belte på 1,5–3 km rundt den rette linjen, og aldri over sjø (høyde 0).
- Ruta forenkles til færre punkter. Et rett stykke godtas bare når det ikke gir mer skredterreng.
- Beregningen kjører i en Web Worker i nettleseren, så kartet ikke fryser og turplanen ikke sendes til serveren.
- Første versjon er begrenset til 15 km luftlinje mellom punktene.
- Vann, elver, bre, skog og klipper mindre enn rutenettet er ikke med i første versjon. Appen sier dette ved forslaget.

## Resultat fra en første prøve
En enkel prøve (2026-12-28) brukte terrengflisene appen har fra før. Den tok bare hensyn til bratthet, ikke utløpssoner.

| Strekning | Uten hensyn til bratthet | Med tillegg for 30° og brattere |
| --- | --- | --- |
| Anestølen–Togga | 3,8 km, 1 031 m i bratt terreng | 5,5 km, 165 m i bratt terreng |
| Rindabotn–Togga | 10,0 km, 867 m i bratt terreng | 10,3 km, 158 m i bratt terreng |

Metoden unngår altså det meste av det bratte terrenget, men ikke alt. Beregningen tok 2–5 sekunder i et enkelt Python-skript. Farten på mobil er ikke målt.

## Resultat med appens beregning
Målt 2026-12-29 med appens egen kode og terrengvarsel. «Rett linje» er samme tur uten forslag.

| Strekning | Forslag | Bratt: rett linje → forslag | Utløp: rett linje → forslag |
| --- | --- | --- | --- |
| Anestølen–Togga | 5,7 km | 988 → 188 m | 1 837 → 1 803 m |
| Rindabotn–Togga | 7,5 km | 1 138 → 180 m | 968 → 451 m |
| Anestølen–Frudalshesten | 5,6 km | 1 779 → 894 m | 1 959 → 819 m |
| Rindabotn–Gunvordalsbreen | 13,1 km | 2 688 → 65 m | 1 789 → 273 m |
| Kaupanger–Storehaugfjellet | 6,9 km | 329 → 0 m | 379 → 19 m |
| Hodlekve–Frudalshesten | 15,6 km | 2 879 → 776 m | 2 089 → 220 m |

Selve søket tok under 0,6 sekunder på en PC. Nedlasting av fliser kommer i tillegg. Tiden på mobil er ikke målt.

## Trygghet
- Funksjonen heter **«Foreslå rute»**. Ordene «trygg», «sikker» og «anbefalt» brukes ikke.
- Terrengvarselet og ansvarsfraskrivelsen vises alltid sammen med forslaget.
- Mangler data for høyde, bratthet eller utløp, eller er bratthetskartet tomt der terrengmodellen viser bratte sider, lages det ikke noe forslag. Appen gjetter ikke at terrenget er slakt.
- Dagens skredvarsel påvirker ikke ruta. Det skal ikke se ut som forslaget er tilpasset forholdene.

## Testkrav
- Enhetstester på små, konstruerte terreng: går rundt en bratt side, går gjennom når det ikke finnes noen vei rundt og varsler om det, og stopper når data mangler.
- Forslag på minst fem kjente toppturer rundt Sogndal vurderes av Espen før funksjonen slippes til andre.
- Beregningstid måles på Espens mobil. Målet er under 10 sekunder for en vanlig topptur.
- Ruteforslag får egen bryter, `?labs=ruteforslag`, slik at vanlig tegning kan slippes først.

## Akseptansekriterier
- [x] Forslag vises mellom to punkter og kan justeres og lagres som en vanlig rute
- [x] Terreng på 30° eller brattere og utløpssoner unngås når det finnes en rimelig vei rundt
- [x] Gjenværende bratt terreng og utløpssoner varsles og markeres på ruta
- [x] Manglende data gir en forklaring, ikke et forslag
- [x] Kartet kan brukes mens ruta beregnes, og beregningen kan avbrytes
