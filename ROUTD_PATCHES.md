# ROUTD: aangepaste core-bestanden

Elk bestand van upstream (TREK) dat ROUTD wijzigt, verplaatst of verwijdert, staat hier.
Nieuwe eigen bestanden niet. Elke PR werkt deze lijst bij.

| Bestand | Wijziging | Waarom | Branch |
|---|---|---|---|
| `client/vite.config.js` | `/pro` buiten de offline-schil van de service worker | anders toont de geïnstalleerde app zichzelf op `/pro` | `feat/routd-landing` |
| `server/src/nest/managed/managed-ext.module.ts` | importeert de ROUTD-module | hier hangt de bureau-module in de app; upstream houdt dit bestand leeg als aanhaakpunt | `feat/routd-datamodel` |
| `shared/src/index.ts` | exporteert de ROUTD-contracten (3 regels) | server en client delen dezelfde typen | `feat/routd-datamodel`, `feat/routd-bureau` |
| `server/tests/unit/nest/managed-ext.test.ts` | verwacht de ROUTD-module in plaats van een leeg aanhaakpunt | volgt uit de regel hierboven | `feat/routd-datamodel` |
| `server/tests/helpers/legacy-fixture.ts` | `schemaShape` slaat `routd_`-tabellen over | ROUTD maakt die zelf bij het opstarten, niet de core-migraties | `feat/routd-datamodel` |
| `client/src/managed/index.tsx` | route `/bureau` en het beheertabblad Reisbureaus | aanhaakpunt voor ROUTD-schermen; upstream houdt dit bestand leeg | `feat/routd-bureau` |
| `client/src/managed/index.test.ts` | verwacht de ROUTD-schermen in plaats van een leeg aanhaakpunt | volgt uit de regel hierboven | `feat/routd-bureau` |

Controleren vanaf een branch:

```bash
git diff --name-only --diff-filter=MDRT upstream/main...HEAD
```
