# Spec 24: Ruteforslag mellom to punkter

**Status:** Approved / Ready for implementation  
**Fase:** 2 (UX & lokal lagring)  
**Backlog:** `task-053`  
**Avhengigheter:** `task-047` (tegning og bryter), `task-049` (høydedata), `task-051` (terrengvarsel)

---

## Mål
Brukeren markerer start og mål, og appen foreslår en rute som i størst mulig grad unngår terreng på 30° eller brattere og utløpssoner for snøskred. Går forslaget likevel gjennom slikt terreng, får brukeren varsel om hvor.

## Brukerflyt
1. Brukeren velger **«Foreslå rute»** og markerer start og mål.
2. Appen viser forslaget i kartet med lengde, stigning, tidsanslag og terrengvarsel (Spec 23, del 7 og 8).
3. Brukeren kan legge inn et via-punkt, dra i ruta eller tegne deler på nytt.
4. Ruta lagres som en vanlig rute.

## Beregning
- Terrenget deles i et rutenett på omtrent 9 m. Appen finner veien med lavest samlet kostnad (A*).
- Kostnaden øker med lengde og stigning. Terreng på 30° eller brattere og utløpssoner får et stort tillegg, men er ikke sperret. Noen mål kan bare nås gjennom slikt terreng, og da er et tydelig varsel bedre enn ingen rute.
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

## Trygghet
- Funksjonen heter **«Foreslå rute»**. Ordene «trygg», «sikker» og «anbefalt» brukes ikke.
- Terrengvarselet og ansvarsfraskrivelsen vises alltid sammen med forslaget.
- Mangler data for bratthet eller utløp, lages det ikke noe forslag. Appen gjetter ikke at terrenget er slakt.
- Dagens skredvarsel påvirker ikke ruta. Det skal ikke se ut som forslaget er tilpasset forholdene.

## Testkrav
- Enhetstester på små, konstruerte terreng: går rundt en bratt side, går gjennom når det ikke finnes noen vei rundt og varsler om det, og stopper når data mangler.
- Forslag på minst fem kjente toppturer rundt Sogndal vurderes av Espen før funksjonen slippes til andre.
- Beregningstid måles på Espens mobil. Målet er under 10 sekunder for en vanlig topptur.
- Ruteforslag får egen bryter, `?labs=ruteforslag`, slik at vanlig tegning kan slippes først.

## Akseptansekriterier
- [ ] Forslag vises mellom to punkter og kan justeres og lagres som en vanlig rute
- [ ] Terreng på 30° eller brattere og utløpssoner unngås når det finnes en rimelig vei rundt
- [ ] Gjenværende bratt terreng og utløpssoner varsles og markeres på ruta
- [ ] Manglende data gir en forklaring, ikke et forslag
- [ ] Kartet kan brukes mens ruta beregnes, og beregningen kan avbrytes
