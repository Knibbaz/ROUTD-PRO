/**
 * The extension point holds ROUTD's travel agency module and nothing else.
 *
 * This is the seam where an install attaches its own screens (upstream keeps it
 * empty). A stray controller or provider slipping in would be invisible in
 * review and obvious only to whoever it shipped to.
 */
import { buildApp } from '../../../src/bootstrap';
import { MANAGED_PUBLIC_ROUTES, ManagedExtModule } from '../../../src/nest/managed/managed-ext.module';
import { RoutdModule } from '../../../src/routd/routd.module';
import { MODULE_METADATA } from '@nestjs/common/constants';

import { describe, it, expect } from 'vitest';

const meta = (key: string): unknown[] => (Reflect.getMetadata(key, ManagedExtModule) as unknown[]) ?? [];

describe('ManagedExtModule', () => {
  it('MANAGED-EXT-001: contributes the ROUTD module and no controllers, providers or exports of its own', () => {
    expect({
      controllers: meta(MODULE_METADATA.CONTROLLERS),
      providers: meta(MODULE_METADATA.PROVIDERS),
      imports: meta(MODULE_METADATA.IMPORTS),
      exports: meta(MODULE_METADATA.EXPORTS),
    }).toEqual({ controllers: [], providers: [], imports: [RoutdModule], exports: [] });
  });

  it('MANAGED-EXT-003: declares no route that answers without a session', () => {
    // The boot gate adds these to its allow-list; ROUTD adds nothing.
    expect(MANAGED_PUBLIC_ROUTES).toEqual([]);
  });

  it('MANAGED-EXT-002: compiles as part of the app, which imports it unconditionally', async () => {
    // Unconditionally on purpose: a conditional import would tie the module graph
    // to an env var, and the graph is built once per app while TREK_MANAGED is
    // read live. ROUTD's module uses the app's database, so the app compiles it.
    const app = await buildApp();

    expect(app.get(ManagedExtModule, { strict: false })).toBeInstanceOf(ManagedExtModule);
    await app.close();
  });
});
