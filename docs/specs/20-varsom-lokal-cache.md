# Spec 20: Smart lokal lagring (`localStorage`) av Varsom-skredvarsel

**Status:** Approved / Ready for implementation  
**Fase:** 2 (UX, lokal lagring & offline-robusthet)  
**Backlog:** `task-043`  
**Avhengigheter:** `task-004` (Varsom-integrasjon), `task-015` (datoskifte & utløpssjekk)  
**Relatert fremtidig sak:** `task-044` (Server-side Varsom-cache i Neon DB)

---

## Mål
1. Vise dagens skredvarsel **øyeblikkelig** ved åpning (0 ms ventetid og synlig også ved dårlig mobildekning / offline på tur).
2. Unngå unødvendige kall mot `/api/avalanche/forecast` (og Varsom) når lokalt lagret varsel allerede er ferskt, samtidig som klienten **garantert fanger opp**:
   - morgenoppdateringer av dagens varsel (typisk **før kl. 10:00** `Europe/Oslo`),
   - publisering av morgendagens varsel (typisk **etter kl. 16:00** `Europe/Oslo`),
   - eksakt `nextWarningTime` fra Varsom API v6.3.2,
   - datoskifte ved midnatt i `Europe/Oslo`, og
   - ekstraordinære oppdateringer (`emergencyWarning`).

---

## Datakontrakt (allerede tilgjengelig fra Varsom API)
`AvalancheDayForecast` i [`src/types/avalanche.ts`](../../src/types/avalanche.ts) inneholder allerede:
- `validFrom`: `string` (naiv lokal tid i `Europe/Oslo`, f.eks. `"2026-12-27T00:00:00"`)
- `validTo`: `string` (naiv lokal tid i `Europe/Oslo`, f.eks. `"2026-12-27T23:59:59"`)
- `publishTime`: `string | null`
- `nextWarningTime`: `string | null` (neste planlagte publiseringstidspunkt fra NVE/Varsom, typisk `"YYYY-MM-DDT16:00:00"`)
- `isTendency`: `boolean` (`true` for tendensvarsler som erstattes av fullstendig varsel etter kl. 16:00)

---

## Lagringsformat i `localStorage`

- **Nøkkel:** `playground_sogn:varsom:v1:<regionId>` (f.eks. `playground_sogn:varsom:v1:3029` for Indre Sogn)
- **Type (`VarsomLocalCacheEntry`):**
```ts
export interface VarsomLocalCacheEntry {
  readonly version: 1;
  readonly regionId: number;
  readonly fetchedAt: string;        // ISO-8601 UTC fra klient ved vellykket henting
  readonly forecastDateOslo: string; // YYYY-MM-DD i Europe/Oslo da varselet ble hentet
  readonly data: AvalancheForecastResponse;
}
```
- Validering ved lesing (`loadVarsomCache`):
  - Må pakkes i `try/catch` (tåler SSR, privat modus og korrupt JSON).
  - Verifiser `version === 1`, `regionId === requestedRegionId`, gyldig ISO `fetchedAt`, gyldig `YYYY-MM-DD` `forecastDateOslo`, og at `data.days` er et array. Ved feil returneres `null`.

---

## Smart fornyelseslogikk (`shouldRefetchVarsomCache`)

Implementeres som ren, deterministisk funksjon i **`src/lib/avalanche/varsom-local-cache.ts`**:

```ts
export type VarsomRefetchReason =
  | "missing"
  | "date-rollover"
  | "next-warning-passed"
  | "morning-window"
  | "missed-morning-update"
  | "afternoon-window"
  | "tendency-pending"
  | "max-age";

export interface VarsomCacheDecision {
  readonly shouldRefetch: boolean;
  readonly reason: VarsomRefetchReason | null;
}
```

### Regler (evalueres i denne rekkefølgen i `Europe/Oslo`-tid):
La `nowOsloLocal = formatOsloDateTimeLocal(now)` (`YYYY-MM-DDTHH:mm:ss`), `todayOslo = nowOsloLocal.slice(0, 10)`, `nowHour = Number(nowOsloLocal.slice(11, 13))`, `fetchedDate = new Date(entry.fetchedAt)`, `fetchedOsloLocal = formatOsloDateTimeLocal(fetchedDate)`, `ageMs = now.getTime() - fetchedDate.getTime()`.

