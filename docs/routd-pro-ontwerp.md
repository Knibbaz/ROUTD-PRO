# ROUTD Pro: ontwerpvoorstel

**Status:** voorstel, wacht op akkoord · **Basis:** TREK 5.3.1 (`3b5ff5b82`) · 2 januari 2027
**Doel:** demo op de Vakantiebeurs vanaf 7 januari 2027

## Wat ik van je nodig heb

1. **Akkoord** op datamodel en rechten (§3) en op de core-wijzigingen (§3.5).
2. **De planning van een bureaureis is gedeeld.** De klant past daar plekken, tijden en
   boekingen aan, maar voegt geen dagnotities, chat, bestanden of reisfoto's toe; die horen
   in het eigen dagboek. Vrije tekstvelden in de planning (bijv. een notitie bij een plek)
   ziet het bureau wel, met een melding erbij. Akkoord?
3. **Waar draait de beurs-demo, en wie rolt uit?** Mijn advies: een aparte, lege
   installatie. Op de bestaande routd.online komen demo-accounts bij bestaande gebruikers in
   dezelfde database, en staat MCP aan (dan moeten de privacyregels daar ook gelden).
4. **SMTP** (server en afzender) voor de welkomstmail. Zonder werkt de aanvraag op de
   landingspagina niet.
5. **Logo en kleurcode.** Heb je die niet, dan maak ik een eenvoudig woordmerk.

---

## 1. Gebruikers, rollen, tripleden en rechten in de core

- **Gebruiker:** instantierol `admin` of `user`. Daarnaast *gasten* (`is_guest`): alleen een
  naam, kunnen niet inloggen.
- **Sessie:** cookie `trek_session` (JWT met een rij in `user_sessions`, dus in te trekken).
- **Trip:** één eigenaar (`trips.user_id`) plus leden (`trip_members`, zonder rol per lid).
  Toegang = eigenaar of lid, anders 404 (`TripAccessGuard`).
- **Rechten:** per actie een niveau (eigenaar, lid, admin, iedereen). De instelling geldt
  voor de hele installatie, niet per trip of persoon.
  - Standaard alleen de eigenaar: trip wijzigen, archiveren en verwijderen, leden beheren,
    deellink, dagboek koppelen.
  - Standaard ook leden: plekken, dagen, boekingen, budget, paklijst, chat en notities,
    bestanden.
- **Inhoud heeft meestal geen auteur.** Dagnotities, plekken, boekingen, verblijven, budget
  en todo's zien alle leden, en de database weet niet wie ze maakte. Uitzonderingen:
  paklijstitems kunnen privé zijn en reisfoto's hebben een `shared`-vlag (standaard aan).
- **Geen organisaties.** Erger: `GET /api/auth/users` geeft elke ingelogde gebruiker de naam
  en avatar van **alle** andere accounts (de ledenkiezer). Met meerdere bureaus op één
  installatie moet dat dicht.
- **Aanhaakpunten:** `server/src/nest/managed/managed-ext.module.ts` en
  `client/src/managed/index.tsx` houdt upstream bewust leeg, voor extra schermen en
  endpoints.
- **Plugins kunnen dit niet.** Ze draaien in een sandbox en kunnen geen accounts maken,
  niemand inloggen, de app niet herbranden en geen core-request weigeren. Daarom eigen
  modules.

## 2. Dagboek (Journey) en delen

- Een dagboek heeft één eigenaar en optioneel bijdragers (bewerker of lezer). Je kunt er
  trips aan toevoegen; daaruit ontstaan voorzetjes per plek.
- **Lid zijn van een trip geeft geen toegang tot iemands dagboek.** Anderen komen er alleen
  in als bijdrager, of als de eigenaar het dagboek aan een trip koppelt en daarbij tripleden
  aanwijst.
- Het veld `visibility` van een verhaal is afgeschreven en niets leest het
  (`shared/src/journey/journey.schema.ts`). Wie een dagboek kan openen, ziet alle verhalen.
  **Delen per verhaal bestaat dus niet**; dat bouwen we zelf.
