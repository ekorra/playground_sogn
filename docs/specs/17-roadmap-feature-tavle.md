# Spec 17 — Offentlig feature-tavle (`/roadmap`)

## Formål og bakgrunn
Gi brukere og interessenter en åpen oversikt over hva som er planlagt, pågår og levert i **Playground Sogn** — direkte i appen på `/roadmap`, også den dagen GitHub-repoet gjøres privat.

Løsningen skal:
- ha **0 kr ekstra driftskostnad** (ren statisk generering ved byggetid, ingen runtime-kall mot GitHub API eller database),
- være **trygg for privat repo** (opt-in per oppgave; kun eksplisitt merkede felt leses ved bygging, og `backlog/` kopieres ikke inn i Cloud Run-containeren),
- være **klargjort for fremtidig stemmegivning** (stabil `task-XXX`-ID per kort i Fase 2 med Firebase Auth + Neon DB), uten å vise deaktiverte knapper i v1.

## Datakilde og opt-in frontmatter-kontrakt
Datakilden er eksisterende Markdown-oppgaver i `backlog/tasks/*.md`. Ingenting vises på `/roadmap` med mindre oppgaven eksplisitt har `roadmap: true` i YAML-frontmatter:

| Felt | Påkrevd | Type | Beskrivelse |
| --- | --- | --- | --- |
| `roadmap` | Ja | `boolean` | Må være `true` for å inkluderes på `/roadmap`. |
| `roadmap_summary` | Ja (når `roadmap: true`) | `string` | Kort, brukervennlig oppsummering (1–2 setninger) uten interne/tekniske detaljer. |
| `roadmap_title` | Nei | `string` | Valgfri publikumsvennlig tittel som overstyrer `title`. |
| `roadmap_order` | Nei | `number` | Valgfri manuell sortering innenfor kolonnen (lavere tall først). |

Øvrige felt gjenbrukes fra standard oppgave-frontmatter:
- `id`: stabil ID (`task-XXX`), brukt som React-nøkkel, `data-task-id` og fremtidig nøkkel for stemmegivning.
- `title`: fallback-tittel dersom `roadmap_title` ikke er satt.
- `status`: mappes til tavlekolonner:
  - `To Do` → `planned` (**Planlagt**)
  - `In Progress` → `in_progress` (**Pågår**)
  - `Done` → `done` (**Levert**)
- `priority`: brukes som sekundær sortering (`high` → `medium` → `low`) når `roadmap_order` ikke er satt, deretter stigende `id`.
- `labels`: mappes til brukervennlige norske kategorietiketter (interne etiketter som `mvp`, `infra`, `testing`, `design`, `ux`, `phase-2`, `phase-3`, `phase-4` skjules fra kategorifilteret):
  - `map` → **Kart**
  - `weather` → **Vær**
  - `avalanche` → **Skred**
  - `snow` → **Snø**
  - `cameras` → **Kamera**
  - `mobile` → **Mobil**
  - `3d` → **3D**

**Viktig sikkerhetsregel:** Kun frontmatter leses av parseren i `src/lib/roadmap/parser.ts`. Selve brødteksten (`## Description`, `## Implementation Notes`, `## Acceptance Criteria`) eksponeres aldri til klienten.

## Statisk generering (SSG) og privat repo
- `/roadmap` er en ren Server Component (`export const dynamic = "force-static"`).
- `src/lib/roadmap/loader.ts` leser `backlog/tasks/*.md` kun under `next build`.
- `Dockerfile` kopierer kun `public`, `.next/standalone` og `.next/static` til produksjonsimaget — verken `backlog/`-mappen eller ikke-publiserte oppgaver følger med inn i containeren.
- `deploy-cloud-run.yml` beholder dagens filtrering (backlog-only commits utløser ikke unødvendige Cloud Run-bygg). Endringer i `backlog/tasks/` rulles ut ved neste kode-deploy eller via manuell `workflow_dispatch`.

## UI, navigasjon og tilgjengelighet
- **URL:** `/roadmap`
- **Inngang:** Diskret lenke (**Veikart**) nederst i **Kartvalg** ved versjonsmerket i både `MapControls` (web) og `MobileKartvalgPanel` (mobil).
- **Topplinje:** Tydelig «Tilbake til kartet»-lenke (`/`), sidetittel og kort infolinje:
  *«Her ser du hva som er planlagt og pågår. Mulighet for å stemme på funksjoner kommer senere.»*
- **Kategorifilter:** Kompakte filterknapper (`Alle` + kategorier som finnes i publiserte kort) med `aria-pressed` og god kontrast.
- **Status-tavle:**
  - **Desktop (`lg:`):** 3 kolonner side om side (**Planlagt**, **Pågår**, **Levert**) med antall per kolonne (`tabular-nums`).
  - **Mobil:** Kompakt statusfanevelger (`Alle`, `Planlagt`, `Pågår`, `Levert`) eller ryddig vertikal stabling slik at innholdet er lett å skumme uten sidescroll.
- **Kort:** Tittel, norske kategorietiketter, kort oppsummering (`roadmap_summary`) og `data-task-id={item.id}`.
- **Tom-tilstand:** Kolonner uten kort viser en kort, vennlig melding (f.eks. *«Leverte funksjoner legges til her etter hvert.»*).
- **Designtokens:** Følger `@theme`-tokens fra `src/app/globals.css`, `Schibsted Grotesk` og `tabular-nums`. Ingen `slate-*`, `sky-*` eller `text-[9..11px]` i `src/components/`.

## Startinnhold (v1)
Kun planlagte og pågående brukervendte oppgaver merkes med `roadmap: true` fra start:
- `task-033`: Lagring av kartlag og preferanser
- `task-011`: Favorittsteder i kartet
- `task-008`: Timelapse og værhistorikk
- `task-009`: Mobilapp og Pixel Watch

Tekniske/interne oppgaver (`task-010`, `task-037`, `task-038`) og historiske `Done`-oppgaver holdes utenfor til å begynne med. **Levert**-kolonnen fylles på etter hvert fremover.

## Validering og tester
Enhetstester i `tests/unit/roadmap.test.ts` skal dekke:
- parsing av YAML-frontmatter (inkl. siterte strenger, bools, tall, arrayer),
- opt-in-filtrering (kun `roadmap: true`),
- manglende `roadmap_summary` på `roadmap: true`-oppgave gir tydelig valideringsfeil,
- mapping av `status`, sortering (`roadmap_order` → `priority` → `id`) og kategorietiketter,
- at selve brødteksten (`Description` / `Implementation Notes`) aldri inkluderes i output,
- validering av alle faktiske `backlog/tasks/*.md`-filer i repoet (unike ID-er, gyldig status og utfylt `roadmap_summary` for publiserte oppgaver).