1. **Mangler / ugyldig (`missing`):** Hvis `entry === null` eller `Number.isNaN(fetchedDate.getTime())` → `shouldRefetch: true`.
2. **Datoskifte (`date-rollover`):** Hvis `entry.forecastDateOslo !== todayOslo` → `shouldRefetch: true`.
3. **Passert `nextWarningTime` (`next-warning-passed`):**
   - Finn dagens varsel: `todayForecast = entry.data.days.find(d => d.validFrom.slice(0, 10) === todayOslo)`.
   - Hvis `todayForecast?.nextWarningTime` er en gyldig streng (`YYYY-MM-DDTHH:mm:ss` i `Europe/Oslo`):
     - Hvis `nowOsloLocal >= nextWarningLocal` **og** `fetchedOsloLocal < nextWarningLocal` → `shouldRefetch: true`.
4. **Morgenvindu — dagens varsel oppdateres før kl. 10:00:**
   - Hvis `nowHour < 10`: hvis `ageMs >= 30 * 60 * 1000` (30 min) → `shouldRefetch: true` (`"morning-window"`).
   - Hvis `nowHour >= 10` og `fetchedOsloLocal < `${todayOslo}T10:00:00`` → `shouldRefetch: true` (`"missed-morning-update"`).
5. **Ettermiddagsvindu — morgendagens varsel publiseres etter kl. 16:00:**
   - Hvis `nowHour >= 16`:
     - Hvis `fetchedOsloLocal < `${todayOslo}T16:00:00`` → `shouldRefetch: true` (`"afternoon-window"`).
     - Finn morgendagens varsel (`tomorrowOslo = addDays(todayOslo, 1)`): hvis det mangler **eller** fortsatt har `isTendency === true`, og `ageMs >= 15 * 60 * 1000` (15 min) → `shouldRefetch: true` (`"tendency-pending"`).
6. **Sikkerhets-maksalder (`max-age`):**
   - Hvis `ageMs >= 3 * 60 * 60 * 1000` (3 timer) → `shouldRefetch: true` (fanger opp ekstraordinære varsler / `emergencyWarning` utenfor faste tidsvinduer).
7. **Ellers:** `shouldRefetch: false, reason: null`.

---

## Integrasjon i `src/hooks/useAvalancheForecast.ts`
- Ved oppstart / endring av `regionId`:
  1. Kall `const cached = loadVarsomCache(regionId)`.
  2. Hvis `cached` finnes: sett `data = cached.data`, `loading = false`, `hasDataRef.current = true` og `lastSuccessMsRef.current = Date.parse(cached.fetchedAt)`.
  3. Evaluer `shouldRefetchVarsomCache(cached, new Date())`:
     - Hvis `shouldRefetch === true`: kjør `fetchForecast(...)` (i bakgrunnen med `refreshing = true` hvis vi allerede viser cachet data).
     - Hvis `shouldRefetch === false`: hopp over nettverkskall ved oppstart.
- Ved vellykket `fetchForecast`: kall `saveVarsomCache(regionId, json, new Date())`.
- Ved `visibilitychange` (tilbake til synlig fane): bruk `shouldRefetchVarsomCache(cached, new Date())` i stedet for kun fast 30-minutters terskel.
- Ved midnatt-rullering (`todayOslo` endres), `online`-event eller eksplisitt `retry()`: hent alltid på nytt (`cache: "no-store"` ved rollover).
- **Sikkerhetskrav (`AGENTS.md §6`):** Kreditering (`Varsom.no / NVE`), ansvarsfraskrivelse og utløpssjekk (`getForecastFreshness`) må alltid gjelde også for cachet varsel.

---

## Testkrav
- `tests/unit/varsom-local-cache.test.ts`:
  - `loadVarsomCache` / `saveVarsomCache` (gyldig lagring, feil `regionId`, feil `version`, korrupt JSON, utilgjengelig `localStorage`).
  - `shouldRefetchVarsomCache`:
    - `null` → `missing`
    - Gårsdagens `forecastDateOslo` → `date-rollover`
    - Kl. 08:40 etter henting kl. 08:00 → `morning-window` (og kl. 08:20 → `false`)
    - Kl. 10:05 etter henting kl. 09:50 → `missed-morning-update`
    - Kl. 12:00 etter henting kl. 10:15 (med `nextWarningTime` kl. 16:00) → `false`
    - Kl. 16:05 etter henting kl. 14:00 → `next-warning-passed` / `afternoon-window`
    - Kl. 16:25 etter henting kl. 16:05 der morgendagen fortsatt er `isTendency: true` → `tendency-pending`
    - Kl. 16:25 etter henting kl. 16:05 der morgendagen er `isTendency: false` → `false`
    - Kl. 14:30 etter henting kl. 10:15 (> 3 timer) → `max-age`
