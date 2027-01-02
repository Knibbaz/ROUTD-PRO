/**
 * ROUTD privacy (docs/routd-pro-ontwerp.md §3.3 and §3.4), end to end on the
 * whole app: buildApp with the real guards, the ROUTD access interceptor and a
 * migrated temp database. The hard requirement: an adviser gets no unshared own
 * trip, story, photo or file of a client through the API, also after a revoke.
 */
import { buildApp } from '../../src/bootstrap';
import { JourneyEntryPhotos } from '../../src/db/entities/JourneyEntryPhotos.entity';
import { JourneyPhotos } from '../../src/db/entities/JourneyPhotos.entity';
import { TrekPhotos } from '../../src/db/entities/TrekPhotos.entity';
import { TripFiles } from '../../src/db/entities/TripFiles.entity';
import { withRequestContext } from '../../src/nest/database/request-context';
import { PhotoResolverService } from '../../src/nest/memories/photo-resolver.service';
import { NotificationsService } from '../../src/nest/notifications/notifications.service';
import { RoutdAgencyService } from '../../src/routd/agency/routd-agency.service';
import { RoutdSchemaService } from '../../src/routd/db/routd-schema.service';
import { ROUTD_COLUMNS, type RoutdDB } from '../../src/routd/db/routd-tables';
import type { User } from '../../src/types';
import { withSameOrigin } from '../helpers/auth';
import { makeTripFile } from '../helpers/factories/files';
import { makeDayAssignment, makeDayNote } from '../helpers/factories/itinerary';
import { makeJourney, makeJourneyEntry } from '../helpers/factories/journeys';
import { makePlace } from '../helpers/factories/places';
import { makeReservation } from '../helpers/factories/reservations';
import { countRows, insertRow } from '../helpers/factories/rows';
import { setAddonEnabled, setUserSetting } from '../helpers/factories/settings';
import { addTripMember, makeDay, makeTrip } from '../helpers/factories/trips';
import { makeAdmin, makeUser, type UserRow } from '../helpers/factories/users';
import { sessionCookie } from './harness';
import { MikroORM } from '@mikro-orm/core';
import type { SqlEntityManager } from '@mikro-orm/sql';
import type { INestApplication } from '@nestjs/common';

import type { Server } from 'node:http';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

let app: INestApplication;
let server: Server;
let orm: MikroORM;
let agencies: RoutdAgencyService;

/** ann and bob advise agency A, ben agency B; carla is A's client; ulla is nobody's. */
let ann: UserRow, bob: UserRow, ben: UserRow, carla: UserRow, ulla: UserRow, admin: UserRow;
let agencyA: number;
let agencyTripId: number;
let agencyDayId: number;

/** carla's own trip, journal and stories, nothing of it shared at the start. */
let ownTripId: number;
let journalId: number;
let sharedStoryId: number;
let privateStoryId: number;
let sharedPhotoId: number;
let privatePhotoId: number;

const NOTE = 'Geheime dagnotitie van Carla';
const CONFIRMATION = 'GEHEIM-BOEKING-123';
const STORY = 'Mijn eigen verhaal over Lucca';
const PRIVATE_STORY = 'Dit verhaal deel ik niet';

const as = (user: UserRow) => ({ Cookie: sessionCookie(user.id) });
const actor = (user: UserRow) => ({ id: user.id, role: user.role as User['role'] });
const api = () => request(server);
const inContext = <T>(fn: () => Promise<T>): Promise<T> => withRequestContext(orm, fn);
const routdDb = () => (orm.em.fork() as SqlEntityManager).getKysely<RoutdDB>();

/** The status each URL answers `user` with, keyed by URL. */
async function statuses(user: UserRow, urls: string[]): Promise<Record<string, number>> {
  const entries = await Promise.all(urls.map(async (url) => [url, (await api().get(url).set(as(user))).status]));
  return Object.fromEntries(entries) as Record<string, number>;
}
const all = (urls: string[], status: number): Record<string, number> =>
  Object.fromEntries(urls.map((url) => [url, status]));

/** Every read of a client's own trip an adviser could try. */
const tripReads = (tripId: number) => [
  `/api/trips/${tripId}`,
  `/api/trips/${tripId}/days`,
  `/api/trips/${tripId}/places`,
  `/api/trips/${tripId}/reservations`,
  `/api/trips/${tripId}/files`,
  `/api/trips/${tripId}/collab/notes`,
  `/api/trips/${tripId}/journal`,
  `/api/trips/${tripId}/share-link`,
  `/api/trips/${tripId}/invite-link`,
  `/api/trips/${tripId}/export.ics`,
];

