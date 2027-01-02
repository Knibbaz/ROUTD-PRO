import type { RoutdAgencyTrip } from '@trek/shared';
import { describe, expect, it } from 'vitest';
import {
  countByPhase,
  deliveryMessage,
  filterFromParams,
  filterTrips,
  formatPeriod,
  formatToday,
  greeting,
  leavingSoon,
  todayIso,
  tripPhase,
  tripProgress,
  upcomingTrips,
} from './bureauModel';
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

describe('the overview', () => {
  const trips = [
    trip({ tripId: 1, startDate: '2027-05-15', endDate: '2027-05-24' }),
    trip({ tripId: 2, startDate: '2027-01-20', endDate: '2027-01-27' }),
    trip({ tripId: 3, startDate: '2027-01-10', endDate: '2027-01-12', status: 'offerte' }),
    trip({ tripId: 4, startDate: '2027-01-01', endDate: '2027-01-08' }),
    trip({ tripId: 5, startDate: null, endDate: null }),
  ];

  it('FE-ROUTD-MODEL-010: counts the trips per phase', () => {
    expect(countByPhase(trips, '2027-01-02')).toEqual({ offerte: 1, geboekt: 3, onderweg: 1, afgerond: 0 });
  });

  it('FE-ROUTD-MODEL-011: lists departures, the next one first, and counts the booked ones within 30 days', () => {
    expect(upcomingTrips(trips, '2027-01-02').map((t) => t.tripId)).toEqual([3, 2, 1]);
    expect(leavingSoon(trips, '2027-01-02')).toBe(1);
  });

  it('FE-ROUTD-MODEL-012: says how far a trip has come', () => {
    expect(tripProgress(trips[3], '2027-01-03')).toEqual({ day: 3, days: 8 });
    expect(tripProgress(trips[4], '2027-01-03')).toBeNull();
    // Never before the first or after the last day.
    expect(tripProgress(trips[3], '2026-12-30')).toEqual({ day: 1, days: 8 });
    expect(tripProgress(trips[3], '2027-02-01')).toEqual({ day: 8, days: 8 });
  });

  it('FE-ROUTD-MODEL-013: greets by the time of day and writes the date in Dutch', () => {
    expect([greeting(9), greeting(13), greeting(20)]).toEqual(['Goedemorgen', 'Goedemiddag', 'Goedenavond']);
    expect(formatToday('2027-01-02')).toBe('Zaterdag 2 januari');
  });

  it('FE-ROUTD-MODEL-014: reads the filter a link carries', () => {
    expect(filterFromParams(new URLSearchParams('zoek=lucca&fase=onderweg&reiziger=7'))).toEqual({
      query: 'lucca',
      phase: 'onderweg',
      clientId: 7,
    });
    expect(filterFromParams(new URLSearchParams('fase=weg&reiziger=x'))).toEqual({
      query: '',
      phase: 'all',
      clientId: null,
    });
  });
});
