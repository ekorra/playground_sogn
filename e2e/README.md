# Beskyttet E2E-testområde (`e2e/`)

> **VIKTIG:** Denne mappen er et **beskyttet område**. Ingen AI-agent eller automatisert prosess har lov til å opprette, endre eller slette filer her uten **eksplisitt tillatelse fra brukeren**.

## Formål
Ende-til-ende-tester (Playwright) som verifiserer hele brukerflyten i **Playground Sogn** mot en kjørende app (lokalt eller i staging/preview-miljø).

## Kjøring
```bash
npx playwright install chromium
npm run test:e2e
```
