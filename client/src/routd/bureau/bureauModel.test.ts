import type { RoutdAgencyTrip } from '@trek/shared';
import { describe, expect, it } from 'vitest';
import { deliveryMessage, filterTrips, formatPeriod, todayIso, tripPhase } from './bureauModel';
import { fitInside } from './logoImage';

const trip = (over: Partial<RoutdAgencyTrip>): RoutdAgencyTrip => ({
  tripId: 1,
  title: 'Toscane',
  startDate: '2027-05-15',
  endDate: '2027-05-24',
  status: 'geboekt',
  clientId: 7,
  clientName: 'Carla de Vries',
  invited: true,
  ...over,
});

describe('tripPhase', () => {
  it('FE-ROUTD-MODEL-001: an offer stays an offer, whatever its dates', () => {
    expect(tripPhase(trip({ status: 'offerte' }), '2027-06-01')).toBe('offerte');
  });

  it('FE-ROUTD-MODEL-002: a booked trip is geboekt, onderweg or afgerond by its dates', () => {
    expect(tripPhase(trip({}), '2027-05-14')).toBe('geboekt');
    expect(tripPhase(trip({}), '2027-05-15')).toBe('onderweg');
    expect(tripPhase(trip({}), '2027-05-24')).toBe('onderweg');
    expect(tripPhase(trip({}), '2027-05-25')).toBe('afgerond');
    expect(tripPhase(trip({ startDate: null, endDate: null }), '2027-05-25')).toBe('geboekt');
  });
});

describe('filterTrips', () => {
  const trips = [trip({}), trip({ tripId: 2, title: 'IJsland', clientId: 8, clientName: 'Piet', status: 'offerte' })];
  const filter = { query: '', phase: 'all' as const, clientId: null };

  it('FE-ROUTD-MODEL-003: filters on title or client name, status and client', () => {
    const ids = (over: object) => filterTrips(trips, { ...filter, ...over }, '2027-01-02').map((t) => t.tripId);
    expect(ids({})).toEqual([1, 2]);
    expect(ids({ query: 'carla' })).toEqual([1]);
    expect(ids({ query: 'ijs' })).toEqual([2]);
    expect(ids({ phase: 'offerte' })).toEqual([2]);
    expect(ids({ clientId: 8 })).toEqual([2]);
  });
});

describe('trip order', () => {
  it('FE-ROUTD-MODEL-007: shows who is away first, then what is coming, then what is over', () => {
    const booked = (tripId: number, startDate: string | null, endDate: string | null) =>
      trip({ tripId, startDate, endDate });
    const trips = [
      booked(1, '2026-10-01', '2026-10-08'),
      booked(2, '2026-12-18', '2026-12-21'),
      booked(3, null, null),
      booked(4, '2027-07-03', '2027-07-12'),
      trip({ tripId: 5, startDate: '2027-05-15', endDate: '2027-05-24', status: 'offerte' }),
      booked(6, '2026-12-28', '2027-01-06'),
    ];
    const ordered = filterTrips(trips, { query: '', phase: 'all', clientId: null }, '2027-01-02');
    expect(ordered.map((t) => t.tripId)).toEqual([6, 5, 4, 3, 2, 1]);
  });
});

describe('formatting', () => {
  it('FE-ROUTD-MODEL-004: writes periods the Dutch way', () => {
    expect(formatPeriod('2027-05-15', '2027-05-24')).toBe('15 mei 2027 – 24 mei 2027');
    expect(formatPeriod('2027-05-15', '2027-05-15')).toBe('15 mei 2027');
    expect(formatPeriod(null, '2027-05-15')).toBe('Nog geen data');
    expect(todayIso(new Date(2027, 0, 2))).toBe('2027-01-02');
  });

  it('FE-ROUTD-MODEL-005: says how an invitation went', () => {
    expect(deliveryMessage('email')).toBe('De uitnodiging is gemaild.');
    expect(deliveryMessage('log')).toContain('niet ingesteld');
    expect(deliveryMessage('failed')).toContain('mislukt');
    expect(deliveryMessage('not_needed')).toContain('al inloggen');
  });

  it('FE-ROUTD-MODEL-006: shrinks a logo to fit and never enlarges it', () => {
    expect(fitInside(1200, 400, 600, 200)).toEqual({ width: 600, height: 200 });
    expect(fitInside(100, 100, 600, 200)).toEqual({ width: 100, height: 100 });
    expect(fitInside(300, 900, 600, 200)).toEqual({ width: 67, height: 200 });
  });
});