- Openbaar delen: de eigenaar van een dagboek kan een publieke link maken (wachtwoord,
  vervaldatum, onderdelen kiezen). Een trip heeft een aparte deellink voor de planning
  (kaart en dagen, boekingen, paklijst, budget, chat; "alleen reis en verblijf"; zonder
  foto's).

Gevolg: dat een bureau klantverhalen niet ziet, is al de standaard. Het werk zit in bewust
delen, intrekken en het dichtzetten van omwegen.

## 3. Voorstel: reisbureaus

### 3.1 Datamodel

Nieuwe tabellen met prefix `routd_`, in dezelfde database, met verwijzingen naar `users` en
`trips`:

| Tabel | Inhoud |
|---|---|
| `routd_agencies` | naam, logo, kleur, contactgegevens, noodnummer, demo ja/nee |
| `routd_agency_members` | bureau, gebruiker, rol `owner` of `advisor` |
| `routd_clients` | bureau, klant (gebruiker), toegevoegd door, notitie |
| `routd_agency_trips` | trip, bureau, klant, status `offerte` of `geboekt` (onderweg en afgerond volgen uit de datums) |
| `routd_shares` | klant, bureau, soort (trip, dagboek, verhaal), doel, gedeeld op, ingetrokken op |
| `routd_access_log` | adviseur, klant, wat geopend, wanneer |
| `routd_demo_accounts`, `routd_demo_events` | zie §4 |

ROUTD maakt en migreert deze tabellen zelf (`server/src/routd/db/`), niet via de
core-migraties. Core-migraties zouden gegenereerde upstream-bestanden wijzigen (entities,
types, Postgres-baseline), met conflicten bij elke sync. De tabellen zitten zo wel in de
back-ups en worden opgeruimd als een gebruiker of trip verdwijnt. Nadeel: de upstream-tool
om naar Postgres te verhuizen weigert een database met extra tabellen; wij draaien op SQLite.

### 3.2 Toegang via gewone tripleden

Er komt geen tweede toegangssysteem naast de core.

- **Bureaureis:** de adviseur maakt de trip (eigenaar); alle adviseurs van het bureau en de
  klant zijn lid. Bestaande API, live synchronisatie en offline werken meteen.
- **Eigen reis van de klant:** geen adviseur is lid, dus de core geeft al 404.
- **Klant deelt een eigen reis:** de adviseurs worden lid, **alleen lezen** (ROUTD weigert
  hun wijzigingen). Intrekken verwijdert het lidmaatschap; de core verbreekt dan ook open
  verbindingen.
- **Dagboek van de klant:** adviseurs worden nooit bijdrager of koppelingslid (ROUTD weigert
  dat). Een verhaal of dagboek delen kan alleen via ROUTD. De adviseur leest via een eigen
  ROUTD-endpoint dat uitsluitend gedeelde items teruggeeft, alleen-lezen.
- De klant heeft een scherm "Gedeeld met <bureau>" met alles wat gedeeld is en een knop
  Intrekken.

### 3.3 Rechten

| | Adviseur | Klant |
|---|---|---|
| Planning van een bureaureis | lezen en bewerken | lezen en bewerken |
| Dagnotities, chat, bestanden, reisfoto's op een bureaureis | ja | nee, die horen in het dagboek |
| Eigen reis van de klant | nee, tenzij gedeeld (dan alleen lezen) | eigenaar |
| Dagboek van de klant | alleen gedeelde verhalen, alleen lezen | eigenaar |
| Gedeelde klantreis kopiëren of openbaar delen | nee | ja |
| Andere gebruikers zien | alleen eigen bureau | alleen eigen reisgenoten en adviseurs |

Een ander bureau krijgt niets: het is geen lid, dus 404.

### 3.4 Handhaving, audit en tests

- Eén globale interceptor, geregistreerd door de ROUTD-module (geen extra core-wijziging),
  controleert elk request van bureau- en klantaccounts: weigert de verboden combinaties,
  filtert de gebruikerslijst en schrijft het auditlog.
- Instellingen op de demo-installatie: MCP uit (standaard), geen plugins, registratie uit,
  Vacay en Collections uit (die tonen ook andere gebruikers).
- **Audit:** elke keer dat een adviseur een klantreis of gedeeld verhaal opent. Requests
  binnen één minuut tellen als één keer.
- **Tests:** een adviseur krijgt via de API geen niet-gedeelde eigen reizen, verhalen,
  foto's of bestanden van een klant, ook niet na intrekken; een klant kan geen notitie op
  een bureaureis zetten; een ander bureau krijgt niets; de gebruikerslijst toont alleen het
  eigen bureau.
- **Grenzen:** na intrekken kan op het toestel van een adviseur tot de volgende
  synchronisatie nog een offline kopie staan. Jij als installatiebeheerder kunt technisch
  alles zien (database en back-ups).

### 3.5 Core-bestanden die ik moet aanraken

| Bestand | Wijziging | Taak | Conflictrisico |
|---|---|---|---|
| `server/src/nest/managed/managed-ext.module.ts` | ROUTD-module en publieke routes aanhaken | 2–5 | laag, bedoeld als aanhaakpunt |
| `client/src/managed/index.tsx` | ROUTD-schermen, menu en admin-tab aanhaken | 3–5 | laag, idem |
| `shared/src/index.ts` | ROUTD-contracten exporteren (1 regel) | 3–5 | laag |
| `client/vite.config.js` | naam, kleur, titel en logo's uit `client/src/routd/brand/` bij de build; `/pro` buiten de service worker | 1, 2 | middel |
| `client/src/i18n/TranslationContext.tsx` | "TREK" in getoonde teksten vervangen door "ROUTD Pro" | 1 | laag |
| `server/src/nest/notifications/mailer/mailer.service.ts` en `email-logo.ts` | naam en logo in e-mails | 1 | laag |
| `client/src/components/Settings/AboutTab.tsx` en `client/src/mobile/screens/settings/MSettingsAbout.tsx` | "Gebaseerd op TREK (AGPL-3.0)" met link naar onze broncode, TREK-communitylinks weg | 1 | middel |
| `client/src/pages/sharedTrip/SharedChrome.tsx` | huisstijl van het bureau op de deelpagina | 4 | middel |
| `client/src/App.tsx` (optioneel) | klant start op de eigen reisweergave in plaats van het dashboard | 4 | middel |

De rest is nieuwe code in `server/src/routd/`, `client/src/routd/` en `shared/src/routd/`.
Die mappen staan binnen de bestaande packages, zodat ze vanzelf meegebouwd worden. Elk
aangepast core-bestand komt in `ROUTD_PATCHES.md`.

## 4. Landingspagina, demo-accounts en klantweergave

### Landingspagina `/pro`

- Statische HTML van de ROUTD-module, zonder JavaScript, Nederlands, mobiel eerst.
- Kop, één zin, twee screenshots, drie voordelen, formulier (naam, reisbureau, e-mail,
  telefoon optioneel) met korte privacytekst.
- Tegen misbruik: limiet per IP en een verborgen invulveld, geen externe captcha.
- Een aanvraag maakt een demo-account (herkomst "landingspagina") en mailt de inloglink.

### Demo-accounts

- In bulk uit CSV (standnummer, bureau, contactpersoon, notitie) via een admin-tab "Demo's".
- Elk account: eigen bureau, één adviseur, drie fictieve klanten met een reis, waaronder
  "10 dagen Toscane & Cinque Terre".
- Inloglink `…/pro/d#<sleutel>` als QR (PNG, SVG, printbaar kaartje). Het deel na `#` komt
  niet in serverlogs. De sleutel staat versleuteld opgeslagen, zodat je opnieuw kunt printen.
- 30 dagen geldig (instelbaar). Verlengen, resetten, of omzetten naar een echt account
  (eigen e-mail en wachtwoord; QR vervalt, demogegevens verdwijnen).
- Overzicht: herkomst, status (niet geopend, geopend, actief = op een latere dag
  teruggekomen), laatste activiteit, notitie, CSV-export.
- Meting alleen in eigen tabellen: eerste keer geopend, aantal sessies, bekeken onderdelen.
- Alleen in een demo-omgeving kan de adviseur met één tik als demo-klant kijken (nodig voor
  stap 4 van het demoscenario).
- Bewaartermijn (voorstel): aanvraag- en demogegevens 60 dagen na verlopen verwijderen.

### Schermen

- **Klantweergave** `/reis/:tripId`: eigen mobiele pagina in de huisstijl van het bureau met
  dagen, kaart, boekingen, verblijven, noodnummer, "Powered by ROUTD Pro" en de
  TREK/AGPL-vermelding. Bewaart de reis op het toestel voor offline gebruik.
- **Beheer** `/bureau`: klanten en reizen met status, zoeken en filteren, reis aanmaken,
  klant uitnodigen, huisstijl instellen.

## 5. Bevindingen voor de andere taken

- **Nederlands:** TREK heeft al een volledige `nl`-vertaling (CI dwingt volledigheid af).
  Taak 6 is dus: onze eigen schermen in het Nederlands en een kwaliteitscontrole. Een
  overlay is niet nodig.
- **"TREK" in de UI** staat in honderden vertaalteksten (alleen de helpteksten al ruim 250
  regels). Daarom vervangen bij het tonen in plaats van tekst voor tekst.
- **Plekken zoeken en routes** lopen standaard via gehoste diensten van TREK
  (`places.liketrek.com` e.a.) met een dagtegoed per installatie. Voor de beurs en voor
  commercieel gebruik is een eigen Google-sleutel te overwegen. Ik test dit bij P2, of
  eerder als je dat wilt.

## 6. Volgorde

Eén branch en één PR per taak. Elke branch bouwt voort op de vorige, dus merge in deze
volgorde.

1. Dit ontwerp.
2. Seed-script voor de demoreis (staat los in je opdracht; raakt geen core, kan al vóór je
   akkoord).
3. Branding (taak 1).
4. Datamodel, rechten en tests (taak 5).
5. Beheerscherm en klantweergave (taak 4).
6. Demo-accounts, QR-kaartjes en overzicht (taak 3).
7. Landingspagina (taak 2).
8. Nederlands (taak 6).
9. Mobiel en offline (taak 7).

Als het krap wordt voor 7 januari, laat ik in deze volgorde vallen: P2; huisstijl op de
deelpagina; omzetten naar een echt account; het automatische formulier op de landingspagina
(die accounts maak je dan met de CSV-upload).
