/**
 * ROUTD demo trip: seed-demo-trip writes "10 dagen Toscane & Cinque Terre" for
 * one account through the real services on the whole app, all of it or nothing.
 */
import { DayNotes } from '../../src/db/entities/DayNotes.entity';
import { Places } from '../../src/db/entities/Places.entity';
import { Reservations } from '../../src/db/entities/Reservations.entity';
import { Trips } from '../../src/db/entities/Trips.entity';
import { AccommodationsService } from '../../src/nest/accommodations/accommodations.service';
import { withRequestContext } from '../../src/nest/database/request-context';
import { DaysService } from '../../src/nest/days/days.service';
import { ReservationsService } from '../../src/nest/reservations/reservations.service';
import { DEMO_DAYS } from '../../src/routd/demo-trip/demo-trip.data';
import { parseSeedArgs, runSeedCommand } from '../../src/routd/demo-trip/seed-demo-trip';
import { countRows, findRows } from '../helpers/factories/rows';
import { makeUser } from '../helpers/factories/users';
import { resetDatabase } from '../helpers/reset-database';
import { bootTestApp } from '../helpers/test-app';
import { MikroORM } from '@mikro-orm/core';
import type { TestingModule } from '@nestjs/testing';

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';

const ARGS = ['--email', 'bureau@example.com', '--agency', 'Reisbureau De Wereld', '--emergency', '+31 20 123 45 67'];

let app: TestingModule;
let orm: MikroORM;
let output: MockInstance[] = [];
let printed = '';

/** The command on the booted app, which the suite keeps open for the next case. */
const seed = (argv: string[]) => runSeedCommand(argv, async () => ({ app, close: async () => {} }));

const read = <T>(fn: () => Promise<T>): Promise<T> => withRequestContext(orm, fn);

beforeAll(async () => {
  app = await bootTestApp();
  orm = app.get(MikroORM);
}, 60_000);

beforeEach(async () => {
  await resetDatabase(orm);
  printed = '';
  output = [process.stdout, process.stderr].map((stream) =>
    vi.spyOn(stream, 'write').mockImplementation((chunk) => {
      printed += String(chunk);
      return true;
    }),
  );
});

afterEach(() => {
  output.forEach((spy) => spy.mockRestore());
});

/** An account with the demo trip, and the trip's days as the planner reads them. */
async function seeded() {
  // The address is matched the way a login matches it: ignoring case.
  const { user } = await makeUser(orm, { email: 'Bureau@example.com' });
  expect(await seed(ARGS)).toBe(0);
  const [trip] = await findRows(orm, Trips);
  const { days } = await read(() => app.get(DaysService).list(trip.id));
  return { user, trip, days };
}

describe('parseSeedArgs', () => {
  it('needs an email and takes nothing it does not know', () => {
    expect(parseSeedArgs([])).toBeNull();
    expect(parseSeedArgs(['--email'])).toBeNull();
    expect(parseSeedArgs(['--email', 'a@example.com', '--password', 'x'])).toBeNull();
  });

  it('fills in a name and an obviously fake number when they are left out', () => {
    expect(parseSeedArgs(['--email', 'a@example.com'])).toEqual({
      email: 'a@example.com',
      agencyName: 'ROUTD',
      emergencyNumber: '+31 20 000 00 00',
    });
  });
});

