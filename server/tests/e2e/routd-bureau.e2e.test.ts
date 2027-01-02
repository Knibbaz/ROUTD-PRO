/**
 * The ROUTD management API (docs/routd-pro-ontwerp.md §4 "Beheer"): agencies
 * for the installation admin, clients, trips and house style for advisers, and
 * the invitations, end to end on the whole app.
 */
import { buildApp } from '../../src/bootstrap';
import { Users } from '../../src/db/entities/Users.entity';
import { MailerService } from '../../src/nest/notifications/mailer/mailer.service';
import { updateRows } from '../helpers/factories/rows';
import { makeAdmin, makeUser, type UserRow } from '../helpers/factories/users';
import { sessionCookie } from './harness';
import { MikroORM } from '@mikro-orm/core';
import type { INestApplication } from '@nestjs/common';

import type { Server } from 'node:http';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

let app: INestApplication;
let server: Server;
let orm: MikroORM;

/** An account that signed in with the password it set: setting one ends older sessions. */
interface Session {
  id: number;
  headers: { Cookie: string };
}

let admin: UserRow, ulla: UserRow, ben: UserRow;
let dora: Session;
let carla: Session;
let agencyA: number;
let agencyB: number;
let clientId: number;
let tripId: number;

const PASSWORD = 'Veilig-Wachtwoord-2027!';
const LOGO =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

const as = (user: UserRow) => ({ Cookie: sessionCookie(user.id) });
const api = () => request(server);

/** Runs `act` and returns the invitation links it printed (the tests have no SMTP). */
async function printedLinks<T>(act: () => Promise<T>): Promise<{ result: T; links: string[] }> {
  const lines: string[] = [];
  const write = vi.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
    lines.push(String(chunk));
    return true;
  });
  try {
    const result = await act();
    return { result, links: lines.flatMap((line) => /url: (\S+)/.exec(line)?.[1] ?? []) };
  } finally {
    write.mockRestore();
  }
}

/** Sets a password with the link of an invitation, through the core's own reset page API. */
async function setPassword(link: string): Promise<number> {
  const url = new URL(link);
  expect(url.pathname).toBe('/reset-password');
  const res = await api()
    .post('/api/auth/reset-password')
    .send({ token: url.searchParams.get('token'), new_password: PASSWORD });
  return res.status;
}

async function login(email: string): Promise<Session> {
  const res = await api().post('/api/auth/login').send({ email, password: PASSWORD });
  expect(res.status, email).toBe(200);
  const cookies = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
  return { id: res.body.user.id, headers: { Cookie: cookies.map((c) => c.split(';')[0]).join('; ') } };
}

beforeAll(async () => {
  app = await buildApp();
  server = app.getHttpServer() as Server;
  orm = app.get(MikroORM);
  admin = (await makeAdmin(orm, { username: 'root' })).user;
  ulla = (await makeUser(orm, { username: 'ulla' })).user;
  ben = (await makeUser(orm, { username: 'ben' })).user;
});

afterAll(async () => {
  await app?.close();
});

describe('ROUTD admin: agencies and advisers', () => {
  it('ROUTD-100: only the installation admin makes agencies', async () => {
    expect((await api().get('/api/routd/admin/agencies').set(as(ulla))).status).toBe(403);
    expect((await api().post('/api/routd/admin/agencies').set(as(ulla)).send({ name: 'X' })).status).toBe(403);

    const a = await api().post('/api/routd/admin/agencies').set(as(admin)).send({ name: 'Reisbureau Zon' });
    const b = await api().post('/api/routd/admin/agencies').set(as(admin)).send({ name: 'Reisbureau Maan' });
    expect([a.status, b.status]).toEqual([201, 201]);
    agencyA = a.body.id;
    agencyB = b.body.id;
  });

  it('ROUTD-101: a new adviser gets a link that sets their password in the core', async () => {
    const url = `/api/routd/admin/agencies/${agencyA}/advisers`;
    const { result: res, links } = await printedLinks(() =>
      api().post(url).set(as(admin)).send({ name: 'Dora Dijk', email: 'dora@zon.nl' }),
    );
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ delivery: 'log', link: links[0] });

    expect(await setPassword(links[0])).toBe(200);
    dora = await login('dora@zon.nl');

    const list = await api().get('/api/routd/admin/agencies').set(as(admin));
    expect(list.body.mailConfigured).toBe(false);
    expect(list.body.agencies.find((a: { id: number }) => a.id === agencyA).advisers).toEqual([
      { userId: dora.id, name: 'Dora Dijk', email: 'dora@zon.nl', role: 'owner' },
    ]);
  });

  it('ROUTD-102: an account that can sign in is added without a new link', async () => {
    await updateRows(orm, Users, { id: ben.id }, { login_count: 3 });
    const res = await api()
      .post(`/api/routd/admin/agencies/${agencyB}/advisers`)
      .set(as(admin))
      .send({ name: 'Ben', email: ben.email });
    expect(res.body).toEqual({ delivery: 'not_needed', link: null });
  });

  it('ROUTD-103: an unknown agency is 404 and a second agency for an adviser 409', async () => {
    const add = (agencyId: number) =>
      api()
        .post(`/api/routd/admin/agencies/${agencyId}/advisers`)
        .set(as(admin))
        .send({ name: 'Ben', email: ben.email });
    expect((await add(999_999)).status).toBe(404);
    expect((await add(agencyA)).status).toBe(409);
  });
});

