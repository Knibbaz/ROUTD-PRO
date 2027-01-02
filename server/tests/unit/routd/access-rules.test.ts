import {
  isAdviserClientPair,
  isAgencyOnlyWrite,
  isVisibleUser,
  NO_AFFILIATIONS,
} from '../../../src/routd/access/routd-access.rules';
import { routeOf } from '../../../src/routd/access/routd-route';

import { describe, expect, it } from 'vitest';

const route = (path: string, method: string, params: Record<string, string> = { tripId: '5', dayId: '2', id: '2' }) =>
  routeOf(path, method, params);

describe('routeOf', () => {
  it('ROUTD-RULE-001: reads the trip and the part after it from the declared route', () => {
    expect(route('/api/trips/:tripId/days/:dayId/notes', 'POST')).toEqual({
      pattern: 'api/trips/:/days/:/notes',
      method: 'POST',
      tripId: 5,
      tripPath: 'days/:/notes',
    });
    expect(route('/api/trips/:id', 'GET', { id: '7' })).toMatchObject({ tripId: 7, tripPath: '' });
    expect(route('/api/integrations/memories/unified/trips/:tripId/photos', 'POST')).toMatchObject({
      tripId: 5,
      tripPath: 'photos',
    });
    expect(route('/api/auth/users', 'GET')).toMatchObject({ tripId: null, tripPath: null });
  });

  it('ROUTD-RULE-002: a spelling that is no row id names no trip', () => {
    for (const tripId of ['0x5', '5e0', '5.0', ' 5']) {
      expect(route('/api/trips/:tripId/files', 'GET', { tripId })).toMatchObject({ tripId: null, tripPath: null });
    }
  });
});

describe('isAgencyOnlyWrite', () => {
  it('ROUTD-RULE-010: writes to notes, chat, files and photos are the agency only', () => {
    for (const path of [
      '/api/trips/:tripId/days/:dayId/notes',
      '/api/trips/:tripId/collab/messages',
      '/api/trips/:tripId/files',
      '/api/trips/:tripId/files/:id/restore',
      '/api/integrations/memories/unified/trips/:tripId/photos',
      '/api/trips/:tripId/reservations/import/parse',
    ]) {
      expect(isAgencyOnlyWrite(route(path, 'POST'), {}), path).toBe(true);
      expect(isAgencyOnlyWrite(route(path, 'GET'), {}), path).toBe(false);
    }
  });

  it('ROUTD-RULE-011: the plan stays open, the notes field of a day does not', () => {
    const day = '/api/trips/:tripId/days/:id';
    expect(isAgencyOnlyWrite(route(day, 'PUT'), { title: 'Aankomst' })).toBe(false);
    expect(isAgencyOnlyWrite(route(day, 'PUT'), { notes: '' })).toBe(true);
    expect(isAgencyOnlyWrite(route('/api/trips/:tripId/days', 'POST'), { notes: 'x' })).toBe(true);
    expect(isAgencyOnlyWrite(route('/api/trips/:tripId/places', 'POST'), { notes: 'x' })).toBe(false);
    expect(isAgencyOnlyWrite(route('/api/trips/:tripId/filesystem', 'POST'), {})).toBe(false);
    expect(isAgencyOnlyWrite(route('/api/trips/:tripId/cover', 'POST'), {})).toBe(false);
  });
});

describe('who sees whom', () => {
  const adviser = { advises: [1], clientOf: [] };
  const client = { advises: [], clientOf: [1] };
  const other = { advises: [2], clientOf: [] };

  it('ROUTD-RULE-020: an adviser-client pair is one of each for the same agency', () => {
    expect(isAdviserClientPair(adviser, client)).toBe(true);
    expect(isAdviserClientPair(client, adviser)).toBe(true);
    expect(isAdviserClientPair(other, client)).toBe(false);
    expect(isAdviserClientPair(adviser, adviser)).toBe(false);
  });

  it('ROUTD-RULE-021: each kind of account sees only its own people', () => {
    expect(isVisibleUser(adviser, client, false)).toBe(true);
    expect(isVisibleUser(adviser, NO_AFFILIATIONS, true)).toBe(false);
    expect(isVisibleUser(adviser, other, false)).toBe(false);
    expect(isVisibleUser(client, adviser, false)).toBe(true);
    expect(isVisibleUser(client, NO_AFFILIATIONS, true)).toBe(true);
    expect(isVisibleUser(client, client, false)).toBe(false);
    expect(isVisibleUser(NO_AFFILIATIONS, NO_AFFILIATIONS, false)).toBe(true);
    expect(isVisibleUser(NO_AFFILIATIONS, client, false)).toBe(false);
    expect(isVisibleUser(NO_AFFILIATIONS, client, true)).toBe(true);
  });
});
