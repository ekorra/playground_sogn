# Spec 05: Sogndal Skisenter og lokale webkameraer

**Status:** Draft / Ready for refinement  
**Fase:** 1 (MVP)  
**Backlog:** `task-006`

## Mål
Samle lokale webkameraer rundt Sogndal (f.eks. **Sogndal Skisenter / Hodlekve**, **Rindabotn**, og andre relevante fjell-/bygdekameraer) i samme kartvisning som vegkameraene.

## Avklaringer før implementasjon
- Verifiser **bruksvilkår / rettigheter** for hvert lokalt kamera før embedding eller proxy-caching.
- Dersom et kamera ikke tillater direkte embedding/hotlinking, skal det lenkes ut pent til kildesiden i stedet for å proxye uautorisert.

## Datamodell
Felles `CameraSource`-interface delt med Spec 04 (`vegvesen` | `local`):
- `id`, `name`, `provider`, `lat`, `lon`, `elevationM`, `imageUrl`, `pageUrl`, `updatedAt`, `attribution`, `embedAllowed`.

## Akseptansekriterier
- [ ] Konfigurasjonsfil for lokale kameraer med eksplisitt kilde- og attribusjonsfelt.
- [ ] Visning i felles kamerapunkt-lag og kameramodal, tydelig merket med kilde.
- [ ] Enhetstester for konfigurasjonsvalidering og fallback-lenke når `embedAllowed: false`.
