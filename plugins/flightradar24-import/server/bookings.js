'use strict';

// A flight as a TREK booking, and how to tell it is already there. A plugin cannot set the
// external id of a booking, so the comparison is on what the booking says.

const clean = (number) => String(number ?? '').replace(/\s+/g, '').toUpperCase() || null;

function toReservation(flight) {
  const { from, to } = flight;
  const metadata = {};
  if (flight.airline) metadata.airline = flight.airline;
  if (flight.number) metadata.flight_number = flight.number;
  if (flight.aircraft) metadata.aircraft = flight.aircraft;
  if (flight.registration) metadata.aircraft_reg = flight.registration;
  if (flight.seat) metadata.seat = flight.seat;
  if (flight.seatClass) metadata.seat_class = flight.seatClass;
  if (flight.reason) metadata.flight_reason = flight.reason;

  const endpoint = (airport, role, sequence, date, time) => ({
    role,
    sequence,
    name: airport.name,
    code: airport.code,
    lat: airport.lat,
    lng: airport.lng,
    timezone: airport.tz,
    local_date: date,
    local_time: time,
  });
  const mappable = from.lat !== null && to.lat !== null;

  return {
    title: `${from.city ?? from.code} → ${to.city ?? to.code}`,
    type: 'flight',
    status: 'confirmed',
    reservation_time: flight.depTime ? `${flight.date}T${flight.depTime}` : flight.date,
    reservation_end_time: flight.arrTime ? `${flight.arrDate}T${flight.arrTime}` : null,
    notes: flight.note,
    metadata,
    needs_review: !mappable || !flight.depTime,
    ...(mappable && {
      endpoints: [
        endpoint(from, 'from', 0, flight.date, flight.depTime),
        endpoint(to, 'to', 1, flight.arrDate, flight.arrTime),
      ],
    }),
  };
}

/** By route and day, and by flight number, departure airport and day. */
function signatures(from, to, date, number) {
  const keys = [];
  if (date && from && to) keys.push(`route:${from}-${to}@${date}`);
  if (date && from && number) keys.push(`number:${number}:${from}@${date}`);
  return keys;
}

function readMetadata(value) {
  if (value && typeof value === 'object') return value;
  try {
    return JSON.parse(value) ?? {};
  } catch {
    return {};
  }
}

/** Every flight the user's bookings already hold, leg by leg. */
function existingSignatures(reservations) {
  const known = new Set();
  for (const reservation of reservations) {
    if (reservation.type !== 'flight') continue;
    const metadata = readMetadata(reservation.metadata);
    const day = reservation.reservation_time?.slice(0, 10) ?? null;
    const points = [...(reservation.endpoints ?? [])].sort((a, b) => a.sequence - b.sequence);
    for (let i = 0; i + 1 < points.length; i++) {
      const number = clean(metadata.legs?.[i]?.flight_number ?? metadata.flight_number);
      const date = points[i].local_date ?? day;
      for (const key of signatures(points[i].code, points[i + 1].code, date, number)) known.add(key);
    }
    // A hand-made booking without a route still names its flight.
    const number = clean(metadata.flight_number);
    if (points.length < 2 && number && day) known.add(`flight:${number}@${day}`);
  }
  return known;
}

const signaturesOf = (flight) => signatures(flight.from.code, flight.to.code, flight.date, flight.number);

const isDuplicate = (flight, known) =>
  signaturesOf(flight).some((key) => known.has(key)) ||
  (flight.number !== null && known.has(`flight:${flight.number}@${flight.date}`));

/** So a flight logged twice in one file is booked once. */
const remember = (flight, known) => signaturesOf(flight).forEach((key) => known.add(key));

module.exports = { toReservation, existingSignatures, isDuplicate, remember };
