# Cache-strategi for API-er og eksterne datakilder

Denne oversikten dokumenterer hvordan `playground_sogn` cacher svar fra eksterne API-er på server (in-memory `MemoryCache` i [`src/lib/cache.ts`](../src/lib/cache.ts)) og via HTTP `Cache-Control`-headere. Målet er å unngå unødvendig belastning mot offentlige API-er og holde Cloud Run på gratisnivået (`--max-instances=2`, `512Mi`).

> **Viktig om `MemoryCache` i Cloud Run:** Cachen ligger i minnet per container-instans. Ved kaldstart eller skalering mellom instanser starter cachen tom. HTTP `Cache-Control` (`max-age`, `s-maxage`, `stale-while-revalidate`) hjelper nettleser og eventuell mellomcache.

## 1. Server-side API-ruter (`src/app/api/*`)

| Endepunkt | Ekstern kilde | Server-cache (`MemoryCache`) | `Cache-Control` (HTTP 200) | Timeout / Feil-fallback |
| --- | --- | --- | --- | --- |
| `GET /api/avalanche/forecast?regionId=...` | NVE Varsom v6.3.2 (`api01.nve.no`) | **20 min** (`VARSOM_FORECAST_TTL_MS`), nøkkel `region:{regionId}:{fromDate}` (Oslo) | `public, max-age=900, s-maxage=1200, stale-while-revalidate=3600` (kortes ned nær midnatt i `Europe/Oslo`; `no-store` ved `<= 0 s`) | 10 s timeout · Returnerer `STALE` ved oppstrøms feil hvis cache finnes, ellers `502` |
| `GET /api/avalanche/observations?days=...&category=...` | Regobs API v5 (`api.regobs.no/v5/Search`) | **7 min** (`REGOBS_OBSERVATIONS_TTL_MS`), ufiltrert per `days`-vindu (kategoribytte bruker varm cache) | `public, max-age=300, s-maxage=420, stale-while-revalidate=1800` | Returnerer `STALE` ved feil hvis cache finnes, ellers `502` |
| `GET /api/snow/point?lat=...&lon=...&from=...&to=...` | NVE seNorge GTS (`gts.nve.no`) | **6 t** historisk / **15 min** gjeldende | Historisk: `public, max-age=21600, s-maxage=21600, stale-while-revalidate=43200` · Gjeldende: `public, max-age=900, s-maxage=900, stale-while-revalidate=1800` | `404` utenfor NVE-rutenett · `502` ved oppstrøms feil |
| `GET /api/tiles/senorge/[theme]/[date]/[z]/[x]/[y]` | NVE seNorge WMS (`gis3.nve.no`) | **24 t** historisk / **30 min** gjeldende | Historisk: `public, max-age=43200, s-maxage=43200, stale-while-revalidate=86400` · Gjeldende: `public, max-age=900, s-maxage=900, stale-while-revalidate=1800` | Returnerer `STALE` ved feil hvis cache finnes, ellers `502` |
| `GET /api/tiles/nve-runout/[z]/[x]/[y]` | NVE KAST utløp (dynamisk export) | **24 t** (`NVE_RUNOUT_TILE_TTL_MS`) | `public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800` | 10 s timeout · Returnerer `STALE` ved feil hvis cache finnes, ellers `502` |
| `GET /api/weather?lat=...&lon=...` | MET Locationforecast `/complete` (`api.met.no`) | **min 30 min, maks 6 t** (følger MET `Expires`-header i `met.ts`). Kun normalisert payload caches. | `public, max-age=300, stale-while-revalidate=1800` | Returnerer `STALE` ved feil hvis cache finnes, ellers `502` |
| `GET /api/weather/spots` | MET Locationforecast `/complete` (kuraterte turforslag) | Samme per-punkt cache som `/api/weather` | `public, max-age=300, stale-while-revalidate=1800` | Returnerer `200` med delvis feil per sted, `502` kun hvis alle feiler |
| `GET /api/weather` (høydedata) | Kartverket Høydedata | **24 t** (`ELEVATION_CACHE_TTL_MS`), inkl. negativ cache (`null`) | (brukes internt i `/api/weather`) | Fallback til uten høydejustering ved feil |
| `GET /api/stations?bbox=...` | MET Frost (`frost.met.no`) | Kilder: **12 t** · Observasjoner: **10 min** | `public, max-age=120, stale-while-revalidate=600` | `502` ved oppstrøms feil |
| `GET /api/places?q=...` | Kartverket Stedsnavn (`api.kartverket.no/stedsnavn/v1/navn`) | **24 t** (`PLACES_CACHE_TTL_MS`), LRU `maxEntries: 500` | `public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400` (`no-store` ved `STALE`/`FALLBACK`/`PARTIAL`) | Faller tilbake til egne `SOGNDAL_SKI_SPOTS` ved feil |
| `GET /api/vegvesen/cameras` | Statens vegvesen OGC (`ogckart-sn1.atlas.vegvesen.no`) | **5 min** (`VEGVESEN_CACHE_TTL_MS`) | `public, max-age=180, s-maxage=300, stale-while-revalidate=900` | `502` ved oppstrøms feil |
| `GET /api/vegvesen/weather` | Statens vegvesen OGC (`ogckart-sn1.atlas.vegvesen.no`) | **5 min** (`VEGVESEN_CACHE_TTL_MS`) | `public, max-age=180, s-maxage=300, stale-while-revalidate=900` | `502` ved oppstrøms feil |
| `GET /api/cameras/local?bbox=...` | Statisk kuratert liste (`src/config/local-cameras.ts`) | Ingen ekstern cache nødvendig | `public, max-age=300, stale-while-revalidate=1800` | Ingen ekstern avhengighet |
| `GET /api/health` | Ingen (byggmetadata) | Ingen | `no-store` | — |
| `GET /api/auth/me` | Firebase Auth + Postgres | Ingen | `no-store` | `401` / `503` |

