'use strict';

// A logbook has flights and no trips: a trip runs from leaving home to landing there again.

const { daysBetween } = require('./time');

const HOME_RADIUS_KM = 250;
const MAX_GAP_DAYS = 90;
const MAX_TRIP_SPAN_DAYS = 365;

function distanceKm(a, b) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 12_742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** The airport used in the most years, and every other one in the log within reach of it. */
function suggestHomeAirports(flights) {
  const seen = new Map();
  for (const flight of flights) {
    for (const airport of [flight.from, flight.to]) {
      if (airport.lat === null) continue;
      const entry = seen.get(airport.code) ?? { airport, years: new Set(), count: 0 };
      entry.years.add(flight.date.slice(0, 4));
      entry.count++;
      seen.set(airport.code, entry);
    }
  }
  const ranked = [...seen.values()].sort((a, b) => b.years.size - a.years.size || b.count - a.count);
  if (ranked.length === 0) return [];
  const base = ranked[0].airport;
  return ranked.filter((e) => distanceKm(base, e.airport) <= HOME_RADIUS_KM).map((e) => e.airport.code);
}

/**
 * Flights must be in flown order. A trip closes on landing at home; it also closes when the next
 * flight leaves from home (the way back was not logged), or after a long gap from another airport.
 */
function groupTrips(flights, home) {
  const trips = [];
  let open = null;
  for (const flight of flights) {
    if (open) {
      const last = open[open.length - 1];
      const longGap = (flight.depMs - last.arrMs) / 86_400_000 > MAX_GAP_DAYS && flight.from.code !== last.to.code;
      if (home.has(flight.from.code) || longGap || daysBetween(open[0].date, flight.arrDate) > MAX_TRIP_SPAN_DAYS) {
        trips.push(open);
        open = null;
      }
    }
    open ??= [];
    open.push(flight);
    if (home.has(flight.to.code)) {
      trips.push(open);
      open = null;
    }
  }
  if (open) trips.push(open);
  return trips;
}

/** The first and last calendar day the flights touch. */
function span(flights) {
  const days = flights.flatMap((f) => [f.date, f.arrDate]).sort();
  return { start: days[0], end: days[days.length - 1] };
}

/** Countries by time spent there, counting stops of a day or more; without one, the far end. */
function visitedCountries(trip, home) {
  const hours = new Map();
  for (let i = 0; i + 1 < trip.length; i++) {
    const stay = (trip[i + 1].depMs - trip[i].arrMs) / 3_600_000;
    if (stay < 24) continue;
    for (const airport of [trip[i].to, trip[i + 1].from]) {
      if (airport.country && !home.has(airport.code)) {
        hours.set(airport.country, (hours.get(airport.country) ?? 0) + stay / 2);
      }
    }
  }
  if (hours.size > 0) return [...hours].sort((a, b) => b[1] - a[1]).map(([country]) => country);

  const origin = home.has(trip[0].from.code) ? trip[0].from : trip[trip.length - 1].to;
  const away = trip
    .flatMap((f) => [f.from, f.to])
    .filter((a) => a.country && !home.has(a.code))
    .map((a) => ({ country: a.country, km: origin.lat === null ? 0 : distanceKm(origin, a) }))
    .sort((a, b) => b.km - a.km);
  return away.length > 0 ? [away[0].country] : [];
}

function describeTrip(trip, home, lang) {
  const { start, end } = span(trip);
  const leaves = home.has(trip[0].from.code);
  const returns = home.has(trip[trip.length - 1].to.code);
  let kind = 'other';
  if (leaves && returns) kind = 'return';
  else if (leaves) kind = 'outbound';
  else if (returns) kind = 'inbound';

  const regions = new Intl.DisplayNames([lang], { type: 'region' });
  const countries = visitedCountries(trip, home).slice(0, 2).map((code) => regions.of(code));
  const route = `${trip[0].from.city ?? trip[0].from.code} → ${trip[trip.length - 1].to.city ?? trip[trip.length - 1].to.code}`;
  const month = new Intl.DateTimeFormat(lang, { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${start}T00:00:00Z`),
  );
  return { start, end, kind, title: `${countries.join(' & ') || route} · ${month}` };
}

module.exports = { suggestHomeAirports, groupTrips, describeTrip, span };