describe('seed-demo-trip', () => {
  it('gives the account the ten days from 15 May 2027', async () => {
    const { user, trip, days } = await seeded();

    expect(await countRows(orm, Trips)).toBe(1);
    expect(trip).toMatchObject({
      user_id: user.id,
      title: '10 dagen Toscane & Cinque Terre',
      start_date: '2027-05-15',
      end_date: '2027-05-24',
      currency: 'EUR',
      reminder_days: 0,
    });
    expect(days.map((day) => day.date)).toEqual(Array.from({ length: 10 }, (_, i) => `2027-05-${15 + i}`));
    expect(days.map((day) => day.title)).toEqual(DEMO_DAYS.map((day) => day.title));
    expect(printed).toContain(`Demo trip ${trip.id} created for bureau@example.com`);
  });

  it('plans the stops in the order of each day, the night where its check-in puts it', async () => {
    const { days } = await seeded();

    expect(days.map((day) => day.assignments.map((assignment) => assignment.place.name))).toEqual([
      ['Hotel Demo Firenze', 'Mercato Centrale'],
      ['Galleria degli Uffizi', 'Duomo di Firenze'],
      ['Ponte Vecchio', 'Oltrarno: Piazza Santo Spirito', 'Piazzale Michelangelo'],
      ['Greve in Chianti', 'Agriturismo Demo Le Colline'],
      ['Piazza del Campo', 'Duomo di Siena'],
      ['Pienza', 'Montalcino', 'San Quirico d’Orcia (fotostop)'],
      ['Stadsmuren van Lucca', 'Appartement Demo Levanto'],
      ['Monterosso al Mare', 'Vernazza'],
      ['Manarola', 'Riomaggiore'],
      ['Toren van Pisa'],
    ]);
    const places = await findRows(orm, Places);
    expect(places.filter((place) => place.category_id === null)).toEqual([]);
  });

  it('opens with the welcome of the adviser, naming the agency and its emergency number', async () => {
    const { days } = await seeded();

    const [welcome] = [...days[0].notes_items].sort((a, b) => Number(a.sort_order) - Number(b.sort_order));
    expect(welcome.text).toContain('Welkom in Toscane');
    expect(welcome.text).toContain('+31 20 123 45 67');
    expect(welcome.text).toContain('Reisbureau De Wereld');

    const notes = await findRows(orm, DayNotes);
    expect(notes).toHaveLength(DEMO_DAYS.flatMap((day) => day.notes).length);
    // No placeholder left over, and none past what the note editor accepts.
    expect(notes.filter((note) => note.text.includes('{') || note.text.length > 500)).toEqual([]);
  });

  it('books three stays, two flights and the hire car, all marked as examples', async () => {
    const { trip, days } = await seeded();

    const stays = await read(async () => app.get(AccommodationsService).list(trip.id));
    expect(stays.map((stay) => [stay.start_day_id, stay.end_day_id])).toEqual([
      [days[0].id, days[3].id],
      [days[3].id, days[6].id],
      [days[6].id, days[9].id],
    ]);

    const bookings = await read(() => app.get(ReservationsService).list(trip.id));
    expect(bookings.map((booking) => booking.type).sort()).toEqual([
      'car',
      'flight',
      'flight',
      'hotel',
      'hotel',
      'hotel',
    ]);
    expect(bookings.filter((booking) => !String(booking.confirmation_number).startsWith('BV-DEMO-'))).toEqual([]);
    expect(bookings.filter((booking) => booking.status !== 'confirmed')).toEqual([]);

    const byReference = (reference: string) => bookings.find((booking) => booking.confirmation_number === reference);
    expect(byReference('BV-DEMO-AUTO')).toMatchObject({ day_id: days[3].id, end_day_id: days[6].id });
    expect(byReference('BV-DEMO-FL-HEEN')).toMatchObject({
      day_id: days[0].id,
      endpoints: [{ code: 'AMS' }, { code: 'FLR' }],
    });
    expect(byReference('BV-DEMO-FL-TERUG')).toMatchObject({
      day_id: days[9].id,
      endpoints: [{ code: 'PSA' }, { code: 'AMS' }],
    });
  });

  it('refuses an email no account has, and writes nothing', async () => {
    expect(await seed(['--email', 'nobody@example.com'])).toBe(1);

    expect(printed).toContain('No account with the email nobody@example.com');
    expect(await countRows(orm, Trips)).toBe(0);
  });

  it('prints the usage and boots nothing without an email', async () => {
    const boot = vi.fn();

    expect(await runSeedCommand([], boot)).toBe(1);

    expect(boot).not.toHaveBeenCalled();
    expect(printed).toContain('Usage: seed-demo-trip');
  });

  it('leaves nothing behind when a booking fails halfway', async () => {
    await makeUser(orm, { email: 'bureau@example.com' });
    const failing = vi
      .spyOn(app.get(ReservationsService), 'create')
      .mockRejectedValueOnce(new Error('booking refused'));

    await expect(seed(ARGS)).rejects.toThrow('booking refused');

    // The days, stops, notes and hotel bookings written before it are gone too.
    const written = [Trips, Places, DayNotes, Reservations];
    const left = await Promise.all(written.map((entity) => countRows<object>(orm, entity)));
    expect(left).toEqual([0, 0, 0, 0]);
    failing.mockRestore();
  });
});
