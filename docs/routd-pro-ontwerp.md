# ROUTD voor reisbureaus: ontwerp

**Status:** §1 t/m §6 akkoord (2 januari 2027); §7 is een voorstel en wacht op akkoord · **Basis:** TREK 5.3.1 (`3b5ff5b82`)
**Doel:** demo op de vakdag van de Vakantiebeurs, donderdag 7 januari 2027 (deuren 10.00 uur, programma 14.00-20.00)

## Besluiten (2 januari 2027)

1. **Akkoord** op datamodel, rechten en core-wijzigingen (§3).
2. **De planning van een bureaureis is gedeeld.** Nieuw daarbij: het bureau kan onderdelen
   aan- en uitzetten, zie §7.1.
3. **Beurs-demo** op `demo.routd.online`, los van de bestaande server. Uitrollen doe jij.
4. **SMTP** via Lettermint. De sleutel komt in de `.env` van de demoserver, nooit in deze
   (publieke) repo.
5. **Logo:** het woord ROUTD; het pin-icoon is alleen voor de web-app. Kleuren petrol
   `#0F766E` en amber `#F59E0B` (`client/src/routd/brand/`).
6. **Gebruikerslijst dichtzetten** gaat in een eigen, algemene PR, zodat hij ook naar
   upstream kan.
7. **Naam:** het product heet **ROUTD**. "ROUTD Pro" is de abonnementsvorm, niet de naam.
8. **Prijs:** per bureau. Heel 2027 gratis, vanaf 2028 ongeveer €9,99 per maand. Geen btw
   (KOR). Prijswijziging mag altijd, met 2 maanden aankondiging (§7.6).
9. **Polarsteps-import** doen we niet: te veel handwerk voor de reiziger.
10. **Geen "Gebaseerd op TREK"** in de app. De link naar onze broncode en de licentie
    (AGPL-3.0) blijft wel staan.
11. **Upstream:** wat geschikt is voor upstream wordt gemarkeerd (§8).
12. **Open:** welke zoek- en routedienst, te beslissen vóór betalende klanten (§9).

Het lettertype van het logo, Poppins, is al het hoofdlettertype van de app. De homepage en
`/pro` gebruiken het ook, zelf gehost en niet via Google Fonts.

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
  installatie moet dat dicht (aparte PR, geschikt voor upstream).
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
- **Klant deelt een eigen reis:** de adviseurs worden **geen** lid. Ze lezen de reis via een
  ROUTD-endpoint dat alleen de planning teruggeeft (dagen, plekken, verblijven, boekingen;
  geen notities, bestanden, boekingsnummers of prijzen). Intrekken werkt meteen. *Gewijzigd
  bij het bouwen (2 januari):* als lid zouden ze dagnotities, chat en bestanden van de klant
  live binnenkrijgen.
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
- Instellingen op de demo-installatie: geen plugins, registratie uit, Vacay en Collections
  uit (die tonen ook andere gebruikers).
- De atlas-vergelijking toont bezochte landen, ook uit privéreizen. Adviseur en klant zien
  elkaar daar niet.
- De regels herkennen core-routes aan hun naam. Een test vergelijkt die namen met de echte
  routes, zodat een sync met upstream geen regel ongemerkt uitschakelt.
- Meldingen aan reizigers zijn er in het Nederlands en Engels
  (`server/src/routd/i18n/routd-texts.ts`); schermen voor adviseurs alleen in het Nederlands.
- **MCP** loopt anders langs deze regels en het auditlog. Wil je een MCP-sleutel voor de
  demo, dan laat ROUTD MCP alleen toe voor jouw beheeraccount.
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
| `client/src/i18n/TranslationContext.tsx` | "TREK" in getoonde teksten vervangen door "ROUTD" | 1 | laag |
| `server/src/nest/notifications/mailer/mailer.service.ts` en `email-logo.ts` | naam en logo in e-mails | 1 | laag |
| `client/src/components/Settings/AboutTab.tsx` en `client/src/mobile/screens/settings/MSettingsAbout.tsx` | "Broncode (AGPL-3.0)" met link naar onze repo, TREK-vermelding en communitylinks weg | 1 | middel |
| `client/src/pages/sharedTrip/SharedChrome.tsx` | huisstijl van het bureau op de deelpagina | 4 | middel |
| `client/src/App.tsx` (optioneel) | klant start op de eigen reisweergave in plaats van het dashboard | 4 | middel |

