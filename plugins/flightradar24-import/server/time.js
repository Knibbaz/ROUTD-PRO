'use strict';

const DAY_MS = 86_400_000;
const formatters = new Map();

function formatter(timeZone) {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
    formatters.set(timeZone, f);
  }
  return f;
}

const asUtc = (date, time) => Date.parse(`${date}T${time}:00Z`);

/** The wall clock in `timeZone` at the instant `ms`. */
function toLocal(ms, timeZone) {
  const p = Object.fromEntries(formatter(timeZone).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

/** The instant a wall clock in `timeZone` names. */
function toUtc(date, time, timeZone) {
  const wall = asUtc(date, time);
  let guess = wall;
  // Twice: the first correction can cross a daylight saving boundary.
  for (let i = 0; i < 2; i++) {
    const local = toLocal(guess, timeZone);
    guess += wall - asUtc(local.date, local.time);
  }
  return guess;
}

const addDays = (date, days) => new Date(asUtc(date, '00:00') + days * DAY_MS).toISOString().slice(0, 10);

const daysBetween = (from, to) => Math.round((asUtc(to, '00:00') - asUtc(from, '00:00')) / DAY_MS);

/** True for a real calendar date written YYYY-MM-DD. */
const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(asUtc(value, '00:00')) && addDays(value, 0) === value;

module.exports = { toLocal, toUtc, addDays, daysBetween, isDate };
