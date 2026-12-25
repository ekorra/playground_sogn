---
id: task-032
title: Kvalitetssikring av redesign – tilgjengelighet, ytelse og mobil e2e
status: To Do
priority: medium
labels:
  - testing
  - ux
milestone: "M6: Redesign web & mobil"
dependencies:
  - task-025
  - task-026
  - task-029
---

## Description
Samlet kontroll etter at de nye delene er på plass: tilgjengelighet, ytelse på telefon, automatiske mobiltester og opprydding av gammel kode og dokumentasjon.

Se spesifikasjon: `docs/specs/12-redesign-web-og-mobil.md`, «Akseptansekriterier» og tabellen «Fra dagens UI til nytt UI».

## Del 1: Funksjonssjekk
Gå gjennom **hver rad** i «Fra dagens UI til nytt UI» på 390 × 844 og 1440 × 900. Legg den utfylte tabellen i PR-en med ok, feil eller bevisst endret.

## Del 2: Tilgjengelighet (WCAG 2.2 AA)
- Bare tastatur gjennom alle temaer, kort, ark og dialoger. Fokus er synlig og går tilbake riktig.
- VoiceOver på iPhone eller Mac og TalkBack på Android: temabytte, dagvalg, punktkort og lagbrytere.
- 200 % zoom på web og stor tekst på telefon uten at innhold forsvinner.
- Kontrast på all tekst, også på merkelapper og over kartet.
- Automatisk sjekk med `@axe-core/playwright` (gratis, bare utvikling). **Ny avhengighet: avklar med brukeren.**

## Del 3: Ytelse
Mål før og etter på produksjonsbygg, med 4G-struping og middels Android:

| Mål | Krav |
| :--- | :--- |
| LCP | under 2,5 s på 4G |
| INP ved temabytte og dagbytte | under 200 ms |
| CLS | under 0,1 |
| Kall til egne API-er ved oppstart | høyst skredvarsel, nysnø til dagstripen og eventuelt `/api/health` |
| Draing av ark over kart | jevn, uten synlig hakking |

MapLibre er den største delen av JavaScript. Vurder `next/dynamic` for `MapCanvas` og for temaer som ikke er åpne.

## Del 4: E2E på mobil (beskyttet, krever godkjenning først)
- Nytt Playwright-prosjekt `mobile` med `devices["Pixel 7"]` i `e2e/playwright.config.ts`.
- Eksisterende tester setter `setViewportSize({ width: 1280, … })`. Bruk `testMatch`, slik at mobilprosjektet bare kjører mobilfilene.
- Dekning: temabytte, arkhøyder, trykk i kartet, dagvalg, lag av og på, kamera i fullskjerm.
- CI-tiden skal ikke øke med mer enn to minutter.

## Del 5: Opprydding
- Fjern komponenter, props og CSS som ikke brukes. `grep` etter `slate-`, `sky-`, `text-[9px]`, `text-[10px]` og `text-[11px]` i `src/components`.
- Fjern `/dev/ui` hvis den ikke lenger er nyttig.
- Oppdater `docs/architecture.md` (skall, temaer, hooks), `README.md` og status i Spec 11–15.
- Oppdater designbildene i `docs/specs/assets/redesign/` med skjermbilder fra den ferdige appen.

## Acceptance Criteria
- [ ] Funksjonstabellen er gjennomgått, og alle avvik er rettet eller har egen oppgave
- [ ] Ingen kritiske eller alvorlige funn i axe, eller tilsvarende manuell sjekk er dokumentert
- [ ] Hele planleggingsflyten kan gjennomføres med tastatur og med skjermleser
- [ ] Ytelsesmålene er nådd, eller avvik er dokumentert med tiltak
- [ ] Mobil e2e kjører i CI etter godkjenning fra brukeren
- [ ] Ubrukt kode er fjernet, og dokumentasjonen er oppdatert
- [ ] `lint`, `typecheck`, `test`, `build` og `test:e2e` er grønne