async function addStoryPhoto(entryId: number, assetName: string): Promise<number> {
  const now = Date.now();
  const photoId = await insertRow(orm, TrekPhotos, {
    provider: 'local',
    file_path: `journey/${assetName}.jpg`,
    owner: carla.id,
  });
  const journeyPhoto = await insertRow(orm, JourneyPhotos, { journey: journalId, photo: photoId, created_at: now });
  await insertRow(orm, JourneyEntryPhotos, { entry: entryId, journeyPhoto, created_at: now });
  return photoId;
}

beforeAll(async () => {
  app = await buildApp();
  server = app.getHttpServer() as Server;
  orm = app.get(MikroORM);
  agencies = app.get(RoutdAgencyService);
  await Promise.all(
    ['collab', 'journey', 'documents', 'mcp', 'atlas'].map((addon) => setAddonEnabled(orm, addon, true)),
  );

  ann = (await makeUser(orm, { username: 'ann' })).user;
  bob = (await makeUser(orm, { username: 'bob' })).user;
  ben = (await makeUser(orm, { username: 'ben' })).user;
  carla = (await makeUser(orm, { username: 'carla' })).user;
  ulla = (await makeUser(orm, { username: 'ulla' })).user;
  admin = (await makeAdmin(orm, { username: 'root' })).user;

  await inContext(async () => {
    agencyA = await agencies.createAgency('Reisbureau A');
    const agencyB = await agencies.createAgency('Reisbureau B');
    await agencies.addAdviser(agencyA, ann.id, 'owner', actor(admin));
    await agencies.addAdviser(agencyA, bob.id, 'advisor', actor(admin));
    await agencies.addAdviser(agencyB, ben.id, 'owner', actor(admin));
    await agencies.addClient(agencyA, carla.id, ann.id);
    agencyTripId = await agencies.createAgencyTrip(agencyA, actor(ann), {
      title: 'Toscane voor Carla',
      start_date: '2027-05-01',
      end_date: '2027-05-03',
      clientId: carla.id,
    });
    await agencies.inviteClient(agencyTripId, actor(ann));
  });
  const days = await api().get(`/api/trips/${agencyTripId}/days`).set(as(ann));
  agencyDayId = days.body.days[0].id;

  ownTripId = (await makeTrip(orm, carla.id, { title: 'Carla zelf in Lucca' })).id;
  const day = await makeDay(orm, ownTripId, { title: 'Aankomst', notes: NOTE });
  await makeDayNote(orm, day.id, ownTripId, { text: NOTE });
  const place = await makePlace(orm, ownTripId, { name: 'Torre Guinigi', notes: NOTE });
  await makeDayAssignment(orm, day.id, place.id, { notes: NOTE });
  await makeReservation(orm, ownTripId, { title: 'Vlucht naar Pisa', confirmation_number: CONFIRMATION, notes: NOTE });
  await makeTripFile(orm, ownTripId, { original_name: 'paspoort.pdf' });

  journalId = (await makeJourney(orm, carla.id, { title: 'Carla onderweg' })).id;
  sharedStoryId = (await makeJourneyEntry(orm, journalId, carla.id, { title: 'Lucca', story: STORY })).id;
  privateStoryId = (await makeJourneyEntry(orm, journalId, carla.id, { title: 'Privé', story: PRIVATE_STORY })).id;
  sharedPhotoId = await addStoryPhoto(sharedStoryId, 'lucca');
  privatePhotoId = await addStoryPhoto(privateStoryId, 'prive');
});

afterAll(async () => {
  await app?.close();
});

describe('ROUTD tables', () => {
  it('ROUTD-001: the migrated tables hold exactly the columns the types declare', async () => {
    const tables = await routdDb().introspection.getTables();
    for (const [table, columns] of Object.entries(ROUTD_COLUMNS)) {
      const found = tables.find((t) => t.name === table);
      expect(found?.columns.map((c) => c.name).sort(), table).toEqual(Object.keys(columns).sort());
    }
  });

  it('ROUTD-002: the migrations run again over their own tables once the ledger is emptied', async () => {
    await routdDb().deleteFrom('routd_migrations').execute();
    await app.get(RoutdSchemaService).migrate();
    const rows = await routdDb().selectFrom('routd_migrations').select('name').execute();
    expect(rows).toHaveLength(1);
  });
});

