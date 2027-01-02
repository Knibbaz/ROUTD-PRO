'use strict';

// Reads the CSV export of my.flightradar24.com. Times in it are local to each airport, there is
// no arrival date, and an empty time is written as 00:00:00.

const { findAirport } = require('./airports');
const { parseCsv } = require('./csv');
const { addDays, isDate, toLocal, toUtc } = require('./time');

const SEAT_TYPES = { 1: 'window', 2: 'middle', 3: 'aisle' };
const SEAT_CLASSES = { 1: 'economy', 2: 'business', 3: 'first', 4: 'economy+', 5: 'private' };
const REASONS = { 1: 'leisure', 2: 'business', 3: 'crew', 4: 'other' };
const REQUIRED = ['Date', 'Flight number', 'From', 'To'];

/** "City / Airport name (IATA/ICAO)" */
function readPlace(label) {
  const codes = /\(([A-Z0-9]{3})?\/([A-Z0-9]{4})?\)\s*$/i.exec(label);
  if (!codes || (!codes[1] && !codes[2])) return null;
  const [city, name] = label.slice(0, codes.index).trim().split(' / ');
  return {
    iata: codes[1]?.toUpperCase() ?? null,
    icao: codes[2]?.toUpperCase() ?? null,
    city: city || null,
    name: name || city || null,
  };
}

const shortCity = (city) => city?.split(/[,(]/)[0].trim() || null;

function resolvePlace(written) {
  const { airport, differs } = findAirport(written.iata, written.icao);
  if (!airport) {
    const code = written.iata ?? written.icao;
    return { code, name: written.name ?? code, city: written.city, country: null, lat: null, lng: null, tz: null };
  }
  const listed = shortCity(airport.city);
  // Another city under the same code means the export's label is out of date.
  const moved = differs && listed?.toLowerCase() !== written.city?.toLowerCase();
  return {
    code: airport.iata,
    name: airport.name,
    city: moved || !written.city ? listed : written.city,
    country: airport.country,
    lat: airport.lat,
    lng: airport.lng,
    tz: airport.tz,
    ...(moved && { was: `${written.city} (${written.iata}/${written.icao})` }),
  };
}

/** "18:20:00" -> "18:20" */
const readTime = (value) => /^([01]\d|2[0-3]):[0-5]\d/.exec(value)?.[0] ?? null;

function readDuration(value) {
  const parts = /^(\d+):([0-5]\d)/.exec(value);
  const minutes = parts ? Number(parts[1]) * 60 + Number(parts[2]) : 0;
  return minutes > 0 ? minutes : null;
}

/** The export has no arrival date: take the day that best fits the flown duration. */
function arrivalDate(date, time, timeZone, departureMs, duration) {
  let best = date;
  let bestScore = Infinity;
  for (const shift of [-1, 0, 1, 2]) {
    const candidate = addDays(date, shift);
    const elapsed = (toUtc(candidate, time, timeZone) - departureMs) / 60_000;
    let score = elapsed > 0 ? elapsed : Infinity;
    if (duration) score = Math.abs(elapsed - duration);
    if (score < bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
}

const withoutCodes = (value) => value.replace(/\s*\([^()]*\)\s*$/, '').trim() || null;

function readFlight(id, date, from, to, get) {
  const duration = readDuration(get('Duration'));
  let departure = readTime(get('Dep time'));
  let arrival = readTime(get('Arr time'));
  // 00:00 as the arrival is an empty field; both at 00:00 means neither time is known.
  if (arrival === '00:00') {
    if (departure === '00:00') departure = null;
    arrival = null;
  }

  const departureZone = from.tz ?? 'UTC';
  const arrivalZone = to.tz ?? 'UTC';
  // Noon for an unknown time keeps the flight on its own day when sorting.
  const departureMs = toUtc(date, departure ?? '12:00', departureZone);
  let arrivalAt = { date, time: null };
  if (departure && arrival) {
    arrivalAt = { date: arrivalDate(date, arrival, arrivalZone, departureMs, duration), time: arrival };
  } else if (departure && duration) {
    arrivalAt = toLocal(departureMs + duration * 60_000, arrivalZone);
  }
  const arrivalMs = arrivalAt.time
    ? toUtc(arrivalAt.date, arrivalAt.time, arrivalZone)
    : departureMs + (duration ?? 0) * 60_000;

  const aircraft = get('Aircraft');
  return {
    id,
    date,
    number: get('Flight number').replace(/\s+/g, '').toUpperCase() || null,
    from,
    to,
    depTime: departure,
    arrDate: arrivalAt.date,
    arrTime: arrivalAt.time,
    depMs: departureMs,
    arrMs: arrivalMs,
    airline: withoutCodes(get('Airline')),
    aircraft: withoutCodes(aircraft),
    registration: get('Registration') || null,
    seat: get('Seat number') || null,
    seatType: SEAT_TYPES[get('Seat type')] ?? null,
    seatClass: SEAT_CLASSES[get('Flight class')] ?? null,
    reason: REASONS[get('Flight reason')] ?? null,
    note: get('Note') || null,
  };
}

/** The export's flights in the order they were flown, or null when this is another file. */
function parseFlightDiary(text) {
  const [header, ...rows] = parseCsv(String(text ?? ''));
  const column = new Map((header ?? []).map((name, i) => [name.trim(), i]));
  if (!REQUIRED.every((name) => column.has(name))) return null;

  const flights = [];
  const skipped = [];
  rows.forEach((cells, index) => {
    const get = (name) => (column.has(name) ? (cells[column.get(name)] ?? '').trim() : '');
    const id = index + 1;
    const label = [get('Date'), get('Flight number')].filter(Boolean).join(' ');
    const from = readPlace(get('From'));
    const to = readPlace(get('To'));
    if (!isDate(get('Date'))) skipped.push({ label, reason: 'no-date' });
    else if (!from || !to) skipped.push({ label, reason: 'no-airport' });
    else flights.push(readFlight(id, get('Date'), resolvePlace(from), resolvePlace(to), get));
  });
  flights.sort((a, b) => a.depMs - b.depMs || a.id - b.id);
  return { flights, skipped };
}

module.exports = { parseFlightDiary };