Alle feilresponser (`400`, `404`, `502`, `503`) bruker alltid `Cache-Control: no-store`.

## 2. `X-Cache`-verdier

Proxy-ruter setter `X-Cache` for enkel feilsøking:
- `HIT`: ferskt treff i serverens `MemoryCache`
- `MISS`: hentet på nytt fra oppstrøms API
- `STALE`: oppstrøms feilet, tidligere utløpt verdi ble servert i stedet
- `FALLBACK` / `PARTIAL` (`/api/places`): degradert svar med lokale stedsnavn

## 3. Direkte nettleser-unntak (ikke via Cloud Run)

Disse hentes direkte fra brukerens nettleser for å spare Cloud Run-båndbredde og respektere kildenes vilkår:
- **Kartverket WMTS** og **NVE `Bratthet_2024`**: statiske, ferdigcachede kartfliser.
- **Statens vegvesen stillbilder** (`https://kamera.atlas.vegvesen.no/api/images/{cameraId}`): mangler `ETag`/`Last-Modified`, lastes direkte med `referrerPolicy="no-referrer"` og monotont `?cacheBuster=` ved manuell oppdatering.
- **Lokale webkameraer** (`src/config/local-cameras.ts`): lastes direkte med `referrerPolicy="no-referrer"` og automatisk fallback til `"link-only"` ved feil.
- **Skredvarsel og Regobs-observasjoner (kun som reserve)**: `src/lib/direct-fallback.ts` spør Varsom eller Regobs direkte når serverruten feiler, svarer `STALE` eller bruker mer enn 2,5 s (se [Spec 25](specs/25-skredvarsel-reserve-fra-nettleser.md)).
- **Utløpssoner (kun som reserve)**: `src/lib/map/runout-protocol.ts` henter fliser rett fra NVE når `/api/tiles/nve-runout` feiler eller er treg.
- **Regobs-bilder**: `https://`-URL-er lastes direkte i nettleser med `referrerPolicy="no-referrer"`.

## 4. Feillogging i produksjon

Alle `502`-feil fra oppstrøms API-er logges som én-linjers JSON via [`src/lib/log.ts`](../src/lib/log.ts) (`logUpstreamError`), slik at Google Cloud Run viser dem strukturert i `jsonPayload` med `severity: "ERROR"`, `route`, `upstream`, `errorName`, `errorMessage`, `durationMs` og relevant ikke-sensitiv `context` (f.eks. `regionId`, `days`, `theme`).

### Eksempel på Cloud Run-loggsøk

```bash
gcloud logging read \
  'resource.type="cloud_run_revision" AND resource.labels.service_name="playground-sogn" AND jsonPayload.event="upstream_error"' \
  --project="elliptical-habitat-t3zd3" --limit=20 \
  --format="json(timestamp,jsonPayload)" --quiet
```

## 5. Kildehenvisninger i koden

- `src/lib/cache.ts` — felles `MemoryCache` (med valgfri LRU-grense)
- `src/config/avalanche.ts` — Varsom og Regobs TTL
- `src/lib/avalanche/validity.ts` — midnattsforkorting for Varsom `Cache-Control`
- `src/lib/weather/met.ts` og `src/lib/weather/frost.ts` — MET/Frost TTL
- `src/config/places.ts` — Kartverket Stedsnavn TTL og `maxEntries`
- `src/config/vegvesen.ts` — Statens vegvesen TTL
- `src/lib/snow/gts.ts`, `src/lib/snow/wms.ts`, `src/lib/tile-cache.ts` — NVE seNorge og KAST TTL
