# Syncen met upstream (TREK)

ROUTD is een fork van [TREK](https://github.com/liketrek/TREK). Een sync haalt hun nieuwe
versie binnen via een eigen branch en een pull request, nooit rechtstreeks naar `main`.

## Waar staat wat

- **Gewijzigde core-bestanden:** de eerste tabel in `ROUTD_PATCHES.md`. Alleen hier kan Git een
  conflict geven.
- **Core waar we op leunen zonder hem te wijzigen:** hier geeft Git géén conflict, terwijl er wel
  iets kan breken. Het script hieronder zoekt dit zelf op.
- **Eigen code:** `server/src/routd/`, `client/src/routd/`, `shared/src/routd/`, `site/` en
  `scripts/routd/`.

## Vooraf

```bash
git fetch origin
git fetch upstream
git switch -c sync/upstream-JJJJ-MM-DD --no-track origin/main
node scripts/routd/check-patches.mjs --vooraf
```

Dit toont welke bestanden zowel wij als upstream wijzigden, en welke core-bestanden die ROUTD
gebruikt zijn veranderd. Loop beide lijsten na.

## Mergen

```bash
git merge upstream/main
npm install
npm run build
node scripts/routd/check-patches.mjs
```

- Bij een conflict: neem de versie van upstream en zet onze wijzigingen uit `ROUTD_PATCHES.md`
  er opnieuw in.
- Het laatste commando faalt als een wijziging niet beschreven is, of als een regel in
  `ROUTD_PATCHES.md` niet meer klopt. Heeft upstream iets van ons overgenomen, haal die regel dan
  weg.

## Testen

```bash
cd server
npx vitest run routd
```

Draai ook de typecheck van server en client. Faalt een ROUTD-test na een sync, pas dan niet
zomaar de verwachting aan: zo'n test kan melden dat een privacyregel niet meer werkt.

## Pull request

```bash
git push -u origin sync/upstream-JJJJ-MM-DD
gh pr create --repo Knibbaz/ROUTD-PRO --base main
```

Merge een sync met een **merge-commit**, niet met squash of rebase. Anders komen dezelfde
conflicten bij de volgende sync terug.

## Klein houden

- Nieuwe code in een eigen `routd/`-map, of via een aanhaakpunt van upstream
  (`server/src/nest/managed/managed-ext.module.ts`, `client/src/managed/index.tsx`).
- Kan het niet anders, zet dan in de core alleen de aanroep en de logica in `routd/`.
- Laat "TREK" staan in core-teksten en vertaalbestanden. Vervang de naam bij het tonen.
- Draai `check-patches.mjs` vóór elke pull request.
