# Oppsett av Neon PostgreSQL (PostGIS) og Firebase Auth

Denne guiden viser steg for steg hvordan du oppretter en gratis database på **Neon**, aktiverer **Google Sign-In** i Firebase Auth på eksisterende GCP-prosjekt (`elliptical-habitat-t3zd3`), og kobler begge til **GitHub Actions** og **Cloud Run**.

> **Sikkerhet:** Legg aldri passord, tokens eller connection strings i Git, chat eller plain GitHub Variables. Connection strings lagres kun som **GitHub Actions Repository Secrets**.

---

## Del 1: Opprett gratis Neon-konto og database

Cloud Run-tjenesten kjører i **`europe-west2`** (London). Velg derfor en **europeisk Neon-region** for lav forsinkelse.

1. Gå til [https://neon.tech](https://neon.tech) og klikk **Sign Up** (du kan logge inn med GitHub- eller Google-kontoen din — gratisnivået krever ikke kredittkort).
2. Klikk **Create project** (eller fyll ut veiviseren for første prosjekt):
   - **Project name:** `playground-sogn`
   - **Postgres version:** `16` eller `17` (begge støtter PostGIS)
   - **Cloud provider:** `AWS`
   - **Region:** **`Europe (London) — eu-west-2`** hvis tilgjengelig, ellers **`Europe (Frankfurt) — eu-central-1`**.
3. *(Anbefalt)* Opprett en egen test-branch i tillegg til `main`:
   - Gå til **Branches** → **New Branch** → navn `dev` (forelder `main`).
   - Bruk `main` til produksjon og `dev` til manuell testing.
4. Hent **begge** tilkoblingsstrengene fra **Dashboard → Connect** (pass på at branchen **`main`** er valgt):
   - **Pooled connection** (slå **Connection pooling** **PÅ** — vertsnavnet inneholder `-pooler`):
     - Kopier hele URL-en (behold `?sslmode=require` på slutten).
     - Denne skal inn som GitHub Secret **`DATABASE_URL`**.
   - **Direct connection** (slå **Connection pooling** **AV** — uten `-pooler`):
     - Kopier hele URL-en (behold `?sslmode=require` på slutten).
     - Denne skal inn som GitHub Secret **`DATABASE_URL_DIRECT`** og brukes kun til sikre skjema-migreringer før deploy.

> **Tips:** PostGIS-utvidelsen aktiveres automatisk av den eksisterende migreringen `drizzle/0000_init_postgis_users.sql` (`CREATE EXTENSION IF NOT EXISTS postgis;`) første gang deploy-workflowen kjører `npm run db:migrate`. Du trenger ikke kjøre SQL manuelt.

---

## Del 2: Aktiver Firebase Auth (Google Sign-In)

Appen bruker samme Google Cloud-prosjekt som Cloud Run (**`elliptical-habitat-t3zd3`**). Server-side token-verifisering på Cloud Run bruker **Application Default Credentials** automatisk, så du trenger **ingen** service account-nøkkelfil.

1. Åpne [Firebase Console](https://console.firebase.google.com/?utm_source=antigravity).
2. Klikk **Add project** (eller **Create a project**) og velg det eksisterende Google Cloud-prosjektet **`elliptical-habitat-t3zd3`** fra listen.
   - Du trenger **ikke** slå på Google Analytics.
3. Aktiver Google-innlogging:
   - Gå til **Build → Authentication → Get started**.
   - Under fanen **Sign-in method**, velg **Google**.
   - Slå på bryteren **Enable**, velg en **Project support email** (din Google-epost) og klikk **Save**.
4. Legg til produksjonsdomenet som autorisert domene:
   - Gå til **Authentication → Settings → Authorized domains**.
   - Klikk **Add domain** og legg inn vertsnavnet til Cloud Run-tjenesten din (uten `https://`, f.eks. `playground-sogn-xxxxx-nw.a.run.app`, og eventuelt eget domene hvis du har det).
5. Registrer en Web App for å hente den offentlige web-konfigurasjonen:
   - Gå til **Project settings** (tannhjulet oppe til venstre) → fanen **General**.
   - Under **Your apps**, klikk web-ikonet **`</>`**.
   - Gi appen navnet `playground-sogn-web` og klikk **Register app** (ikke slå på Firebase Hosting).
   - Fra `firebaseConfig`-objektet som vises, noter disse tre verdiene (alle er offentlig web-config):
     - `apiKey` → blir **`FIREBASE_WEB_API_KEY`**
     - `authDomain` → blir **`FIREBASE_WEB_AUTH_DOMAIN`** (typisk `elliptical-habitat-t3zd3.firebaseapp.com`)
     - `projectId` → blir **`FIREBASE_WEB_PROJECT_ID`** (og **`FIREBASE_PROJECT_ID`**)

---

## Del 3: Legg inn Secrets og Variables i GitHub Actions

Gå til repoet på GitHub: **`ekorra/playground_sogn` → Settings → Secrets and variables → Actions**.

### A. Fanen **Secrets** (`Repository secrets`)
| Navn | Verdi |
| --- | --- |
| `DATABASE_URL` | Neon **Pooled** connection string (`-pooler`, med `?sslmode=require`) |
| `DATABASE_URL_DIRECT` | Neon **Direct** connection string (uten `-pooler`, med `?sslmode=require`) |

*(Behold eksisterende secrets som `FROST_CLIENT_ID`, `GCP_WORKLOAD_IDENTITY_PROVIDER` og `GCP_DEPLOY_SERVICE_ACCOUNT` uendret.)*

### B. Fanen **Variables** (`Repository variables`)
| Navn | Verdi |
| --- | --- |
| `FIREBASE_PROJECT_ID` | `elliptical-habitat-t3zd3` (samme som `projectId`) |
| `FIREBASE_WEB_API_KEY` | `apiKey` fra Firebase Web App |
| `FIREBASE_WEB_AUTH_DOMAIN` | `authDomain` fra Firebase Web App (f.eks. `elliptical-habitat-t3zd3.firebaseapp.com`) |
| `FIREBASE_WEB_PROJECT_ID` | `elliptical-habitat-t3zd3` (samme som `projectId`) |

> **Hvorfor ikke `NEXT_PUBLIC_*`?** I Next.js bakes `NEXT_PUBLIC_*` inn i Docker-imaget under bygging. Ved å bruke `FIREBASE_WEB_*` leses verdiene på serveren i runtime (`src/app/page.tsx`) rett fra Cloud Run `env_vars`, så samme Docker-image fungerer overalt og du slipper å bygge på nytt for config-endringer.

---

## Del 4: Kjør deploy og verifiser

1. Når Secrets og Variables er lagt inn, kan du trigge en ny deploy (f.eks. **Actions → Deploy to Cloud Run → Run workflow** på `main`, eller ved neste merge til `main`).
2. I workflow-loggen skal du se:
   - Steget **Run database migrations** kjører `npm run db:migrate` og fullfører (`postgis` + `users`).
   - Steget **Verify live production endpoints** viser `db=true auth=true` for `/api/health`.
3. Åpne produksjons-URL-en:
   - **Uten `?labs=konto`:** Innloggingsknappen er skjult for vanlige brukere (ingen ekstra kall mot Firebase eller Neon).
   - **Med `?labs=konto`** (f.eks. `https://<din-app-url>/?labs=konto`):
     - Knappen **Logg inn** vises nederst i venstremenyen (PC) og øverst til høyre (mobil).
     - Klikk **Logg inn** → **Logg inn med Google**.
     - Bekreft at kortet viser merket **Under testing** og teksten **Synkronisert med database**.
     - Test eventuelt **Slett lagrede data** → **Bekreft sletting** for å verifisere at `DELETE /api/account` fungerer.
4. For å slå av konto-knappen igjen i nettleseren din, åpne `https://<din-app-url>/?labs=-konto`.

---

## Feilsøking
- **`database_unavailable` i `/api/auth/me` eller `/api/account`:** Sjekk at `DATABASE_URL` er pooled Neon-URL med `?sslmode=require`, og sjekk Cloud Run-loggene for `jsonPayload.event="upstream_error"` og `upstream="postgres"`.
- **Migreringssteg feiler:** Kontroller at `DATABASE_URL_DIRECT` er direct-URL (uten `-pooler`) og peker på riktig branch (`main`).
- **`Kunne ikke logge inn med Google`:** Kontroller at Cloud Run-domenet ligger under **Firebase Authentication → Settings → Authorized domains**, og at **Google** er aktivert under **Sign-in method**.
- **Innloggingsknappen dukker ikke opp med `?labs=konto`:** Sjekk `GET /api/health` — `authConfigured` og `databaseConfigured` skal være `true`, og alle tre `FIREBASE_WEB_*`-variablene må være satt i GitHub Variables før deploy.
