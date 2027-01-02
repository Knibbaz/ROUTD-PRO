# ROUTD: aangepaste core-bestanden

Elk bestand van upstream (TREK) dat ROUTD wijzigt, verplaatst of verwijdert, staat hier.
Nieuwe eigen bestanden niet. Elke PR werkt deze lijst bij.

| Bestand | Wijziging | Waarom | Branch |
|---|---|---|---|
| `client/vite.config.js` | `/pro` buiten de offline-schil van de service worker | anders toont de geïnstalleerde app zichzelf op `/pro` | `feat/routd-landing` |
| `server/src/nest/managed/managed-ext.module.ts` | importeert `RoutdCoversModule` | het aanhaakpunt van upstream, zodat `app.module.ts` ongemoeid blijft | `feat/routd-auto-cover` |
| `server/tests/unit/nest/managed-ext.test.ts` | verwacht de ROUTD-module; de losse compileertest vervalt (de app-tests dekken dat) | volgt uit de regel hierboven | `feat/routd-auto-cover` |

Controleren vanaf een branch:

```bash
git diff --name-only --diff-filter=MDRT upstream/main...HEAD
```
