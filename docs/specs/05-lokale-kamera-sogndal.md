# Spec 05: Sogndal Skisenter og lokale webkameraer

**Status:** Implemented  
**Fase:** 1 (MVP)  
**Backlog:** `task-006`

## Mål
Samle lokale webkameraer rundt Sogndal (**Sogndal Skisenter Hodlekve & Rindabotn**, **Sogn Skisenter Hafslo** og **Turtagrø Hotel / Hurrungane**) i samme kartlag, `CameraSource`-modell og kameramodal som vegkameraene fra Statens vegvesen (`task-005`).

## Rettighetsmatrise og bruksvilkår (v1)
Alle kameraer i v1 ligger innenfor `SOGNDAL_BBOX` (`src/config/sogndal.ts`):

| ID | Navn | Område | Høyde | Koord. (`lat, lon`) | Operatør / Attribusjon | `pageUrl` | `embedAllowed` (v1) | Rettighetsstatus og merknad |
| :--- | :--- | :--- | :---: | :---: | :--- | :--- | :---: | :--- |
| `hodlekve-skisenter` | Sogndal Skisenter – Hodlekve | Sogndalsdalen | 475 moh. | `61.2850, 6.9930` | Sogndal Skisenter / Norway Live | `https://www.sogndalskisenter.no/sno-og-vaer` | `true` | `public-page-attribution`: Offentlig stillbilde via Norway Live (`cdn.norwaylive.tv/snapshots/6637b019-aeab-4a45-b671-f1f9bae39d09/kam2utsnitt1.jpg`). Vis ubeskåret (`object-contain`) så Norway Live-logo ikke klippes, og lenk alltid til kilde. Avklar egen firmakode/avtale før fase 3 timelapse (`task-008`). |
| `rindabotn-skisenter` | Sogndal Skisenter – Rindabotn | Sogndalsdalen | 980 moh. | `61.3045, 6.9685` | Sogndal Skisenter / Norway Live | `https://www.sogndalskisenter.no/sno-og-vaer` | `true` | `public-page-attribution`: Offentlig stillbilde via Norway Live (`cdn.norwaylive.tv/snapshots/6637b019-aeab-4a45-b671-f1f9bae39d09/kam1utsnitt1.jpg`). Samme vilkår som Hodlekve. |
| `sogn-skisenter-botn` | Sogn Skisenter – Botnstasjonen | Hafslo | 325 moh. | `61.3185, 7.2130` | Sogn Skisenter (Heggmyrane) | `https://www.sognskisenter.no/webcams` | `true` | `public-page-attribution`: Offentlig stillbilde (`https://sognskisenter.org/webkam/parkering/image.jpg`), oppdateres hvert minutt. Vis attribusjon og kildelenke. |
| `sogn-skisenter-topp` | Sogn Skisenter – Toppstasjonen | Hafslo | 900 moh. | `61.3290, 7.2320` | Sogn Skisenter (Heggmyrane) | `https://www.sognskisenter.no/webcams` | `true` | `public-page-attribution`: Offentlig stillbilde (`https://sognskisenter.org/webkam/rodekorshytta/image.jpg`). Samme vilkår som over. |
| `turtagro-hotel` | Turtagrø Hotel – Hurrungane | Luster / Sognefjellet | 884 moh. | `61.5030, 7.8010` | Turtagrø Hotel | `https://turtagro.no/webkamera/` | `true` | `public-page-attribution`: Offentlig stillbilde (`https://turtagro.no/images/image_00001.jpg`). Vis attribusjon og kildelenke. |

### Policy for bildevisning og fallback
- **Ingen server-side bildeproxy i v1:** Lokale kamerabilder lastes direkte i nettleserens `<img>`-element når `embedAllowed: true` (0 kr båndbredde og ingen uautorisert redistribusjon).
- **Ubeskåret visning:** Bruk `object-contain` slik at operatørens logo/vannmerke og tidsstempel i bildet alltid bevares synlig.
- **Konfigurerbar av/på per kamera:** Hvert kamera kan settes til `embedAllowed: false` med én linje i `src/config/local-cameras.ts`.
- **Automatisk fallback ved lastefeil (`onError`):** Dersom et direktebilde feiler å laste (nedetid, endret URL eller hotlink-blokkering), bytter kameramodalen automatisk til `"link-only"`-visning med tydelig knapp **«Se webkamera hos kilde ↗»** til `pageUrl`.

## Datamodell (delt med Spec 04 / `task-005`)
Felles `CameraSource`-interface i `src/types/cameras.ts` (`provider: "vegvesen" | "local"`), re-eksportert av `src/types/vegvesen.ts`:
- `id`, `name`, `area?`, `provider`, `lat`, `lon`, `elevationM`, `direction?`, `orientation`, `roadNumber`, `roadLabel`, `imageUrl`, `pageUrl`, `updatedAt`, `publicationTime`, `status`, `rawAvailability`, `freshness`, `ageMinutes`, `attribution`, `embedAllowed`, `rightsStatus?`, `rightsNotes?`.

