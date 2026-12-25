---
id: task-021
title: Appskall for mobil – ark i tre høyder og bunnmeny
status: To Do
priority: high
labels:
  - ux
  - design
  - map
milestone: "M6: Redesign web & mobil"
dependencies:
  - task-020
---

## Description
Gjør appen fullt brukbar på telefon. Kartet fyller skjermen, de fire temaene ligger i en bunnmeny, og innholdet vises i et ark som kan dras mellom tre høyder. Erstatter dagens to stabler under 1024 px.

Se spesifikasjon: `docs/specs/12-redesign-web-og-mobil.md`, «Sideoppbygging → Mobil» og bildene `mobil-*.jpg`.

## Implementation Notes
1. **Komponenter:** `src/components/shell/MobileShell.tsx`, `BottomSheet.tsx`, `BottomNav.tsx`. Samme temakomponenter som på web, ingen kopier.
2. **Ren logikk i `src/lib/ui/sheet.ts`**, slik at den kan testes uten nettleser:
   - `getSheetHeights(viewportHeight, safeArea)` → lav 214 px, halv 48 %, hel opp til 74 px under sikker topp
   - `resolveSnap({ height, velocity, heights })` → nærmeste høyde, eller ett steg i sveipretningen når farten er over 0,5 px/ms
3. **Draing:** pointer-events på håndtak og arkets topp, `setPointerCapture`, `transform: translateY` under bevegelse. Ikke endre `height` per bilde.
4. **Rulling i arket:** drar brukeren ned mens innholdet står øverst, flyttes arket. Ellers ruller innholdet. Test med lang liste i Regobs og Kamera.
5. **Synlig høyde:** bruk `100dvh`/`visualViewport`. Adresselinjen i Safari og Chrome endrer høyden, og arket må ikke hoppe.
6. **Kartets padding:** `map.setPadding` når arket hviler. Kontroller at `lat`/`lng` i URL ikke endres når bare padding endres. `moveend` skriver til URL.
7. **`viewport`** i `layout.tsx`: `viewportFit: "cover"` og `themeColor`. Zoom skal ikke sperres.
8. **Kreditering:** lisensene krever kreditering, så kildene kan ikke skjules helt. Vis «Kilder» på kartet over arket. Den åpner full liste, og regionen heter fortsatt `Kartkilder`.
9. **Detaljpaneler** (Regobs, vær, snø, vegvær) vises i arket i halv høyde når noe velges. Lukk går tilbake til temaet i lav høyde.
10. **`CameraModal`** blir fullskjerm med lukk-knapp på minst 48 px øverst.
11. **Tablet og telefon på tvers:** se tabellen «Bruddpunkt».

## Testes på ekte enheter
| Enhet | Sjekk |
| :--- | :--- |
| iPhone, Safari | Sikker kant, adresselinje, zoom ved fokus i datofelt, gummistrikkeffekt |
| Android, Chrome | Tilbakeknapp, «dra ned for å oppdatere» (sperres med `overscroll-behavior`) |
| 360 × 640 | Alt innhold kan nås i alle tre høyder |
| Med hansker / én hånd | Knappene kan treffes med tommelen |

Har du ikke tilgang til enhetene, si fra i PR-en hva som bare er testet i emulering.

## Tester
- Enhet: `getSheetHeights` for 640, 844 og 932 px, og `resolveSnap` for sakte drag, raskt sveip opp og ned, og ytterpunktene.
- **E2E (beskyttet, krever godkjenning):** ny fil `e2e/tests/mobile-shell.spec.ts` på 390 × 844: temabytte, arkhøyder med tastatur, og at kartet beholdes. Eksisterende tester kjører på 1280 px og skal ikke påvirkes.

## Acceptance Criteria
- [ ] Alle funksjoner fra web kan nås på 360 × 640 og 390 × 844
- [ ] Ingen vannrett rulling og ingen overlapp i noen av de tre høydene
- [ ] Valgt punkt eller objekt er synlig over arket i lav og halv høyde
- [ ] Arket kan styres med drag, trykk og tastatur, og følger `prefers-reduced-motion`
- [ ] Alle trykkflater er minst 44 × 44 px
- [ ] Å endre bredde forbi 1024 px bytter skall uten at kart, valg eller lag går tapt
- [ ] Kreditering kan nås i alle tilstander
- [ ] Gammelt oppsett for smal skjerm er fjernet
- [ ] `lint`, `typecheck`, `test`, `build` og `test:e2e` er grønne
