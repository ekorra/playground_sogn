---
id: task-070
title: Brukerstatistikk (unike brukere, bruk av funksjoner og klikkveier)
status: To Do
priority: low
labels:
  - infra
  - ux
  - phase-2
milestone: "M3: Auth & DB (Phase 2)"
dependencies:
  - task-062
---

## Description
Vi vil vite hvor mange unike brukere appen har, hvilke funksjoner de bruker og hvordan de klikker seg rundt. Løsningen skal være gratis, samle inn minst mulig og følge ekomloven § 3-15 og GDPR.

> **Merk:** Skal ha egen spesifikasjon i `docs/specs/` før implementering (`AGENTS.md §3`). Avhengigheten til databasen gjelder egen drift eller egen løsning. Umami Cloud kan tas i bruk uten database.

## Anbefaling (vurdert 2026-12-29)
Start med **Umami Cloud, gratisplanen, med lagring i EU**, og send bare egne, navngitte hendelser. Umami er åpen kildekode (MIT), så vi kan flytte til egen drift på Neon senere. Ikke bygg et eget analyseverktøy: innsamlingen er liten, men unike brukere, klikkveier og trakter må da lages og vedlikeholdes av oss. En egen løsning slipper heller ikke unna samtykkereglene.

| Løsning | Gratis | Klikkveier | Vurdering |
|---|---|---|---|
| **Umami Cloud** | 100 000 hendelser/md., 1 nettsted, 6 md. lagring. Innsamlingen stopper ved grensen | Ja, også trakter | Anbefalt start. Neste plan koster 20 USD/md. |
| **Umami, egen drift** | Programvaren er gratis. Krever Node og PostgreSQL | Ja | Alternativ når databasen er i drift. Egen Cloud Run-tjeneste og eget Neon-prosjekt |
| **PostHog Cloud** | 1 mill. hendelser/md. og 5 000 opptak/md., 1 års lagring, EU finnes | Ja | Kraftigst, men mer enn vi trenger. Uten informasjonskapsler skifter ID-en hver dag, så unike per uke og måned blir for høye, og opptak er av |
| **Plausible CE, egen drift** | Programvaren er gratis | Nei, bare i betalt versjon | Trenger ClickHouse og minst 2 GB minne. Passer ikke |
| **Egen løsning på Neon** | Innenfor Neons gratisnivå (1 GB og 100 CU-timer/md. per prosjekt) | Må bygges | Bare aktuelt for enkle, anonyme summer per dag |

Priser og grenser må sjekkes på nytt før oppstart.

## Foreløpige punkter til senere spesifisering
- **Adressen inneholder kartposisjon og delte ruter.** Kartutsnittet ligger i `?lat=…&lng=…` (`useMapViewState`), og en delt rute ligger i `#rute=…` (`share-link.ts`). Standardoppsettet i Umami leser hele adressen og følger `history.replaceState`. Det ville sendt kartposisjoner og hele ruter til tredjepart, og telt sidevisninger når kartet flyttes. Slå derfor av automatisk sporing (`data-auto-track="false"`), bruk `data-exclude-search="true"` og `data-exclude-hash="true"`, og fjern resten i `data-before-send`.
- **Hendelser, ikke sidevisninger.** Appen er i praksis én side. Lag en fast, typet liste, for eksempel `tema_valgt`, `kartlag_slatt_pa`, `punktkort_apnet`, `rute_lagret`, `rute_delt` og `3d_slatt_pa`. Egenskaper skal være faste verdier (for eksempel hvilket tema), aldri koordinater, søketekst, rutenavn eller bruker-ID.
- **Samtykke (ekomloven § 3-15).** Å lagre eller hente opplysninger på brukerens utstyr krever samtykke, med unntak for det som er strengt nødvendig. Regelen er teknologinøytral og gjelder også opplysninger som ikke er personopplysninger. Statistikk regnes normalt ikke som strengt nødvendig. Leverandørene sier at sporing uten informasjonskapsler ikke trenger samtykke, men vi fant ingen uttalelse fra Nkom eller Datatilsynet som bekrefter det. Trygt utgangspunkt: spør først, med like synlige valg for ja og nei, og ikke last skriptet før brukeren har sagt ja.
- **GDPR.** IP-adresser regnes som regel som personopplysninger, også når de bare brukes til å lage en avledet ID. Vi trenger behandlingsgrunnlag, databehandleravtale med leverandøren, kort lagringstid og oppdatert tekst under «Personvern og lagring» i `AboutDialog`.
- **Tallene blir omtrentlige.** Umami lager som standard en ny ID hver måned fra blant annet IP-adresse og nettleser. Samme person på mobil og PC telles som to, og de som sier nei, telles ikke.
- Bruk en egen bryter i `src/config/features.ts`, og ikke send hendelser fra dev, test eller CI. Statistikken må aldri kunne stoppe eller forsinke kartet.

## Åpne valg for Espen
- Samtykkespørsmål i appen (kan gi tall for unike brukere og klikkveier), eller bare anonyme summer per funksjon på serveren (ikke unike brukere eller klikkveier, men trolig uten spørsmål).
- Umami Cloud først, eller vente og drifte Umami selv på Neon.

## Acceptance Criteria
- [ ] Spesifikasjon i `docs/specs/` med valgt løsning, hendelsesliste og samtykkeflyt, godkjent av Espen
- [ ] Priser, gratisgrenser og veiledning fra Nkom og Datatilsynet er sjekket på nytt
- [ ] Ingen koordinater, søketekst, rutedata eller adresseparametre sendes, og dette er dekket av tester
- [ ] Ingenting lastes eller sendes før samtykke, hvis løsningen krever det, og samtykket kan trekkes like lett tilbake
- [ ] Unike brukere, bruk per funksjon og de vanligste klikkveiene kan leses av i verktøyet
- [ ] Personvernteksten i `AboutDialog` er oppdatert, og databehandleravtalen er på plass
- [ ] Enhetstester, lint, typecheck, test og build er grønne

## Kilder
- [Umami: priser](https://umami.is/pricing) og [Umami på Neon](https://docs.umami.is/docs/guides/running-on-neon)
- [PostHog: priser](https://posthog.com/pricing) og [sporing uten informasjonskapsler](https://posthog.com/tutorials/cookieless-tracking)
- [Plausible: egen drift](https://plausible.io/docs/self-hosting)
- [Neon: planer](https://neon.com/docs/introduction/plans)
- [Nkom: informasjonskapsler](https://nkom.no/internett/informasjonskapsler-cookies)
- [Datatilsynet: råd for analyse og sporing](https://www.datatilsynet.no/personvern-pa-ulike-omrader/internett-og-apper/rad-for-analyse-og-sporing-pa-nettsted/)
