# Spec 19: «Om»-dialog og opprydding av kilder

**Status:** Godkjent og implementert (`task-041`, støttelenke i `task-059`)

## Mål
Frigjøre mer kartflate ved å fjerne den faste `MapAttribution`-linjen nederst på kartet (web) og den flytende `Kilder`-knappen over arket (mobil), og samle kilder, ansvarsfraskrivelse, veikart/versjon og fremtidige lenker for tilbakemelding og *Buy me a coffee* i en felles **Om**-dialog.

## 1. Plassering av «Om»-knapp
- **Web (`ThemeNav.tsx`):** Nederst i den venstre `80 px` temamenyen (`ink`-flaten), rett over `Logg inn` (når Firebase-auth er konfigurert). Bruker `Icon name="info"` og tekst `Om`. Alltid synlig uavhengig av om sidepanelet er åpent eller skjult.
- **Mobil (`BottomNav.tsx`):** Eget 5. valg i bunnmenyen (`Skred | Snø | Vær | Kamera | Om`, `grid-cols-5`) og nederst i sidemenyen på tvers (`rail`). Alltid tilgjengelig (også når arket er skjult/full høyde, unntatt i fullskjerm kart). Touch-target er fortsatt godt over `44×44 px`.

## 2. Innhold i `AboutDialog`
Felles tilgjengelig modal (`role="dialog"`, `aria-modal="true"`, `aria-label="Om Playground Sogn"`) som lukkes med `Escape`, klikk utenfor eller lukkeknapp (fokus returneres til utløserknappen):
1. Kort introduksjon om Playground Sogn (`ABOUT_CONFIG.tagline`).
2. **Kilder og kreditering:** Gjenbruker `<MapAttribution positioning="inline" showTerrainAttribution={showTerrainAttribution} />` (inkl. `Kartverket`, `Stedsnavn: © Kartverket`, `NVE / Varsom`, `seNorge`, `Regobs`, `MET Norway`, `Statens vegvesen`, og `Mapzen / AWS Open Data` når 3D eller skygge er på).
3. **Ansvarsfraskrivelse:** `AVALANCHE_DISCLAIMER`.
4. **Bidra & støtte:** Styres fra `src/config/about.ts`, og kun gyldige `https://`-URL-er vises.
   - **Buy me a coffee (`task-059`):** Lenker til `DEFAULT_SUPPORT_URL` (`https://buymeacoffee.com/ekorra`) i ny fane. Kan overstyres med `NEXT_PUBLIC_SUPPORT_URL` ved bygging, eller skjules ved å sette den tom. Kun vanlig lenke: ingen script, bilder eller sporing fra Buy Me a Coffee. Tips er frivillig og gir ingen ekstra funksjoner.
   - **Tilbakemelding:** Vises først når `NEXT_PUBLIC_FEEDBACK_URL` er satt.
5. **Prosjekt & versjon:** Lenke til `Veikart` (`/roadmap`) og visning av versjonsmerke (`data-testid="about-app-version"` når `buildInfo` er tilgjengelig).

## 3. Opprydding på kartet og i mobilarket
- **Web (`DesktopMapOverlays.tsx`):** Fast `<MapAttribution positioning="absolute" ... />`-linje fjernes.
- **Web (`MapControls.tsx`):** Duplisert `<details>Kilder</details>` i Kartvalg fjernes (veikart-lenke og `app-version` kan stå igjen som rask snarvei).
- **Mobil (`MobileShell.tsx` & `MobileDialogs.tsx`):** Flytende `Kilder`-knapp over arket og inline `Kilder`-knapper i arket/detaljkortet fjernes. `MobileSourcesDialog` erstattes av felles `AboutDialog`. `MobileKartvalgPanel` beholder `Veikart` og `app-version` (og en kompakt `Om`-lenke hvis ønskelig, eller uten duplikat siden `Om` alltid ligger i `BottomNav`).

## 4. E2E-tester (godkjent av bruker)
- `e2e/tests/place-search.spec.ts`, `e2e/tests/terrain-3d.spec.ts` og `e2e/tests/mobile-shell.spec.ts` oppdateres til å åpne **Om**-dialogen for å verifisere `Kartkilder`.