describe("ROUTD privacy: a client's own trip and journal", () => {
  it('ROUTD-010: the adviser finds none of the own trip, on any route', async () => {
    expect(await statuses(ann, tripReads(ownTripId))).toEqual(all(tripReads(ownTripId), 404));
    expect((await api().post(`/api/trips/${ownTripId}/copy`).set(as(ann)).send({})).status).toBe(404);
    const list = await api().get('/api/trips').set(as(ann));
    expect(list.body.trips.map((t: { id: number }) => t.id)).not.toContain(ownTripId);
  });

  it('ROUTD-011: a membership that slipped in some other way still gets the adviser nothing', async () => {
    const trip = await makeTrip(orm, carla.id, { title: 'Weekend Antwerpen' });
    await addTripMember(orm, trip.id, ann.id);
    expect(await statuses(ann, tripReads(trip.id))).toEqual(all(tripReads(trip.id), 404));
    expect((await api().put(`/api/trips/${trip.id}`).set(as(ann)).send({ title: 'Overgenomen' })).status).toBe(404);
    // Express matches routes regardless of case, and so do the rules.
    expect((await api().get(`/API/Trips/${trip.id}/Days`).set(as(ann))).status).toBe(404);
  });

  it('ROUTD-012: the client cannot put their adviser on an own trip, but can put a friend on it', async () => {
    const trip = await makeTrip(orm, carla.id, { title: 'Met vrienden' });
    const adviser = await api().post(`/api/trips/${trip.id}/members`).set(as(carla)).send({ identifier: 'ann' });
    expect(adviser.status).toBe(404);
    expect(adviser.body).toEqual({ error: 'User not found' });
    const friend = await api().post(`/api/trips/${trip.id}/members`).set(as(carla)).send({ identifier: 'ulla' });
    expect(friend.status).toBe(201);
  });

  it('ROUTD-013: the adviser cannot accept an invite link to the own trip', async () => {
    const link = await api().post(`/api/trips/${ownTripId}/invite-link`).set(as(carla)).send({});
    expect(link.status).toBeLessThan(300);
    const token = link.body.token ?? link.body.link?.token;
    expect(token).toBeTruthy();
    const res = await api().post(`/api/trip-invites/${token}/accept`).set(as(ann)).send({});
    expect(res.status).toBe(404);
    expect((await api().get(`/api/trips/${ownTripId}`).set(as(ann))).status).toBe(404);
  });

  it('ROUTD-015: a transfer cannot turn a trip with their adviser on it into the client own trip', async () => {
    const group = await makeTrip(orm, ulla.id, { title: 'Vriendenweekend' });
    await addTripMember(orm, group.id, ann.id);
    await addTripMember(orm, group.id, carla.id);
    const res = await api().post(`/api/trips/${group.id}/transfer`).set(as(ulla)).send({ newOwnerId: carla.id });
    expect(res.status).toBe(404);
    // Gone again, so ann and ulla are no companions in the user-list checks below.
    expect((await api().delete(`/api/trips/${group.id}`).set(as(ulla))).status).toBe(200);
  });

  it('ROUTD-014: no adviser becomes a contributor of the journal, or reads it', async () => {
    const add = await api()
      .post(`/api/journeys/${journalId}/contributors`)
      .set(as(carla))
      .send({ user_id: ann.id, role: 'viewer' });
    expect(add.status).toBe(403);
    expect((await api().get(`/api/journeys/${journalId}`).set(as(ann))).status).toBeGreaterThanOrEqual(403);
    const entries = await api().get(`/api/journeys/${journalId}/entries`).set(as(ann));
    expect(entries.status).toBeGreaterThanOrEqual(403);
    const photos = await statuses(
      ann,
      [sharedPhotoId, privatePhotoId].map((id) => `/api/photos/${id}/thumbnail`),
    );
    for (const status of Object.values(photos)) expect(status).toBeGreaterThanOrEqual(403);
  });
});

