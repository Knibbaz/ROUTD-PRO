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
| `client/src/managed/index.tsx` | routes onder `/bureau`, `/voorstellen` en `/documenten`, het beheertabblad Reisbureaus en `useManagedShell` (logo en navigatie per soort account) | aanhaakpunt voor ROUTD-schermen; upstream houdt dit bestand leeg | `feat/routd-bureau`, `feat/routd-navbar` |
| `client/src/managed/index.test.ts` | verwacht de ROUTD-schermen in plaats van een leeg aanhaakpunt | volgt uit de regel hierboven | `feat/routd-bureau`, `feat/routd-navbar` |
| `client/src/components/Layout/Navbar.tsx` | logo, tabbladen, acties en gebruikersmenu komen uit `useManagedShell`; de voet van het menu toont ROUTD en de versie in plaats van het TREK-logo en de donatieknoppen | reisbureaus en reizigers krijgen hun eigen navigatie | `feat/routd-navbar` |
| `client/src/components/Layout/BottomNav.tsx` | tabbladen uit `useManagedShell` | zelfde navigatie op een smal scherm | `feat/routd-navbar` |
| `client/src/components/Layout/Navbar.test.tsx` | verwacht het ROUTD-logo en een menuvoet zonder donatieknoppen | volgt uit de regel hierboven | `feat/routd-navbar` |
| `client/src/mobile/components/MBottomNav.tsx` | knoppen, Meer-lijst en plusknop uit `useManagedShell`; ROUTD-icoon in het midden | navigatie op de telefoon | `feat/routd-navbar` |
| `client/src/mobile/components/MNavRail.tsx` | hetzelfde voor de zijbalk op tablets | navigatie op tablets | `feat/routd-navbar` |
| `client/src/mobile/screens/dashboard/MDashboard.tsx` | ROUTD-icoon linksboven | geen TREK-logo in de navigatie | `feat/routd-navbar` |
| `client/tests/unit/mobile/dashboard/MDashboard.test.tsx` | zoekt de knop linksboven op "ROUTD" | volgt uit de regel hierboven | `feat/routd-navbar` |
| `client/src/mobile/screens/dashboard/MUserMenu.tsx` | voet van het menu toont ROUTD en de versie | geen TREK-logo in de navigatie | `feat/routd-navbar` |
| `client/tests/unit/mobile/dashboard/MUserMenu.test.tsx` | verwacht ROUTD in de voet van het menu | volgt uit de regel hierboven | `feat/routd-navbar` |
| `client/scripts/theme-disable-baseline.json` | een uitzondering minder voor `MDashboard.tsx` | de zwarte tegel achter het oude icoon is weg | `feat/routd-navbar` |

Controleren vanaf een branch:

```bash
git diff --name-only --diff-filter=MDRT upstream/main...HEAD
```
