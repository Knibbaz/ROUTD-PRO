# Website van ROUTD

Statische pagina's (Astro), los van de app. Geen onderdeel van de npm-workspaces.

```bash
cd site
npm ci
npm run dev
npm run stop   # de ontwikkelserver stoppen
```

Instellingen, bij het bouwen: `PUBLIC_DEMO_URL` (standaard `https://demo.routd.online`),
`PUBLIC_APP_URL` (standaard `/login`) en `PUBLIC_CONTACT_EMAIL` en `PUBLIC_CONTACT_NAME` (leeg = niet getoond). Zonder e-mailadres
is er geen aanvraagformulier. Het formulier verstuurt zelf niets: het opent de e-mail van de
bezoeker. Een foto in `public/contact.jpg` verschijnt bij de naam.

```bash
docker build -t routd-site --build-arg PUBLIC_CONTACT_EMAIL=info@routd.online --build-arg PUBLIC_CONTACT_NAME="Voornaam" .
```

## Naast de app op routd.online

Stuur in de reverse proxy deze paden naar de site en al het andere naar de app:
`/pro`, `/site-assets/`, `/logo.svg`, `/logo-white.svg` en `/icon.svg`.

De homepage op `/` staat klaar maar
kan daar nog niet: de geïnstalleerde app start op `/`.
