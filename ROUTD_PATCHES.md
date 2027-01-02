# ROUTD: aangepaste core-bestanden

Elk bestand van upstream (TREK) dat ROUTD wijzigt, verplaatst of verwijdert, staat hier.
Nieuwe eigen bestanden niet. Elke PR werkt deze lijst bij.

| Bestand | Wijziging | Waarom | Branch |
|---|---|---|---|
| `client/vite.config.js` | `/pro` buiten de offline-schil van de service worker | anders toont de geïnstalleerde app zichzelf op `/pro` | `feat/routd-landing` |
| `server/src/nest/managed/managed-ext.module.ts` | importeert de ROUTD-module | hier hangt de bureau-module in de app; upstream houdt dit bestand leeg als aanhaakpunt | `feat/routd-datamodel` |
| `shared/src/index.ts` | exporteert de ROUTD-contracten (2 regels) | server en client delen dezelfde typen | `feat/routd-datamodel` |
| `server/tests/unit/nest/managed-ext.test.ts` | verwacht de ROUTD-module in plaats van een leeg aanhaakpunt | volgt uit de regel hierboven | `feat/routd-datamodel` |
| `server/tests/helpers/legacy-fixture.ts` | `schemaShape` slaat `routd_`-tabellen over | ROUTD maakt die zelf bij het opstarten, niet de core-migraties | `feat/routd-datamodel` |
| `server/src/nest/notifications/mailer/email-html.ts` | mailkop en voettekst zonder TREK, slogan en "by Maurice"; vertaalde teksten krijgen ROUTD in plaats van TREK (`brand`) | klanten van een reisbureau mogen de upstream-naam niet zien; TRADEMARKS.md verbiedt die ook voor forks | `feat/routd-mails-popups` |
| `server/src/nest/notifications/mailer/mailer.service.ts` | geen voorvoegsel `TREK — ` in onderwerpen, testmail en wachtwoordmail onder onze naam | idem | `feat/routd-mails-popups` |
| `server/src/nest/notifications/mailer/email-logo.ts` | het ROUTD-icoon in plaats van het TREK-logo | idem | `feat/routd-mails-popups` |
| `server/tests/unit/nest/notification-transports.test.ts` | vier verwachtingen van TREK naar ROUTD | volgt uit de regels hierboven | `feat/routd-mails-popups` |
| `server/tests/integration/systemNotices.test.ts` | zet in dit bestand het ROUTD-popupfilter uit | het test upstream's eigen releasepopup, die ROUTD verbergt | `feat/routd-mails-popups` |

Controleren vanaf een branch:

```bash
git diff --name-only --diff-filter=MDRT upstream/main...HEAD
```