describe('ROUTD privacy: an agency trip', () => {
  it('ROUTD-020: every adviser of the agency and the invited client are on it', async () => {
    const url = `/api/trips/${agencyTripId}`;
    const answers = await Promise.all([ann, bob, carla].map((user) => statuses(user, [url])));
    expect(answers).toEqual([all([url], 200), all([url], 200), all([url], 200)]);
  });

  it('ROUTD-021: another agency and a stranger get nothing', async () => {
    const urls = tripReads(agencyTripId);
    expect(await statuses(ben, urls)).toEqual(all(urls, 404));
    expect(await statuses(ulla, urls)).toEqual(all(urls, 404));
  });

  it('ROUTD-022: the adviser writes notes; the client only the plan', async () => {
    const note = await api()
      .post(`/api/trips/${agencyTripId}/days/${agencyDayId}/notes`)
      .set(as(bob))
      .send({ text: 'Tickets liggen bij de receptie' });
    expect(note.status).toBe(201);

    const refused = [
      api().post(`/api/trips/${agencyTripId}/days/${agencyDayId}/notes`).set(as(carla)).send({ text: 'x' }),
      api().put(`/api/trips/${agencyTripId}/days/${agencyDayId}`).set(as(carla)).send({ notes: 'x' }),
      api().post(`/api/trips/${agencyTripId}/collab/notes`).set(as(carla)).send({ title: 'x' }),
      api().delete(`/api/trips/${agencyTripId}/days/${agencyDayId}/notes/${note.body.note.id}`).set(as(carla)),
      // Mail import would put its attachment on the trip from outside the trip's routes.
      api().post('/api/mail-ingest/candidates/1/file').set(as(carla)).send({ trip_id: agencyTripId }),
    ];
    const answered = await Promise.all(refused);
    expect(answered.map((res) => res.status)).toEqual(refused.map(() => 403));

    const title = await api()
      .put(`/api/trips/${agencyTripId}/days/${agencyDayId}`)
      .set(as(carla))
      .send({ title: 'Aankomst in Florence' });
    expect(title.status).toBe(200);
    const read = await api().get(`/api/trips/${agencyTripId}/days/${agencyDayId}/notes`).set(as(carla));
    expect(read.status).toBe(200);
  });

  it('ROUTD-023: an upload by the client is refused with its reason, and nothing is stored', async () => {
    const upload = (user: UserRow, name: string) => {
      const req = api().post(`/api/trips/${agencyTripId}/files`).set(as(user)).attach('file', Buffer.from(name), name);
      withSameOrigin(req);
      return req;
    };
    const res = await upload(carla, 'foto.txt');
    expect(res.status).toBe(403);
    expect(res.body.error).toContain('reisbureau');
    expect(await countRows(orm, TripFiles, { trip: agencyTripId })).toBe(0);
    const adviser = await upload(ann, 'voucher.txt');
    expect(adviser.status).toBe(201);
  });

  it('ROUTD-026: the client reads a refusal in the language they use the app in', async () => {
    const write = () => api().post(`/api/trips/${agencyTripId}/collab/notes`).set(as(carla)).send({ title: 'x' });
    expect((await write()).body.error).toContain('Alleen je reisbureau');
    await setUserSetting(orm, carla.id, 'language', 'de');
    expect((await write()).body.error).toContain('Only your travel agency');
    await setUserSetting(orm, carla.id, 'language', 'nl');
    expect((await write()).body.error).toContain('Alleen je reisbureau');
  });

  it('ROUTD-024: the adviser cannot hand the trip to somebody outside the agency', async () => {
    const res = await api().post(`/api/trips/${agencyTripId}/transfer`).set(as(ann)).send({ newOwnerId: carla.id });
    expect(res.status).toBe(403);
  });

  it('ROUTD-025: linking an adviser and a client who already share an own trip is refused', async () => {
    const dora = (await makeUser(orm, { username: 'dora' })).user;
    const personal = await makeTrip(orm, ann.id, { title: 'Vakantie van Ann' });
    await addTripMember(orm, personal.id, dora.id);
    await expect(inContext(() => agencies.addClient(agencyA, dora.id, ann.id))).rejects.toThrow(/deelt al/);
  });
});

