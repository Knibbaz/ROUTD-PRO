#!/usr/bin/env node
// Houdt ROUTD_PATCHES.md gelijk aan wat we echt in de core hebben gewijzigd, en
// laat vóór een sync zien waar upstream ons raakt. Gebruik: docs/routd-syncen.md.
//
//   node scripts/routd/check-patches.mjs             klopt ROUTD_PATCHES.md?
//   node scripts/routd/check-patches.mjs --vooraf    wat raakt de volgende sync?
//
// Vergelijkt met upstream/main; een andere ref kan als laatste argument mee.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(import.meta.url), '../../..');
const OWN = /^(server\/src|client\/src|shared\/src)\/routd\//;

/** De bestanden in de eerste tabel: rijen die met een pad tussen backticks beginnen. */
export function documentedFiles(markdown) {
  const firstSection = markdown.split(/^## /m)[0];
  return [...firstSection.matchAll(/^\| `([^`]+)` \|/gm)].map((match) => match[1]);
}

/** Wat gewijzigd is maar niet genoemd, en wat genoemd is maar niet (meer) gewijzigd. */
export function compare(changed, documented) {
  return {
    missing: changed.filter((file) => !documented.includes(file)),
    stale: documented.filter((file) => !changed.includes(file)),
  };
}

/** De core-bestanden die een eigen bestand met een relatief pad importeert. */
export function coreImports(file, source, tracked) {
  const found = [...source.matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)].map((match) => {
    const base = posix.join(posix.dirname(file), match[1]);
    return [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`].find((path) =>
      tracked.has(path)
    );
  });
  return found.filter((path) => path && !OWN.test(path));
}

const git = (...args) =>
  execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\n').filter(Boolean);

function print(title, files) {
  if (files.length === 0) return;
  console.log(`\n${title}`);
  for (const file of files) console.log(`  ${file}`);
}

function checkDocumentation(upstream) {
  const changed = git('diff', '--name-only', '--no-renames', '--diff-filter=MDT', `${upstream}...HEAD`);
  const documented = documentedFiles(readFileSync(join(ROOT, 'ROUTD_PATCHES.md'), 'utf8'));
  const { missing, stale } = compare(changed, documented);
  print('Gewijzigd in de core, maar niet in ROUTD_PATCHES.md:', missing);
  print('In ROUTD_PATCHES.md, maar niet (meer) gewijzigd:', stale);
  if (missing.length + stale.length > 0) return 1;
  console.log(`ROUTD_PATCHES.md klopt: ${changed.length} gewijzigde core-bestanden, allemaal beschreven.`);
  return 0;
}

function previewSync(upstream) {
  const theirs = new Set(git('diff', '--name-only', '--no-renames', `HEAD...${upstream}`));
  const patched = git('diff', '--name-only', '--no-renames', '--diff-filter=MDT', `${upstream}...HEAD`);
  const tracked = new Set(git('ls-files'));
  const used = [...tracked]
    .filter((file) => OWN.test(file) && /\.tsx?$/.test(file))
    .flatMap((file) => coreImports(file, readFileSync(join(ROOT, file), 'utf8'), tracked));
  console.log(`Upstream wijzigde ${theirs.size} bestanden sinds de laatste sync.`);
  print(
    'Door ons én upstream gewijzigd (kans op een conflict):',
    patched.filter((file) => theirs.has(file))
  );
  print(
    'Door upstream gewijzigd en door ROUTD gebruikt (geen conflict, wel nalopen):',
    [...new Set(used)].filter((file) => theirs.has(file)).sort()
  );
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const upstream = args.find((arg) => !arg.startsWith('--')) ?? 'upstream/main';
  process.exit(args.includes('--vooraf') ? previewSync(upstream) : checkDocumentation(upstream));
}