## Konfigurasjon, hjelpere og API
- **`src/config/local-cameras.ts`:**
  - Eksporterer `LOCAL_CAMERAS: readonly CameraSource[]` og `validateLocalCameras(cameras): string[]` (validerer unike ID-er, `provider === "local"`, koordinater innenfor `SOGNDAL_BBOX`, `https://`-protokoll på `pageUrl`/`imageUrl`, ikke-tom `attribution`, gyldig `rightsStatus`, og at `embedAllowed: true` krever ikke-null `imageUrl`).
- **`src/lib/cameras/local-cameras.ts`:**
  - `getLocalCameras(bbox?)` — filtrerer på `isWithinBbox` (standard `SOGNDAL_BBOX`).
  - `parseBboxParam(raw)` — validerer `minLon,minLat,maxLon,maxLat` i WGS84.
  - `localCameraToFeature(camera)` — pakker `CameraSource` som GeoJSON `Point`-feature.
  - `resolveCameraDisplayMode(camera, imageLoadFailed)` — returnerer `"embed"` kun når `camera.embedAllowed && Boolean(camera.imageUrl) && !imageLoadFailed`, ellers `"link-only"`.
  - `buildRefreshableImageUrl(imageUrl, timestampMs, paramName?)` — legger til cache-busting query-parameter (`t=<ms>`, eller `cacheBuster=<ms>` for Vegvesen) for manuell oppdatering uten å ødelegge eksisterende query-streng.
- **`GET /api/cameras/local[?bbox=minLon,minLat,maxLon,maxLat]`:**
  - Returnerer `{ bbox, fetchedAt, count, cameras: CameraSource[] }` med `Cache-Control: public, max-age=300, stale-while-revalidate=1800`.
  - Returnerer `400` med `Cache-Control: no-store` ved ugyldig `bbox`.

## UI-krav (integrert med `task-005` i `SogndalMap`)
- Gjenbruk felles kamerapunkt-lag og kameramodal fra `task-005` — ingen duplisering.
- Hent `/api/cameras/local` lazy sammen med `/api/vegvesen/cameras` første gang **Kamera**-temaet åpnes eller kartlaget **Webkameraer** slås på (via `Promise.allSettled` slik at lokale kameraer vises uavhengig av om Vegvesen-API-et feiler).
- Vis **Fjell** (`local`) før **Veg** (`vegvesen`) i `CameraTheme` med filter (`Type`: **Alle / Fjell / Veg**), ubeskårne bildekort (`object-contain`, `loading="lazy"`, `aspect-[16/10]`, `bg-fill-strong`), «Tidspunkt ukjent» når alder mangler, samt fallback-lenke **«Se bildet hos kilden ↗»** ved `embedAllowed: false` eller `onError`.
- I kameramodalen:
  - `"embed"`-modus: ubeskåret `<img>` (`object-contain`), stedsnavn, område, høyde (`moh.`), attribusjon, **Vis i kartet**, knapp for manuell oppdatering og lenke **«Åpne hos kilde ↗»**.
  - `"link-only"`-modus (`embedAllowed: false` eller `onError`): pent kort med metadata, attribusjon og primærknapp **«Se webkamera hos kilde ↗»** (`target="_blank" rel="noopener noreferrer"`).

## Akseptansekriterier og testkrav
- [x] Rettighetsmatrise dokumentert i Spec 05 og speilet i `src/config/local-cameras.ts` med eksplisitt `embedAllowed`, `attribution`, `pageUrl`, `rightsStatus` og `rightsNotes`.
- [x] `GET /api/cameras/local` med `bbox`-validering og filtrering på `SOGNDAL_BBOX`.
- [x] Lokale kameraer integrert i felles kamerapunkt-lag og kameramodal fra `task-005`, tydelig merket med kilde og med automatisk fallback-lenke når `embedAllowed: false` eller bildet feiler å laste.
- [x] Enhets- og integrasjonstester i `tests/unit/local-cameras.test.ts` og `tests/integration/local-cameras-api.test.ts` (validering av katalog, `resolveCameraDisplayMode`, `buildRefreshableImageUrl`, `bbox`-filtrering og `400`-feilhåndtering).
- [x] E2E-tester oppdatert i `e2e/tests/vegvesen.spec.ts` (eksplisitt godkjent av bruker) for felles kamerakontroll, kildefiltrering, direktebilde/fallback og uavhengig `Promise.allSettled`-feilhåndtering.
