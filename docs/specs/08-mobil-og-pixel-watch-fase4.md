# Spec 08: Mobilapp og Pixel Watch tracking (Fase 4)

**Status:** Planned (ikke påbegynt i v1)  
**Fase:** 4  
**Backlog:** `task-009`

## Mål
Utvide løsningen med mobilapp og **Pixel Watch (Wear OS)** som tracker bevegelse (GPS-spor, høyde, fart, tid) og viser live posisjon på kartet sammen med bratthet, utløpssoner og skredvarsel.

## Planlagt arkitektur
- **Gjenbruke Next.js REST/JSON-API-et**, **Firebase Auth** og **Neon PostGIS** fra fase 1–2.
- Mellomtrinn: gjør webappen til en **PWA** (installerbar på mobil, `Geolocation API`) for rask testing før native app.
- Native Wear OS / Android (Kotlin + Jetpack Compose) med offline-buffering av GPS-punkter når det er dårlig mobildekning i fjellet.
- Lagring av spor som `LineStringZ` / tidsserie-punkter i PostGIS med eksport til **GPX**.

## Akseptansekriterier (når oppgaven startes)
- [ ] Dokumenterte API-kontrakter (OpenAPI) for `POST /api/tracks` og `GET /api/tracks`.
- [ ] Offline-kø og idempotent opplasting av GPS-punkter.
- [ ] Visning av egne spor og posisjon på MapLibre-kartet.
