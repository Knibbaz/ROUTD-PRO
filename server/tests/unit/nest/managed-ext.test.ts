/**
 * The extension point is empty here, and adds nothing to the app.
 *
 * The value of this test is not that an empty module is empty. It is that the
 * emptiness is checked at all: this is the seam where an install can attach its
 * own screens, and the promise made to everyone else is that the public build
 * carries none of them. A stray controller or provider slipping in would be
 * invisible in review and obvious only to whoever it shipped to.
 */
import { MANAGED_PUBLIC_ROUTES, ManagedExtModule } from '../../../src/nest/managed/managed-ext.module';
import { RoutdCoversModule } from '../../../src/routd/covers/routd-covers.module';
import { MODULE_METADATA } from '@nestjs/common/constants';

import { describe, it, expect } from 'vitest';

const meta = (key: string): unknown[] => (Reflect.getMetadata(key, ManagedExtModule) as unknown[]) ?? [];

describe('ManagedExtModule', () => {
  it('MANAGED-EXT-001: contributes nothing but the ROUTD modules', () => {
    expect({
      controllers: meta(MODULE_METADATA.CONTROLLERS),
      providers: meta(MODULE_METADATA.PROVIDERS),
      imports: meta(MODULE_METADATA.IMPORTS),
      exports: meta(MODULE_METADATA.EXPORTS),
    }).toEqual({ controllers: [], providers: [], imports: [RoutdCoversModule], exports: [] });
  });

  it('MANAGED-EXT-003: declares no route that answers without a session', () => {
    // The boot gate adds these to its allow-list; the public build adds nothing.
    expect(MANAGED_PUBLIC_ROUTES).toEqual([]);
  });
});