describe('ROUTD sharing', () => {
  let tripShareId: number;
  let storyShareId: number;

  const share = (user: UserRow, kind: string, targetId: number) =>
    api().post('/api/routd/my/shares').set(as(user)).send({ agencyId: agencyA, kind, targetId });

  it('ROUTD-030: before sharing, the adviser sees nothing of the client', async () => {
    const res = await api().get(`/api/routd/bureau/clients/${carla.id}/shares`).set(as(ann));
    expect(res.status).toBe(200);
    expect(res.body.shares).toEqual([]);
  });

  it('ROUTD-031: the client sees with whom they would share', async () => {
    const res = await api().get('/api/routd/my/agencies').set(as(carla));
    expect(res.status).toBe(200);
    expect(res.body.agencies).toHaveLength(1);
    expect(res.body.agencies[0].name).toBe('Reisbureau A');
    expect(res.body.agencies[0].advisers.map((a: { name: string }) => a.name)).toEqual(['ann', 'bob']);
  });

  it('ROUTD-032: only the owner shares, only their own items, only with their own agency', async () => {
    const strangersTrip = await makeTrip(orm, ulla.id);
    expect((await share(carla, 'trip', strangersTrip.id)).status).toBe(404);
    expect((await share(carla, 'trip', agencyTripId)).status).toBe(404);
    expect((await share(ulla, 'trip', strangersTrip.id)).status).toBe(404);
    expect((await share(ann, 'journey', journalId)).status).toBe(404);
  });

  it('ROUTD-033: a shared trip gives the plan, without notes or booking numbers, and no membership', async () => {
    const created = await share(carla, 'trip', ownTripId);
    expect(created.status).toBe(201);
    tripShareId = created.body.share.id;
    expect((await share(carla, 'trip', ownTripId)).body.share.id).toBe(tripShareId);

    const list = await api().get(`/api/routd/bureau/clients/${carla.id}/shares`).set(as(bob));
    expect(list.body.shares.map((s: { title: string }) => s.title)).toEqual(['Carla zelf in Lucca']);

    const res = await api().get(`/api/routd/bureau/shares/${tripShareId}`).set(as(ann));
    expect(res.status).toBe(200);
    expect(res.body.trip.days[0].places.map((p: { name: string }) => p.name)).toEqual(['Torre Guinigi']);
    expect(res.body.trip.bookings.map((b: { title: string }) => b.title)).toEqual(['Vlucht naar Pisa']);
    const text = JSON.stringify(res.body);
    expect(text).not.toContain(NOTE);
    expect(text).not.toContain(CONFIRMATION);
    expect(text).not.toContain('paspoort');

    expect((await api().get(`/api/trips/${ownTripId}`).set(as(ann))).status).toBe(404);
    expect((await api().get(`/api/routd/bureau/shares/${tripShareId}`).set(as(ben))).status).toBe(404);
    expect((await api().get(`/api/routd/bureau/shares/${tripShareId}`).set(as(carla))).status).toBe(404);
  });

  it('ROUTD-034: a shared story gives that story and its photos, and nothing else of the journal', async () => {
    const created = await share(carla, 'entry', sharedStoryId);
    expect(created.status).toBe(201);
    storyShareId = created.body.share.id;

    const res = await api().get(`/api/routd/bureau/shares/${storyShareId}`).set(as(ann));
    expect(res.status).toBe(200);
    expect(res.body.journal.entries.map((e: { id: number }) => e.id)).toEqual([sharedStoryId]);
    expect(JSON.stringify(res.body)).not.toContain(PRIVATE_STORY);
    expect((await api().get(`/api/journeys/${journalId}`).set(as(ann))).status).toBeGreaterThanOrEqual(403);

    const stream = vi.spyOn(app.get(PhotoResolverService), 'streamPublicPhoto').mockImplementation(async (response) => {
      response.status(200).end();
    });
    try {
      const photos = `/api/routd/bureau/shares/${storyShareId}/photos`;
      expect((await api().get(`${photos}/${sharedPhotoId}/thumbnail`).set(as(ann))).status).toBe(200);
      expect((await api().get(`${photos}/${privatePhotoId}/thumbnail`).set(as(ann))).status).toBe(404);
      expect((await api().get(`${photos}/${sharedPhotoId}/thumbnail`).set(as(ben))).status).toBe(404);
      expect(stream).toHaveBeenCalledTimes(1);
    } finally {
      stream.mockRestore();
    }
  });

  it('ROUTD-035: the adviser opening client data is logged, once a minute per item', async () => {
    await api().get(`/api/trips/${agencyTripId}`).set(as(ann));
    await api().get(`/api/trips/${agencyTripId}/days`).set(as(ann));
    await api().get(`/api/trips/${agencyTripId}`).set(as(carla));
    await api().get(`/api/routd/bureau/shares/${tripShareId}`).set(as(ann));

    const log = await routdDb().selectFrom('routd_access_log').selectAll().execute();
    const seen = log.map((row) => `${row.adviser_id}:${row.client_id}:${row.subject}:${row.target_id}`);
    expect(seen).toContain(`${ann.id}:${carla.id}:agency_trip:${agencyTripId}`);
    expect(seen).toContain(`${ann.id}:${carla.id}:share:${tripShareId}`);
    expect(seen).toContain(`${bob.id}:${carla.id}:share_list:${carla.id}`);
    expect(log.some((row) => row.adviser_id === carla.id)).toBe(false);
    const annTripRows = log.filter((r) => r.adviser_id === ann.id && r.subject === 'agency_trip');
    expect(new Set(annTripRows.map((r) => r.opened_minute)).size).toBe(annTripRows.length);
  });

  it('ROUTD-036: after a revoke the adviser gets nothing of it', async () => {
    const others = await api().delete(`/api/routd/my/shares/${tripShareId}`).set(as(ulla));
    expect(others.status).toBe(404);
    const revoked = await Promise.all(
      [tripShareId, storyShareId].map((id) => api().delete(`/api/routd/my/shares/${id}`).set(as(carla))),
    );
    expect(revoked.map((res) => res.status)).toEqual([200, 200]);

    const gone = [tripShareId, storyShareId].map((id) => `/api/routd/bureau/shares/${id}`);
    expect(await statuses(ann, gone)).toEqual(all(gone, 404));
    const photo = await api()
      .get(`/api/routd/bureau/shares/${storyShareId}/photos/${sharedPhotoId}/thumbnail`)
      .set(as(ann));
    expect(photo.status).toBe(404);
    expect((await api().get(`/api/routd/bureau/clients/${carla.id}/shares`).set(as(ann))).body.shares).toEqual([]);
    expect((await api().get('/api/routd/my/shares').set(as(carla))).body.shares).toEqual([]);
    expect((await api().get(`/api/trips/${ownTripId}`).set(as(ann))).status).toBe(404);
  });
});

