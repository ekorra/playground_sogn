# Spec 04: Statens vegvesen (vegkameraer og værstasjoner)

**Status:** Draft / Ready for refinement  
**Fase:** 1 (MVP)  
**Backlog:** `task-005`

## Mål
Vise relevante **vegkameraer** og **vegværstasjoner** fra Statens vegvesen på kartet rundt Sogndal (f.eks. Sogndalsfjøra, Fjærland, Sognefjellet/Turtagrø, Gaularfjellet, Hafslo, Lærdal) for rask vurdering av sikt, nedbør, snøgrense og kjøreforhold.

## Datakilde (gratis)
- Statens vegvesen åpne trafikk-/kamera-/værstasjonsdata (f.eks. `webkamera.atlas.vegvesen.no` / Datex II). Endelig endepunkt og format verifiseres i oppstart av oppgaven.

## API-endepunkter
- `GET /api/vegvesen/cameras` — returnerer liste over kameraer innenfor Sogndal bounding box med koordinater, navn, bilde-URL, retning (hvis tilgjengelig) og oppdateringstidspunkt.
- `GET /api/vegvesen/weather` — returnerer målinger fra vegværstasjoner (lufttemp, vegbanetemp, vind, nedbør).

## UI-krav
- Eget kartlag for **Vegkameraer** (kamera-ikon på kartet).
- Klikk åpner modal/sidepanel med siste bilde, tidsstempel og knapp for manuell oppdatering.
- Merk tydelig bilde-alder hvis et kamera er gammelt/offline.

## Akseptansekriterier
- [ ] Filtrering på definert Sogndal bounding box (`src/config/sogndal.ts`).
- [ ] Cachet API-respons (5 min) og robust feilhåndtering.
- [ ] Enhets- og integrasjonstester med mockede data.
