'use strict';

const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const { parseFlightDiary } = require('../server/flightdiary');
const { describeTrip, groupTrips, suggestHomeAirports } = require('../server/trips');
const { CSV } = require('./fixture');

const { flights, skipped } = parseFlightDiary(CSV);
const flight = (number) => flights.find((f) => f.number === number);

describe('reading the export', () => {
  it('puts the flights in flown order and reports the rows it cannot use', () => {
    assert.deepEqual(
      flights.map((f) => f.number),
      ['TT1001', 'TT1002', 'TT2001', 'TT2002', 'TT2003', 'TT2004', 'TT3001', 'TT4001', 'TT4002', 'TT5001'],
    );
    assert.deepEqual(skipped, [{ label: '2018-00-00 TT9999', reason: 'no-date' }]);
  });

  it('reads the details, quoted fields included', () => {
    const f = flight('TT1001');
    assert.equal(f.note, 'Window, "finally"');
    assert.equal(f.seat, '11C');
    assert.equal(f.seatType, 'aisle');
    assert.equal(f.seatClass, 'economy+');
    assert.equal(f.reason, 'leisure');
    assert.equal(f.airline, 'Test Air');
    assert.equal(f.aircraft, 'Airbus A320');
    assert.equal(f.from.city, 'Amsterdam');
  });

  it('derives the arrival date from the local times and the duration', () => {
    assert.equal(flight('TT1001').arrDate, '2019-05-01');
    assert.equal(flight('TT2001').arrDate, '2021-03-02');
    assert.equal(flight('TT2004').arrDate, '2021-03-16');
  });

  it('treats 00:00 on both sides as unknown times', () => {
    const f = flight('TT4001');
    assert.equal(f.depTime, null);
    assert.equal(f.arrTime, null);
    assert.equal(f.arrDate, '2023-06-01');
  });

  it('keeps a closed airport on the map', () => {
    assert.equal(flight('TT2002').to.code, 'REP');
    assert.notEqual(flight('TT2002').to.lat, null);
  });

  it('follows a renamed code by its ICAO without remarking on it', () => {
    const { to } = flight('TT3001');
    assert.equal(to.code, 'BSZ');
    assert.equal(to.was, undefined);
  });

  it('trusts the code over an outdated label and says so', () => {
    const { to } = flight('TT5001');
    assert.equal(to.city, 'Phnom Penh');
    assert.equal(to.was, 'Kratie (KTI/VDKT)');
  });

  it('refuses another kind of file', () => {
    assert.equal(parseFlightDiary('a,b,c\n1,2,3'), null);
    assert.equal(parseFlightDiary(''), null);
    assert.equal(parseFlightDiary(undefined), null);
  });
});

describe('grouping into trips', () => {
  const home = new Set(suggestHomeAirports(flights));
  const trips = groupTrips(flights, home);

  it('takes the airport of most years, with its neighbours, as home', () => {
    assert.deepEqual([...home].sort(), ['AMS', 'EIN']);
  });

  it('runs a trip from leaving home to landing there', () => {
    assert.deepEqual(
      trips.map((trip) => trip.map((f) => f.number)),
      [['TT1001', 'TT1002'], ['TT2001', 'TT2002', 'TT2003', 'TT2004'], ['TT3001'], ['TT4001', 'TT4002'], ['TT5001']],
    );
  });

  it('names a trip after where the time was spent', () => {
    const about = trips.map((trip) => describeTrip(trip, home, 'nl'));
    assert.deepEqual(about[1], {
      start: '2021-03-01',
      end: '2021-03-16',
      kind: 'return',
      title: 'Singapore & Cambodja · mrt 2021',
    });
    assert.equal(about[2].kind, 'outbound');
    assert.equal(about[2].title, 'Kirgizië · jul 2022');
  });
});