describe('ROUTD: what else an agency or client account may reach', () => {
  const names = (body: { users: Array<{ username: string }> }) => body.users.map((u) => u.username).sort();

  it('ROUTD-040: user lists show an adviser their agency, a client their companions and advisers', async () => {
    const adviser = await api().get('/api/auth/users').set(as(ann));
    expect(names(adviser.body)).toEqual(['bob', 'carla']);
    const client = await api().get('/api/auth/users').set(as(carla));
    expect(names(client.body)).toEqual(['ann', 'bob', 'ulla']);
    const friend = await api().get('/api/auth/users').set(as(ulla));
    expect(names(friend.body)).not.toContain('ann');
    expect(names(friend.body)).not.toContain('ben');
    expect(names(friend.body)).toContain('carla');
    const everyone = await api().get('/api/auth/users').set(as(admin));
    expect(names(everyone.body)).toEqual(expect.arrayContaining(['ann', 'ben', 'carla', 'ulla']));
  });

  it('ROUTD-043: the atlas comparison gives an adviser nothing of their client, nor the other way round', async () => {
    const people = async (user: UserRow) => {
      const ids = [ann, bob, ben, carla, ulla].map((u) => u.id).join(',');
      const res = await api().get(`/api/addons/atlas/people?ids=${ids}`).set(as(user));
      expect(res.status).toBe(200);
      return (res.body.people as Array<{ id: number }>).map((p) => p.id).sort((a, b) => a - b);
    };
    expect(await people(ann)).toEqual([ann.id, bob.id]);
    expect(await people(carla)).toEqual([carla.id, ulla.id]);
    expect(await people(admin)).toEqual([ann.id, bob.id, ben.id, carla.id, ulla.id]);
  });

  it('ROUTD-041: MCP is for the administrator only', async () => {
    const token = (user: UserRow) => `Bearer ${sessionCookie(user.id).split('=')[1]}`;
    const call = (user: UserRow) =>
      api()
        .post('/mcp')
        .set('Authorization', token(user))
        .set('Accept', 'application/json, text/event-stream')
        .send({ jsonrpc: '2.0', id: 1, method: 'ping' });
    const refused = await Promise.all([ann, carla, ulla].map(call));
    expect(refused.map((res) => res.status)).toEqual([403, 403, 403]);
    const admins = await call(admin);
    expect(admins.status, JSON.stringify(admins.body)).not.toBe(403);
  });

  it('ROUTD-042: a new adviser gets the agency trips, without an invitation for each', async () => {
    const cas = (await makeUser(orm, { username: 'cas' })).user;
    const send = vi.spyOn(app.get(NotificationsService), 'send');
    await inContext(() => agencies.addAdviser(agencyA, cas.id, 'advisor', actor(admin)));
    expect(send).not.toHaveBeenCalled();
    send.mockRestore();
    expect((await api().get(`/api/trips/${agencyTripId}`).set(as(cas))).status).toBe(200);
  });
});
