import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compare, coreImports, documentedFiles } from './check-patches.mjs';

test('leest alleen de eerste tabel, zonder de kop', () => {
  const markdown = [
    '| Bestand | Wijziging |',
    '|---|---|',
    '| `client/vite.config.js` | `/pro` buiten de schil |',
    '## Waar ROUTD op leunt',
    '| `server/src/x.ts` | y |',
  ].join('\n');
  assert.deepEqual(documentedFiles(markdown), ['client/vite.config.js']);
});

test('meldt ontbrekende en verouderde regels', () => {
  assert.deepEqual(compare(['a', 'b'], ['b', 'c']), { missing: ['a'], stale: ['c'] });
});

test('vindt core-imports, ook lui geladen, en slaat eigen bestanden en pakketten over', () => {
  const tracked = new Set([
    'server/src/nest/trips/trips.service.ts',
    'server/src/app-config/index.ts',
    'server/src/bootstrap.ts',
    'server/src/routd/db/tables.ts',
  ]);
  const source = `
    import { TripsService } from '../../nest/trips/trips.service';
    import { readEnv } from '../../app-config';
    import type { Tables } from '../db/tables';
    import { Injectable } from '@nestjs/common';
    const { buildApp } = await import('../../bootstrap');
  `;
  assert.deepEqual(coreImports('server/src/routd/agency/a.ts', source, tracked), [
    'server/src/nest/trips/trips.service.ts',
    'server/src/app-config/index.ts',
    'server/src/bootstrap.ts',
  ]);
});
