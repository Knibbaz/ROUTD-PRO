# ROUTD: aangepaste core-bestanden

Elk bestand van upstream (TREK) dat ROUTD wijzigt, verplaatst of verwijdert, staat hier.
Nieuwe eigen bestanden niet. Elke PR werkt deze lijst bij.

| Bestand | Wijziging | Waarom | Branch |
|---|---|---|---|
| `client/vite.config.js` | `/pro` buiten de offline-schil van de service worker | anders toont de geïnstalleerde app zichzelf op `/pro` | `feat/routd-landing` |

Controleren vanaf een branch:

```bash
git diff --name-only --diff-filter=MDRT upstream/main...HEAD
```
