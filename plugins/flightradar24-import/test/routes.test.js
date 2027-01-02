'use strict';

const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const plugin = require('../server/index');
const { CSV } = require('./fixture');

const route = (path) => plugin.routes.find((r) => r.path === path).handler;

function fakeCtx({ trips = [], reservations = [], throttled = 0 } = {}) {
  let refusals = throttled;
  const ctx = {
    trips: {
      listMine: async () => trips,
      create: async (input) => {
        const trip = { id: 100 + trips.length, ...input };
        trips.push(trip);
        return trip;
      },
    },
    reservations: {
      listMine: async () => reservations,
      create: async (tripId, input) => {
        if (refusals > 0) {
          refusals--;
          throw new Error('HOST_ERROR: rate limit exceeded — slow down ctx.* calls');
        }
        reservations.push({ ...input, trip_id: tripId, metadata: JSON.stringify(input.metadata) });
      },
    },
    stored: { trips, reservations },
  };
  return ctx;
}

const preview = async (ctx, body = {}) => (await route('/preview')({ body: { csv: CSV, lang: 'nl', ...body } }, ctx)).body;
const importTrip = async (ctx, body) => (await route('/import')({ body: { csv: CSV, ...body } }, ctx)).body;

describe('the routes', () => {
  it('previews without writing anything', async () => {
    const ctx = fakeCtx();
    const body = await preview(ctx);
    assert.equal(body.flightCount, 10);
    assert.equal(body.trips.length, 5);
    assert.deepEqual(ctx.stored, { trips: [], reservations: [] });
  });

  it('groups by the home airports the user names', async () => {
    const body = await preview(fakeCtx(), { home: 'ams, ein, sin' });
    assert.deepEqual(body.home, ['AMS', 'EIN', 'SIN']);
    assert.equal(body.trips.length, 7);
  });

  it('offers an existing trip only when it covers the flights', async () => {
    const ctx = fakeCtx({
      trips: [
        { id: 1, title: 'London', start_date: '2019-05-01', end_date: '2019-05-05' },
        { id: 2, title: 'Half', start_date: '2019-05-02', end_date: '2019-05-05' },
      ],
    });
    const body = await preview(ctx);
    assert.deepEqual(body.trips[0].matches, [{ id: 1, title: 'London' }]);
  });

  it('creates the trip and books each flight on it', async () => {
    const ctx = fakeCtx();
    const [london] = (await preview(ctx)).trips;
    const result = await importTrip(ctx, { flightIds: london.flights.map((f) => f.id), title: london.title });

    assert.deepEqual(result, { ok: true, tripId: 100, created: 2, duplicates: 0, failed: [] });
    assert.deepEqual(ctx.stored.trips[0].tags, ['Flightradar24']);
    assert.equal(ctx.stored.trips[0].start_date, '2019-05-01');
    assert.equal(ctx.stored.trips[0].end_date, '2019-05-04');

    const [out] = ctx.stored.reservations;
    assert.equal(out.title, 'Amsterdam → London');
    assert.equal(out.type, 'flight');
    assert.equal(out.status, 'confirmed');
    assert.equal(out.reservation_time, '2019-05-01T09:00');
    assert.equal(out.reservation_end_time, '2019-05-01T09:15');
    assert.deepEqual(
      out.endpoints.map((e) => [e.role, e.code, e.local_date, e.local_time, e.timezone]),
      [
        ['from', 'AMS', '2019-05-01', '09:00', 'Europe/Amsterdam'],
        ['to', 'LHR', '2019-05-01', '09:15', 'Europe/London'],
      ],
    );
  });

  it('books nothing twice and leaves no empty trip behind', async () => {
    const ctx = fakeCtx();
    const flightIds = (await preview(ctx)).trips[0].flights.map((f) => f.id);
    await importTrip(ctx, { flightIds, title: 'London' });

    assert.ok((await preview(ctx)).trips[0].flights.every((f) => f.duplicate));
    assert.deepEqual(await importTrip(ctx, { flightIds, title: 'Again' }), {
      ok: true,
      tripId: null,
      created: 0,
      duplicates: 2,
      failed: [],
    });
    assert.equal(ctx.stored.trips.length, 1);
  });

  it('recognises a flight another importer booked as one multi-leg booking', async () => {
    const ctx = fakeCtx({
      reservations: [
        {
          type: 'flight',
          reservation_time: '2019-05-01T09:00',
          metadata: JSON.stringify({ legs: [{ flight_number: 'TT 1001' }] }),
          endpoints: [
            { sequence: 0, code: 'AMS', local_date: '2019-05-01' },
            { sequence: 1, code: 'LHR', local_date: '2019-05-01' },
          ],
        },
        { type: 'flight', reservation_time: '2019-05-04', metadata: '{"flight_number":"TT1002"}', endpoints: [] },
      ],
    });
    const [london] = (await preview(ctx)).trips;
    assert.deepEqual(london.flights.map((f) => f.duplicate), [true, true]);
  });

  it('refuses a trip that does not cover the flights', async () => {
    const ctx = fakeCtx({ trips: [{ id: 7, title: 'Other', start_date: '2020-01-01', end_date: '2020-01-02' }] });
    const flightIds = (await preview(ctx)).trips[0].flights.map((f) => f.id);
    assert.deepEqual(await importTrip(ctx, { flightIds, tripId: 7 }), { ok: false, error: 'trip-does-not-cover' });
    assert.equal(ctx.stored.reservations.length, 0);
  });

  it('waits out the rate limit', async () => {
    const ctx = fakeCtx({ throttled: 2 });
    const flightIds = (await preview(ctx)).trips[0].flights.map((f) => f.id);
    assert.equal((await importTrip(ctx, { flightIds, title: 'London' })).created, 2);
  });

  it('refuses another kind of file and an empty choice', async () => {
    assert.deepEqual(await preview(fakeCtx(), { csv: 'x,y' }), { ok: false, error: 'not-flightdiary' });
    assert.deepEqual(await importTrip(fakeCtx(), { flightIds: [] }), { ok: false, error: 'nothing-selected' });
  });
});
