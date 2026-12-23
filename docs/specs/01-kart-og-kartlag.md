# Spec 01: Kart og kartlag (Kartverket + NVE)

**Status:** Draft / Ready for refinement  
**Fase:** 1 (MVP)  
**Backlog:** `task-002`

## Mål
Vise et raskt, mobilvennlig topografisk kart sentrert over **Sogndal** med mulighet til å skru av og på **bratthetskart** og **utløpssoner for skred**.

## Datakilder (gratis, ingen API-nøkkel)
1. **Kartverket topografisk bakgrunnskart** (WMTS/WMS `topo` / `toporaster` / `topograatone`)
2. **NVE Bratthetskart** (WMS – klasser 27–30°, 30–35°, 35–40°, 40–45°, >45°)
3. **NVE Utløpssoner for snøskred** (WMS – aktsomhetsområde snøskred / utløpssoner)

## Funksjonelle krav
- Kartet starter sentrert over Sogndal (`[7.097, 61.229]`, zoom ~10.5).
- Lagpanel der brukeren kan:
  - Skru av/på **Bratthetskart** (og justere opasitet).
  - Skru av/på **Utløpssoner** (og justere opasitet).
  - Bytte bakgrunnskart (f.eks. Topokart / Gråtone).
- Valgte lag og kameraposisjon synkes med URL-parametere (`?lat=&lng=&z=&layers=`) eller lokal lagring for enkel deling.
- Tydelig tegnforklaring (legend) for helningsgrader når bratthetskart er aktivert.
- Kildekreditering (Kartverket, NVE) synlig i kartet.

## Ikke-funksjonelle krav
- Fungere godt på både desktop og mobilskjerm (touch zoom/pan).
- Lazy loading av WMS-lag (hent kun fliser for lag som faktisk er skrudd på).
- Ingen feilkrasj dersom en ekstern flistjeneste svarer tregt eller feiler (vis diskret advarsel).

## Akseptansekriterier
- [ ] MapLibre GL JS rendrer Kartverket topokart over Sogndal.
- [ ] Bruker kan toggle bratthetskart og utløpssoner uavhengig av hverandre.
- [ ] Lagkontroll har gode ARIA-labels og er testbar med Playwright/Vitest.
- [ ] Opasitet kan justeres og URL/state holder seg konsistent.
- [ ] Enhetstester dekker lagkonfigurasjon, URL-serialisering og bbox-hjelpere.
