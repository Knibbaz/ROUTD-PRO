'use strict';

const { existingSignatures, isDuplicate, remember, toReservation } = require('./bookings');
const { parseFlightDiary } = require('./flightdiary');
const { describeTrip, groupTrips, span, suggestHomeAirports } = require('./trips');

const TAG = 'Flightradar24';

const ok = (body) => ({ status: 200, body: { ok: true, ...body } });
// A refusal is a 200 too: the page only learns the status line of a failed call, not the reason.
const refuse = (error) => ({ status: 200, body: { ok: false, error } });

/** The host throttles a plugin's calls; an import of a long trip can reach that. */
async function paced(call) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await call();
    } catch (error) {
      if (attempt >= 6 || !/rate limit/i.test(String(error?.message))) throw error;
      await new Promise((resolve) => setTimeout(resolve, 300 * attempt));
    }
  }
}

const covers = (trip, start, end) =>
  Boolean(trip.start_date && trip.end_date && trip.start_date <= start && trip.end_date >= end);

const airportCodes = (value) =>
  String(value ?? '')
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter((code) => code.length === 3);

const summary = (flight, duplicate) => ({
  id: flight.id,
  number: flight.number,
  date: flight.date,
  depTime: flight.depTime,
  arrDate: flight.arrDate,
  arrTime: flight.arrTime,
  from: { code: flight.from.code, city: flight.from.city, was: flight.from.was },
  to: { code: flight.to.code, city: flight.to.city, was: flight.to.was },
  unmapped: flight.from.lat === null || flight.to.lat === null,
  duplicate,
});

async function preview(req, ctx) {
  const body = req.body ?? {};
  const parsed = parseFlightDiary(body.csv);
  if (!parsed) return refuse('not-flightdiary');

  const asked = airportCodes(body.home);
  const home = new Set(asked.length > 0 ? asked : suggestHomeAirports(parsed.flights));
  const lang = body.lang === 'nl' ? 'nl' : 'en';
  const mine = await paced(() => ctx.trips.listMine());
  const known = existingSignatures(await paced(() => ctx.reservations.listMine()));

  const trips = groupTrips(parsed.flights, home).map((flights) => {
    const about = describeTrip(flights, home, lang);
    return {
      ...about,
      matches: mine.filter((t) => covers(t, about.start, about.end)).map((t) => ({ id: t.id, title: t.title })),
      flights: flights.map((f) => summary(f, isDuplicate(f, known))),
    };
  });
  return ok({ home: [...home], trips, skipped: parsed.skipped, flightCount: parsed.flights.length });
}

/** One trip per call, so a long logbook stays within the route's time limit. */
async function importTrip(req, ctx) {
  const body = req.body ?? {};
  const parsed = parseFlightDiary(body.csv);
  if (!parsed) return refuse('not-flightdiary');

  const wanted = new Set(Array.isArray(body.flightIds) ? body.flightIds : []);
  const selected = parsed.flights.filter((f) => wanted.has(f.id));
  if (selected.length === 0) return refuse('nothing-selected');

  const known = existingSignatures(await paced(() => ctx.reservations.listMine()));
  const fresh = selected.filter((flight) => {
    if (isDuplicate(flight, known)) return false;
    remember(flight, known);
    return true;
  });
  const duplicates = selected.length - fresh.length;
  // Nothing new: do not leave an empty trip behind.
  if (fresh.length === 0) return ok({ tripId: null, created: 0, duplicates, failed: [] });

  const { start, end } = span(selected);
  let tripId = Number(body.tripId) || null;
  if (tripId) {
    const target = (await paced(() => ctx.trips.listMine())).find((t) => t.id === tripId);
    if (!target || !covers(target, start, end)) return refuse('trip-does-not-cover');
  } else {
    const title = String(body.title ?? '').trim().slice(0, 200);
    if (!title) return refuse('no-title');
    const trip = await paced(() => ctx.trips.create({ title, start_date: start, end_date: end, tags: [TAG] }));
    tripId = trip.id;
  }

  let created = 0;
  const failed = [];
  for (const flight of fresh) {
    try {
      await paced(() => ctx.reservations.create(tripId, toReservation(flight)));
      created++;
    } catch (error) {
      ctx.log?.error?.(`flight ${flight.number ?? flight.id} was not booked: ${error?.message}`);
      failed.push({ flight: flight.number ?? `${flight.from.code}-${flight.to.code}`, message: String(error?.message) });
    }
  }
  return ok({ tripId, created, duplicates, failed });
}

module.exports = {
  routes: [
    { method: 'POST', path: '/preview', auth: true, handler: preview },
    { method: 'POST', path: '/import', auth: true, handler: importTrip },
  ],
};
