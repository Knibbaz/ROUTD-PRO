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

Controleren vanaf een branch:

```bash
git diff --name-only --diff-filter=MDRT upstream/main...HEAD
```

## Waar ROUTD op leunt zonder het te wijzigen

Hier geeft Git bij een sync **geen** conflict, terwijl er wel iets stuk kan gaan. De laatste
kolom zegt wat dan faalt. Elke PR werkt ook deze lijst bij.

| Onderdeel van upstream | Waar wij het gebruiken | Wat het merkt als upstream het wijzigt |
|---|---|---|
| namen van API-routes (trips, leden, dagboek, mailimport, assistent, MCP) | privacyregels, `server/src/routd/access/core-routes.ts` | `server/tests/unit/routd/core-routes.test.ts`: elke nieuwe schrijfroute op een reis moet worden ingedeeld |
| lijsten met gebruikers (`api/auth/users`, `available-users`, `api/addons/atlas/people`) | inkorten tot wie je mag zien, zelfde bestand | dezelfde test; een nieuwe lijst valt op als de route op `users`, `people` of `contacts` eindigt |
| volgorde guard, interceptor, upload | `routd-access.interceptor.ts` weigert vóór een upload wordt opgeslagen | `server/tests/e2e/routd-privacy.e2e.test.ts` (ROUTD-023) |
| core-tabellen (`RoutdDB` in `server/src/routd/db/routd-tables.ts`) | toegang, gedeelde reizen en verhalen | typecheck, want de typen komen uit de core |
| `TripMemberWritesService.addMember` | `RoutdAgencyService.addToTrip` doet hetzelfde zonder uitnodigingsmail | **geen test**: vergelijk beide als upstream `addMember` wijzigt |
| `TripsService.create`, `TripInviteService.resolve`, `McpTransportService.verifyToken`, `PhotoResolverService.streamPublicPhoto` | bureaureizen, uitnodigingen, MCP, foto's van gedeelde verhalen | typecheck en de privacytests |
| `DatabaseLifecycle.onReopened` | eigen tabellen opnieuw aanmaken na het terugzetten van een back-up | typecheck; het gedrag zelf is niet getest |
