# ROUTD: aangepaste core-bestanden

Elk bestand van upstream (TREK) dat ROUTD wijzigt, verplaatst of verwijdert, staat hier.
Nieuwe eigen bestanden niet. Elke PR werkt deze lijst bij.

| Bestand | Wijziging | Waarom | Branch |
|---|---|---|---|
| `client/vite.config.js` | `/pro` buiten de offline-schil van de service worker | anders toont de geïnstalleerde app zichzelf op `/pro` | `feat/routd-landing` |
| `server/src/nest/managed/managed-ext.module.ts` | importeert de ROUTD-module | hier hangt de bureau-module in de app; upstream houdt dit bestand leeg als aanhaakpunt | `feat/routd-datamodel` |
| `shared/src/index.ts` | exporteert de ROUTD-contracten (2 regels) | server en client delen dezelfde typen | `feat/routd-datamodel` |

Controleren vanaf een branch:

```bash
git diff --name-only --diff-filter=MDRT upstream/main...HEAD
```