describe('ROUTD bureau: clients', () => {
  it('ROUTD-110: only advisers reach the management screen', async () => {
    const urls = ['/api/routd/bureau', '/api/routd/bureau/clients', '/api/routd/bureau/trips'];
    const answers = await Promise.all(urls.map((url) => api().get(url).set(as(ulla))));
    expect(answers.map((res) => res.status)).toEqual([404, 404, 404]);
    expect((await api().get('/api/routd/bureau')).status).toBe(401);

    const mine = await api().get('/api/routd/bureau').set(dora.headers);
    expect(mine.body).toMatchObject({ agency: { id: agencyA, name: 'Reisbureau Zon' }, role: 'owner' });
  });

  it('ROUTD-111: a new client is invited on their own address, unseen by the adviser', async () => {
    const { result: res, links } = await printedLinks(() =>
      api()
        .post('/api/routd/bureau/clients')
        .set(dora.headers)
        .send({ name: 'Carla de Vries', email: 'carla@voorbeeld.nl', note: 'Toscane' }),
    );
    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      client: {
        userId: expect.any(Number),
        name: 'Carla de Vries',
        email: 'carla@voorbeeld.nl',
        note: 'Toscane',
        tripCount: 0,
        activated: false,
      },
      delivery: 'log',
    });
    expect(JSON.stringify(res.body)).not.toContain('token');
    clientId = res.body.client.userId;

    expect(await setPassword(links[0])).toBe(200);
    carla = await login('carla@voorbeeld.nl');
    expect(carla.id).toBe(clientId);
    const list = await api().get('/api/routd/bureau/clients').set(dora.headers);
    expect(list.body.clients).toMatchObject([{ userId: clientId, activated: true }]);
  });

  it('ROUTD-112: the invitation goes out by mail when SMTP is set up', async () => {
    const mailer = app.get(MailerService);
    const configured = vi.spyOn(mailer, 'isSmtpConfigured').mockResolvedValue(true);
    const send = vi.spyOn(mailer, 'sendStandaloneEmail').mockResolvedValue(true);
    try {
      const res = await api()
        .post('/api/routd/bureau/clients')
        .set(dora.headers)
        .send({ name: 'Piet Post', email: 'piet@voorbeeld.nl' });
      expect(res.body.delivery).toBe('email');
      expect(send).toHaveBeenCalledWith(
        'piet@voorbeeld.nl',
        expect.objectContaining({
          lang: 'nl',
          subject: 'Reisbureau Zon nodigt je uit',
          cta: { label: 'Wachtwoord instellen', href: expect.stringContaining('/reset-password?token=') },
        }),
      );
      expect(JSON.stringify(res.body)).not.toContain('reset-password');
    } finally {
      configured.mockRestore();
      send.mockRestore();
    }
  });

  it('ROUTD-113: an address that is no address, or an adviser as client, is refused', async () => {
    const add = (body: object) => api().post('/api/routd/bureau/clients').set(dora.headers).send(body);
    expect((await add({ name: 'X', email: 'geen-adres' })).status).toBe(400);
    expect((await add({ name: '', email: 'x@voorbeeld.nl' })).status).toBe(400);
    expect((await add({ name: 'Dora', email: 'dora@zon.nl' })).status).toBe(409);
  });
});

