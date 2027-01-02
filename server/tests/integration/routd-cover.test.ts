/** ROUTD: a new trip without a cover gets an Unsplash photo. */
import { buildApp } from '../../src/bootstrap';
import { Trips } from '../../src/db/entities/Trips.entity';
import { invalidatePermissionsCache } from '../../src/nest/permissions/permissions-cache';
import { UnsplashService } from '../../src/nest/unsplash/unsplash.service';
import { coverQuery, RoutdCoverService } from '../../src/routd/covers/routd-cover.service';
import { authCookie } from '../helpers/auth';
import type { FactoryOrm } from '../helpers/factories/context';
import { findRow, updateRows } from '../helpers/factories/rows';
import { makeUser } from '../helpers/factories/users';
import { resetDatabase } from '../helpers/reset-database';
import { resetRateLimits } from '../helpers/test-db';
import { MikroORM } from '@mikro-orm/core';
import type { INestApplication } from '@nestjs/common';

import type { Application } from 'express';
import request from 'supertest';
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach, afterAll } from 'vitest';

let nestApp: INestApplication;
let app: Application;
let orm: FactoryOrm;

const PHOTO = {
  id: 'a',
  url: 'https://images.unsplash.com/a',
  thumb: 't',
  description: null,
  photographer: null,
  link: null,
};

beforeAll(async () => {
  nestApp = await buildApp();
  app = nestApp.getHttpAdapter().getInstance();
  orm = nestApp.get(MikroORM);
});
beforeEach(async () => {
  await resetDatabase(orm);
  await resetRateLimits(nestApp);
  await invalidatePermissionsCache();
  vi.stubEnv('UNSPLASH_ACCESS_KEY', 'test-access-key');
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
afterAll(async () => {
  await nestApp.close();
});

function stubUnsplash(photos = [PHOTO]) {
  const search = vi.spyOn(UnsplashService.prototype, 'searchUnsplashPhotos').mockResolvedValue({ photos });
  const save = vi.spyOn(UnsplashService.prototype, 'saveUnsplashCover').mockResolvedValue('found.jpg');
  return { search, save };
}

/** Creates a trip over REST and waits for the background cover to finish. */
async function createTrip(title: string) {
  const fill = vi.spyOn(RoutdCoverService.prototype, 'fill');
  const { user } = await makeUser(orm);
  const res = await request(app).post('/api/trips').set('Cookie', authCookie(user.id)).send({ title });
  expect(res.status).toBe(201);
  await Promise.allSettled(fill.mock.results.map((r) => r.value as Promise<void>));
  const row = await findRow(orm, Trips, { id: res.body.trip.id });
  return { user, id: res.body.trip.id as number, cover: row?.cover_image ?? null };
}

describe('ROUTD default cover', () => {
  it('ROUTD-COVER-001: searches the title without numbers and stores the first photo', async () => {
    const { search } = stubUnsplash();
    const { cover } = await createTrip('Japan 2027');
    expect(search).toHaveBeenCalledWith('Japan', 1, 'test-access-key');
    expect(cover).toBe('/uploads/covers/found.jpg');
  });

  it('ROUTD-COVER-002: without an Access Key nothing is requested', async () => {
    vi.stubEnv('UNSPLASH_ACCESS_KEY', '');
    const { search } = stubUnsplash();
    expect((await createTrip('Japan')).cover).toBeNull();
    expect(search).not.toHaveBeenCalled();
  });

  it('ROUTD-COVER-003: a title of only numbers, or no result, leaves the gradient', async () => {
    const { search, save } = stubUnsplash([]);
    expect((await createTrip('2027')).cover).toBeNull();
    expect(search).not.toHaveBeenCalled();
    expect((await createTrip('Japan')).cover).toBeNull();
    expect(save).not.toHaveBeenCalled();
  });

  it('ROUTD-COVER-004: a failing Unsplash does not fail the trip', async () => {
    vi.spyOn(UnsplashService.prototype, 'searchUnsplashPhotos').mockRejectedValue(new Error('rate limited'));
    expect((await createTrip('Japan')).cover).toBeNull();
  });

  it('ROUTD-COVER-005: a cover chosen during the download is kept', async () => {
    const { save } = stubUnsplash();
    save.mockImplementation(async () => {
      await updateRows(orm, Trips, {}, { cover_image: '/uploads/covers/mine.jpg' });
      return 'found.jpg';
    });
    expect((await createTrip('Japan')).cover).toBe('/uploads/covers/mine.jpg');
  });

  it('ROUTD-COVER-006: other trip routes do not start a cover', async () => {
    const { search } = stubUnsplash();
    const { user } = await createTrip('Japan');
    search.mockClear();
    await request(app).get('/api/trips').set('Cookie', authCookie(user.id)).expect(200);
    expect(search).not.toHaveBeenCalled();
  });

  it('ROUTD-COVER-007: coverQuery collapses what the numbers leave', () => {
    expect(coverQuery('  Rondreis 2027  Italië ')).toBe('Rondreis Italië');
  });
});