De rest is nieuwe code in `server/src/routd/`, `client/src/routd/` en `shared/src/routd/`.
Die mappen staan binnen de bestaande packages, zodat ze vanzelf meegebouwd worden. Elk
aangepast core-bestand komt in `ROUTD_PATCHES.md`.

## 4. Landingspagina, demo-accounts en klantweergave

### Landingspagina `/pro`

- Gebouwd met Astro, net als de homepage (§7.6): statische pagina, Nederlands, mobiel eerst.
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
  dagen, kaart, boekingen, verblijven, noodnummer, "Powered by ROUTD" en een link naar de broncode. Bewaart de reis op het toestel voor offline gebruik.
- **Beheer** `/bureau`: klanten en reizen met status, zoeken en filteren, reis aanmaken,
  klant uitnodigen, huisstijl instellen.

## 5. Bevindingen voor de andere taken

- **Nederlands:** TREK heeft al een volledige `nl`-vertaling (CI dwingt volledigheid af).
  Taak 6 is dus: onze eigen schermen in het Nederlands en een kwaliteitscontrole. Een
  overlay is niet nodig.
- **"TREK" in de UI** staat in honderden vertaalteksten. Daarom vervangen bij het tonen in
  plaats van tekst voor tekst (§7.7).
- **Plekken zoeken en routes** lopen standaard via gehoste diensten van TREK (§7.8). Ik test
  dit bij P2, of eerder als je dat wilt.

## 6. Volgorde

Eén branch en één PR per taak. Elke branch bouwt voort op de vorige, dus merge in deze
volgorde.

**Voor de beurs (vanaf 7 januari):**

1. Dit ontwerp.
2. Seed-script voor de demoreis.
3. Gebruikerslijst dichtzetten (nodig zodra meerdere bureaus op één installatie zitten).
4. Datamodel, rechten en tests (taak 5).
5. Beheerscherm en klantweergave (taak 4).
6. Demo-accounts, QR-kaartjes en overzicht (taak 3).
7. Branding (taak 1); het logo ligt er al.
8. Landingspagina `/pro` (taak 2).
9. Nederlands (taak 6), mobiel en offline (taak 7).

**Na de beurs:** §7.1, §7.2, §7.4, §7.5, §7.6 (homepage en abonnement), §7.8 en P2.

Als het krap wordt voor 7 januari, laat ik in deze volgorde vallen: P2; huisstijl op de
deelpagina; omzetten naar een echt account; het automatische formulier op de landingspagina
(die accounts maak je dan met de CSV-upload).

## 7. Nieuwe wensen (voorstel)

### 7.1 Onderdelen aan en uit

- **Drie lagen:** platformbeheerder (ROUTD) per bureau, het bureau als standaard voor zijn
  reizen, en per reis. Een lagere laag kan nooit aanzetten wat een hogere uitzet. Later kan
  de bovenste laag aan het abonnement hangen.
- Onderdelen: boekingen, budget, paklijst, bestanden, chat en polls, todo's en dagboek. De
  planning zelf blijft altijd aan.
- Het bureau kiest een standaard voor al zijn reizen en kan per reis afwijken. Twee
  schakelaars per onderdeel: **klant ziet** en **bureau ziet**.
