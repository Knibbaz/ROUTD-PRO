# Vluchten importeren (Flightradar24)

Plugin die de CSV-export van [my.flightradar24.com](https://my.flightradar24.com) importeert:
elke vlucht wordt een vluchtboeking, en de vluchten worden tot reizen gegroepeerd. Download de
export via [my.flightradar24.com/settings/export](https://my.flightradar24.com/settings/export).
ROUTD heeft je Flightradar24-login niet nodig en er wordt niets naar buiten gestuurd.

## Installeren

```bash
# eenmalig: de plugin-SDK bouwen
(cd plugin-sdk && npm ci && npm run build)

cd plugins/flightradar24-import
npm run pack   # maakt plugin.zip
```

Daarna als beheerder in ROUTD: **Admin → Plugins → Plugin uploaden**, het zip-bestand kiezen,
activeren en de machtigingen goedkeuren (reizen lezen, reizen aanmaken, boekingen schrijven).

## Gebruiken

1. Open het tabblad **Vluchten importeren** en kies het CSV-bestand.
2. Controleer de **thuisluchthavens**. Ze worden geraden uit het logboek: de luchthaven die in de
   meeste jaren voorkomt, plus alles binnen 250 km daarvan.
3. Loop de voorgestelde reizen na: titel aanpassen, uitvinken, of toevoegen aan een bestaande reis
   die de data al omvat.
4. **Importeer**.

## Wat er gebeurt

- Een reis begint bij vertrek van een thuisluchthaven en eindigt bij aankomst op een
  thuisluchthaven. Staat de terugvlucht niet in het logboek, dan sluit de reis bij het volgende
  vertrek van huis of na een gat van meer dan 90 dagen. Nieuwe reizen krijgen het label
  `Flightradar24`, zodat je ze terugvindt.
- Een boeking bevat de lokale vertrek- en aankomsttijd, beide luchthavens (dus ook op de kaart en
  in de Atlas), maatschappij, vluchtnummer, toestel, registratie, stoel, klasse, reisreden en je
  notitie. De aankomstdatum staat niet in de export en wordt uit de vluchtduur afgeleid.
- Vluchten die al in ROUTD staan (zelfde route en dag, of zelfde vluchtnummer en dag) worden
  overgeslagen, ook als ze via AirTrail of een boekingsmail zijn binnengekomen.
- Vakantiedagen (Vacay) blijven ongemoeid.

## Beperkingen

- Ongeveer 600 vluchten per bestand; splits een groter logboek.
- Namen van maatschappijen komen ongewijzigd uit de export. Bij een hergebruikte maatschappijcode
  kan daar een oude naam staan.
- Is een luchthavencode verhuisd of hernoemd, dan wint de lijst van TREK
  (`server/assets/airports.json`) en meldt het overzicht dat.

## Ontwikkelen

```bash
npm test          # node:test, zonder dependencies
npm run build:data  # server/data/airports.json uit de luchthavenlijst van TREK
```

De testgegevens in `test/fixture.js` zijn verzonnen. Commit geen echte exports: dat zijn
persoonsgegevens.
