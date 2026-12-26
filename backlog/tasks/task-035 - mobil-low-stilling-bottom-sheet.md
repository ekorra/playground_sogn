---
id: task-035
title: Juster low-høyde og luft i mobil BottomSheet så hovedsvaret ikke klippes
status: Done
priority: medium
labels:
  - ux
  - design
  - mobile
milestone: "M6: Redesign web & mobil"
dependencies:
  - task-021
  - task-028
---

## Description
I `mobile-skred.png` (`390×844`) blir den `64 px` høye Varsom-faregraden (`DangerBadge`, `3 Betydelig`) delvis klippet nederst i `BottomSheet` i `low`-stilling (`SHEET_LOW_HEIGHT_PX = 214`). Hovedsvaret i `low` bør vises helt uten klipping, samtidig som mer enn 60 % av kartet forblir synlig over arket.

## Root Cause
- `SHEET_LOW_HEIGHT_PX = 214` gir for lite vertikal plass etter håndtak (`44 px`), `DayStrip`, toppmargin og overskrift (`20 px`) til at et `64 px` `DangerBadge` får plass uten klipping i `low`.
- `sheetTopContent` manglet en diskret skillelinje (`border-b border-line`) mot temainnholdet, slik designskissen `docs/specs/assets/redesign/mobil-start.jpg` viser.
- Temabeholderen i `MobileShell.tsx` brukte `space-y-4 pb-4` uten strammere luft mellom overskrift og hovedsvar.

## Fix
- **`src/lib/ui/sheet.ts`:** Økt `SHEET_LOW_HEIGHT_PX` fra `214` til `260` og beregner `half` før `low`, slik at `low = Math.min(SHEET_LOW_HEIGHT_PX, half, Math.max(200, half - 48))` alltid bevarer `0 <= low <= half <= full` og minst `48 px` skille mot `half` på lave skjermer (`640 px`: `low=259`, `half=307`; `844 px`: `low=260`, `half=405`; `932 px`: `low=260`, `half=447`).
- **`src/components/shell/BottomSheet.tsx`:** Lagt til `border-b border-line` og `pb-2` på `sheetTopContent`-rammen.
- **`src/components/shell/MobileShell.tsx`:** Strammet inn luft i temabeholderen fra `space-y-4 pb-4` til `space-y-2.5 pb-4 pt-2`.
- **`tests/unit/sheet.test.ts`:** Oppdatert forventede høyder og midtpunkt-/flick-tester til `260` (`259` på `640 px`), samt lagt til eksplisitte kontroller for `low <= half - 48` på `640`, `844` og `932 px` og monoton begrensning på `400 px`.
- **`docs/specs/12-redesign-web-og-mobil.md`:** Oppdatert raden for `Lav` i `BottomSheet`-tabellen fra `214 px` til `260 px` med kort referanse til `task-035`.

## Acceptance Criteria
- [x] `SHEET_LOW_HEIGHT_PX` er økt til `260`, og `low` holder minst `48 px` avstand til `half` på `640`, `844` og `932 px` (samtidig som `0 <= low <= half <= full` alltid gjelder)
- [x] På `390×844` forblir > 60 % av kartet synlig over arket (`844 - (260 + 64) = 520 px`, 61,6 %)
- [x] `BottomSheet` har diskret skillelinje (`border-b border-line`) under `sheetTopContent`
- [x] `MobileShell` bruker `space-y-2.5 pb-4 pt-2` i temainnholdet så overskrift og hovedsvar får plass i `low`
- [x] `tests/unit/sheet.test.ts` og `docs/specs/12-redesign-web-og-mobil.md` er oppdatert
- [x] `e2e/` og `.agents/` er urørt
- [x] `lint`, `typecheck`, `test`, `build` og `test:e2e` er grønne i CI