describe('ROUTD bureau: trips', () => {
  it('ROUTD-120: a new trip is an offer the client does not see yet', async () => {
    const res = await api()
      .post('/api/routd/bureau/trips')
      .set(dora.headers)
      .send({ title: 'Toscane', startDate: '2027-05-01', endDate: '2027-05-04', clientId });
    expect(res.status).toBe(201);
    expect(res.body.trip).toMatchObject({
      title: 'Toscane',
      startDate: '2027-05-01',
      endDate: '2027-05-04',
      status: 'offerte',
      clientId,
      clientName: 'Carla de Vries',
      invited: false,
    });
    tripId = res.body.trip.tripId;
    expect((await api().get(`/api/trips/${tripId}`).set(carla.headers)).status).toBe(404);
  });

  it('ROUTD-121: once invited the client sees it, and the status can change', async () => {
    const { result: invite, links } = await printedLinks(() =>
      api().post(`/api/routd/bureau/trips/${tripId}/invite`).set(dora.headers),
    );
    // carla has signed in before, so the link goes to the trip.
    expect(invite.body).toEqual({ delivery: 'log' });
    expect(links[0]).toContain(`/trips/${tripId}`);
    expect((await api().get(`/api/trips/${tripId}`).set(carla.headers)).status).toBe(200);

    const booked = await api().patch(`/api/routd/bureau/trips/${tripId}`).set(dora.headers).send({ status: 'geboekt' });
    expect(booked.body.trip).toMatchObject({ status: 'geboekt', invited: true });
    const list = await api().get('/api/routd/bureau/trips').set(dora.headers);
    expect(list.body.trips).toMatchObject([{ tripId, status: 'geboekt' }]);
  });

  it('ROUTD-122: another agency cannot read or change it', async () => {
    expect((await api().get('/api/routd/bureau/trips').set(as(ben))).body.trips).toEqual([]);
    const patch = await api().patch(`/api/routd/bureau/trips/${tripId}`).set(as(ben)).send({ status: 'offerte' });
    expect(patch.status).toBe(404);
    expect((await api().post(`/api/routd/bureau/trips/${tripId}/invite`).set(as(ben))).status).toBe(404);
    expect((await api().post(`/api/routd/bureau/clients/${clientId}/invite`).set(as(ben))).status).toBe(404);
  });

  it('ROUTD-123: a client is linked once, never swapped', async () => {
    const empty = await api().post('/api/routd/bureau/trips').set(dora.headers).send({ title: 'Voorbeeldreis' });
    const id = empty.body.trip.tripId;
    expect((await api().post(`/api/routd/bureau/trips/${id}/invite`).set(dora.headers)).status).toBe(400);
    const linked = await api().patch(`/api/routd/bureau/trips/${id}`).set(dora.headers).send({ clientId });
    expect(linked.body.trip).toMatchObject({ clientId, invited: false });
    const piet = (await api().get('/api/routd/bureau/clients').set(dora.headers)).body.clients.find(
      (c: { email: string }) => c.email === 'piet@voorbeeld.nl',
    );
    const swap = await api().patch(`/api/routd/bureau/trips/${id}`).set(dora.headers).send({ clientId: piet.userId });
    expect(swap.status).toBe(409);
  });

  it('ROUTD-124: dates must be in order and the client the agency’s own', async () => {
    const create = (body: object) => api().post('/api/routd/bureau/trips').set(dora.headers).send(body);
    expect((await create({ title: 'X', startDate: '2027-05-04', endDate: '2027-05-01' })).status).toBe(400);
    expect((await create({ title: 'X', clientId: ulla.id })).status).toBe(404);
    expect((await create({ title: ' ' })).status).toBe(400);
  });
});

describe('ROUTD bureau: house style', () => {
  const style = {
    name: 'Zon Reizen',
    logo: LOGO,
    color: '#0F766E',
    contactName: 'Dora Dijk',
    contactEmail: 'dora@zon.nl',
    contactPhone: '030-1234567',
    emergencyPhone: '06-12345678',
  };

  it('ROUTD-130: the owner sets it and the client sees it', async () => {
    const res = await api().put('/api/routd/bureau').set(dora.headers).send(style);
    expect(res.status).toBe(200);
    expect(res.body.agency).toEqual({ id: agencyA, ...style });
    const mine = await api().get('/api/routd/my/agencies').set(carla.headers);
    expect(mine.body.agencies).toMatchObject([{ id: agencyA, ...style }]);
  });

  it('ROUTD-131: another adviser cannot, and an SVG or a colour name is refused', async () => {
    const eva = (await makeUser(orm, { username: 'eva', email: 'eva@zon.nl' })).user;
    await updateRows(orm, Users, { id: eva.id }, { login_count: 1 });
    await api()
      .post(`/api/routd/admin/agencies/${agencyA}/advisers`)
      .set(as(admin))
      .send({ name: 'Eva', email: eva.email });
    expect((await api().put('/api/routd/bureau').set(as(eva)).send(style)).status).toBe(403);

    const put = (body: object) => api().put('/api/routd/bureau').set(dora.headers).send(body);
    expect((await put({ ...style, logo: 'data:image/svg+xml;base64,PHN2Zz4=' })).status).toBe(400);
    expect((await put({ ...style, color: 'teal' })).status).toBe(400);
  });
});

describe('ROUTD context: which navigation an account gets', () => {
  const context = (headers: { Cookie: string }) => api().get('/api/routd/my/context').set(headers);

  it('ROUTD-135: an adviser, a client and anyone else each get their own answer', async () => {
    const brand = { id: agencyA, name: expect.any(String), logo: expect.anything(), color: expect.anything() };
    expect((await context(dora.headers)).body).toEqual({
      name: 'Dora Dijk',
      advising: { agency: brand, role: 'owner' },
      clientOf: [],
    });
    expect((await context(carla.headers)).body).toEqual({ name: 'Carla de Vries', advising: null, clientOf: [brand] });
    expect((await context(as(ulla))).body).toEqual({ name: 'ulla', advising: null, clientOf: [] });
    expect((await api().get('/api/routd/my/context')).status).toBe(401);
  });
});

describe('ROUTD bureau: limits', () => {
  it('ROUTD-140: invitations are rate limited per adviser', async () => {
    const url = `/api/routd/bureau/clients/${clientId}/invite`;
    const { result: statuses } = await printedLinks(() =>
      Promise.all(Array.from({ length: 31 }, async () => (await api().post(url).set(dora.headers)).status)),
    );
    expect(statuses).toContain(200);
    expect(statuses).toContain(429);
  });
});