- **Harde grens:** "bureau ziet" kan alleen beperken. Wat de klant zelf maakt (verhalen,
  foto's, notities) ziet het bureau nooit zonder dat de klant het deelt, wat er ook staat.
  Dat is de AVG-eis uit taak 5.
- Handhaving op de server. "Uit voor iedereen" is eenvoudig. "Alleen voor het bureau
  verbergen" moet ook in de live synchronisatie, de offline kopie en exports dicht, want die
  sturen nu alles aan alle leden. Dat is meer werk en vraagt extra core-wijzigingen.
- Tabbladen verbergen vraagt een kleine core-wijziging
  (`client/src/pages/tripPlanner/useTripPlanner.ts`).

**Delen en kopiëren** (aan of uit, zelfde drie lagen). Vandaag kan alleen de eigenaar (bij
een bureaureis de adviseur) een deellink of uitnodigingslink maken en leden beheren. Maar
ieder lid, dus ook de klant, kan de hele reis **kopiëren** naar een eigen reis en die dan
zelf delen, en hem exporteren (agenda, GPX, KML, PDF).

- Uit: de server weigert kopiëren en de agenda-, GPX- en KML-export voor die reis. Dat kan
  in de ROUTD-interceptor, zonder core-wijziging.
- De knoppen verbergen, ook die voor de PDF (die wordt op het toestel gemaakt), vraagt
  kleine core-wijzigingen.
- Overtypen en schermafbeeldingen zijn niet te voorkomen. Het doel is dat het niet te
  makkelijk is.

### 7.2 Offertes en standaardreizen

- Bij een offerte is de klant nog **geen lid** van de reis. Hij of zij krijgt een aparte
  offerteweergave die alleen teruggeeft wat het bureau vrijgeeft, zodat verborgen delen ook
  niet via de API op te halen zijn.
- Het bureau kiest per offerte: de hele reis, de eerste X dagen of losse dagen.
- **Hotels staan in een offerte standaard verhuld** ("4-sterrenhotel in Florence"), anders
  boekt de klant de reis zelf na. Ook adres, kaartpunt (alleen de plaats), website, telefoon
  en foto's blijven weg, want die verraden het hotel net zo goed. Na akkoord is alles
  zichtbaar.
- **Prijsweergave**, te kiezen per offerte: alleen het totaal, of uitgesplitst naar vluchten,
  dagen, activiteiten en hotels (elk apart aan of uit). Voorstel: het totaal staat er altijd
  bij. Consumentenregels verlangen volgens mij een prijs inclusief alle onvermijdbare kosten;
  laten controleren.
- Boekingsgegevens blijven altijd verborgen.
- **Varianten:** twee of drie reizen in één voorstel; de klant kiest en tikt op "Akkoord".
  Daarna wordt de klant lid en ziet alles.
- **Standaardreizen:** een bibliotheek per bureau. Iedere medewerker van het bureau ziet
  en gebruikt dezelfde standaardreizen met het eigen account. "Kopieer voor klant"
  gebruikt de reiskopie die de core al heeft. Het bureau stelt in wie mag bewerken: alle
  medewerkers (standaard) of alleen de beheerder.

### 7.3 Medewerkers van een bureau

- Iedere medewerker heeft een **eigen account**. Geen gedeelde bureaulogin: dan is niet te
  zien wie wat opende, en bij vertrek moet het wachtwoord rond.
- Het bureau is de groep. Bij een bureaureis worden alle medewerkers automatisch lid; een
  nieuwe collega krijgt alle reizen, wie vertrekt verliest alles.
- Optie per klant: alleen de toegewezen adviseur(s).
- Iedere reiziger heeft een eigen klantaccount; reisgenoten worden extra leden.

### 7.4 Journey en Polarsteps

- Journey bestaat en staat standaard aan: verhalen met foto's, kaart, GPX-sporen, verhalen
  maken uit foto's, openbare link met wachtwoord, vervaldatum, reacties en volgen per
  e-mail, en een fotoboek.
- Verschil met Polarsteps: Journey houdt niet zelf op de achtergrond je route bij; een
  webapp kan dat niet. Wie dat wil, kan een eigen Dawarich-server koppelen.
- **Later:** zelf de route bijhouden (vraagt een echte app), om met Polarsteps te
  concurreren.
- **Later:** een bureau toont echte klantverhalen. Delen met het bureau is daarvoor niet
  genoeg: publiceren vraagt aparte toestemming van de klant, per verhaal en intrekbaar.
- Geen Polarsteps-import.

### 7.5 Openbaar delen en privacy

- Nu toont een deellink van een reis ook de verblijven met naam, adres en data (de
  reserveringscode niet). Daar komt een waarschuwing bij: wie de link heeft, ziet waar je
  wanneer bent en dus ook wanneer je niet thuis bent.
- **Volgen met vertraging:** een tweede link die alleen toont wat minstens 12 uur
  (instelbaar, tijd op de bestemming) geleden gebeurde. Geen komende dagen, geen verblijven
  of boekingen, geen huidige locatie, foto's zonder locatiegegevens. Op de server
  afgedwongen. Kandidaat voor upstream.

### 7.6 Homepage, aanmelden en abonnement

- **Homepage** op `routd.online` met Astro, in een eigen map (`site/`). De webserver geeft
  `/` aan de homepage en de rest aan de app. Eén core-wijziging (`client/vite.config.js`):
  de service worker van de app mag `/` niet overnemen.
- **Aanmelden** met e-mail en een inloglink, zonder wachtwoord; eventueel "Inloggen met
  Google" via de OIDC-ondersteuning van de core. Kan pas open als de gebruikerslijst dicht is.
- **Abonnement** (ROUTD Pro): bijvoorbeeld via Mollie (eerste keer iDEAL, daarna incasso). Bij ongeveer
  €0,35 kosten per incasso blijft van €1 per maand (incl. btw) circa €0,48 over, van €12 per
  jaar circa €9,57. Advies: jaarbetaling als standaard.
- **Prijs per bureau:** heel 2027 gratis, vanaf 2028 ongeveer €9,99 per maand, vooraf
  aangekondigd. In 2027 is er geen betaalkoppeling of facturatie nodig.
- **Btw:** ROUTD valt onder de kleineondernemersregeling (KOR), dus er komt geen btw bij.
  De KOR vervalt boven €20.000 omzet per jaar (bij €9,99 zo'n 167 bureaus).
- **Prijswijzigingen:** ROUTD mag de prijs aanpassen met minstens 2 maanden aankondiging,
  zodat een bureau kan opzeggen. Bij vooruitbetaling gaat de nieuwe prijs in bij de volgende
  verlenging. Dit hoort in de algemene voorwaarden.

### 7.7 Van TREK naar ROUTD

- TREK's `TRADEMARKS.md` **verplicht** een aangepaste fork tot een eigen naam en verbiedt
  het TREK-logo. "Gebaseerd op TREK" mag, maar hoeft niet: we tonen het niet. De AGPL eist wel
  dat gebruikers bij onze broncode kunnen, dus die link blijft.
- Vervangen bij het tonen (vertalingen), plus logo's, iconen, manifest, titel, e-mails en
  een ronde langs vaste teksten in de code.
- Interne namen (pakketten, omgevingsvariabelen, cookie) blijven, anders botst elke
  upstream-sync.
- Namen van TREK's eigen diensten ("TREK API", het label "TREK" bij zoekresultaten) worden
  niet "ROUTD": die diensten zijn niet van ons. Of ze blijven staan, of de dienst gaat uit.

### 7.8 Plekken zoeken en routes

De app heeft zelf geen plekkendatabase of routeberekening, maar vraagt het aan diensten.
Standaard zijn dat die van het TREK-project (`places.`, `photon.` en `valhalla.liketrek.com`):
gratis, zonder sleutel, met een dagtegoed en zonder gegarandeerde beschikbaarheid.

| Vervangen door | Instelling |
|---|---|
| Zoeken met Google Places (betaald per gebruik) | `PLACES_API_KEY` en in het beheer "Alleen met Google zoeken" |
| Zoeken met openbare OpenStreetMap-servers (niet voor zwaar gebruik) | `TREK_PLACES_ENABLED=false`, `TREK_SERVICES=off` |
| Zoeken met eigen servers | `TREK_PLACES_URL`, `NOMINATIM_URL` |
| Routes | een andere routedienst in het beheer, of een eigen Valhalla via `TREK_VALHALLA_URL` |

Advies: voor de beurs zo laten; vóór betalende klanten kiezen.

**Diensten van TREK die de app nu gebruikt**

| Dienst | Waarvoor | Uitzetten | Gevolg |
|---|---|---|---|
| `places.liketrek.com` | plekken zoeken | `TREK_PLACES_ENABLED=false` | zoeken via OpenStreetMap of Google |
| `photon.liketrek.com` | adressen zoeken | `TREK_SERVICES=off` | zoeken via Nominatim |
| `valhalla.liketrek.com` | routes en hoogte | andere routedienst in het beheer, of `TREK_VALHALLA_URL` | `TREK_SERVICES=off` alleen zet dit niet uit |
| `push.liketrek.com` (wallet) | Apple Wallet-pas in de iOS-app van TREK | `TREK_SERVICES=off` | geen Wallet-pas |
| `push.liketrek.com` (meldingen) | meldingen naar de apps van TREK | alleen bij gebruik van die apps | de web-app heeft dit niet nodig |
| Plekgegevens terugsturen | verbetert TREK's plekkendienst | `TREK_PLACES_CONTRIBUTE=off` | niets |
| Plugin-catalogus (GitHub van TREK) | plugins zoeken | `TREK_PLUGINS_ENABLED=false` | geen plugins |
| Versiecontrole (GitHub van TREK) | melding "nieuwe versie" in het beheer | geen losse schakelaar; kleine core-wijziging | anders zie je TREK-releases |
| Help-pagina's | documentatie | meegeleverd, normaal geen verkeer | gaat over TREK, niet over ROUTD |
| Links naar TREK (issues, discussies, wiki, privacy, demo) | community | weghalen bij de branding | |

Voor de beurs blijven de zoek- en routediensten aan. Vóór betalende klanten: beslissen (§9).

## 8. Kandidaten voor upstream

- Gebruikerslijst dichtzetten (privacy).
- Openbare link die met vertraging volgt, en de waarschuwing bij delen (§7.5).
- Onderdelen per reis aan en uit (§7.1).
- Kopiëren en exporteren per reis uitzetten (§7.1).
- Instelbare appnaam en logo, zodat een fork niet in de core hoeft te wijzigen (§7.7).
- Versiecontrole uit te zetten of naar een eigen repo te wijzen.
- Verbeteringen aan de Nederlandse vertaling, mobiele weergave en plekken zoeken.

Upstream wil een voorstel eerst in hun Discord (`#github-pr`) zien, met een PR naar `dev`.

## 9. Open beslissingen

| Beslissing | Uiterlijk |
|---|---|
| Zoek- en routedienst (§7.8) | vóór betalende klanten |
| Privacyverklaring (concept, laten controleren) | vóór de vakdag |
| Verwerkersovereenkomst en algemene voorwaarden met bureaus (concepten, laten controleren) | vóór echte klantgegevens |

## 10. Wensen van kleine reisorganisaties

| Wens | Nu | Nog nodig |
|---|---|---|
| Klantreisapp in eigen huisstijl, offline, documenten, noodnummer | offline en bestanden | huisstijl, klantweergave |
| Voorbeeldreizen als sjabloon | reis kopiëren | bibliotheek per bureau (§7.2) |
| Herbruikbare blokken per bestemming (praktische info, hotels, activiteiten) | Collections bewaart plekken, per gebruiker | blokken per bureau |
| Paklijst per reis | paklijst met sjablonen | |
| Delen via WhatsApp | deellink | knop |
| Reisvoorstel met versies, akkoord en prijs | | nieuw, het grootste gat (§7.2) |
| Vaste adviseur in de app met foto en contactgegevens | | bij de huisstijl |
| Vertrekdata, deelnemerslijst, groepschat | reis kopiëren, leden en gasten, chat, polls | overzicht per vertrek |
| Reisleider of gids met beperkte toegang, meertalig | app is meertalig | toegang per persoon: de rechten van de core gelden voor de hele installatie |
| Dieetwensen, kamerindeling | | nieuw; alleen wat nodig is |
| Opties per deelnemer bijboeken | deelnemers per activiteit, kosten verdelen, "betaald" | aanvraag door de klant |
| Teams of subgroepen | | nieuw |
| Na de reis: review en foto's | dagboek | toestemming per publicatie |

Dieetwensen kunnen iets zeggen over gezondheid of geloof. Dat zijn bijzondere
persoonsgegevens: uitdrukkelijke toestemming, en na de reis verwijderen.

**Bewust niet:** geen reissommen innen of boekingen verkopen (een status "aanbetaald" of
"betaald" tonen mag), en geen CRM.

**Op de vakdag:** per type laten zien wat al werkt, het reisvoorstel als "binnenkort", niets
beloven en vragen "zou je dit gebruiken?".
