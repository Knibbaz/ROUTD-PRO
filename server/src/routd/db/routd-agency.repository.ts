import { dbNow } from '../../db/types';
import type { RoutdAgencyRole, RoutdRow, RoutdTripStatus } from './routd-tables';
import { newRoutdId, RoutdRepository } from './routd.repository';
import { EntityManager } from '@mikro-orm/core';
import { Injectable } from '@nestjs/common';

export type RoutdAgencyProfilePatch = Partial<
  Pick<
    RoutdRow<'routd_agencies'>,
    'name' | 'logo' | 'color' | 'contact_name' | 'contact_email' | 'contact_phone' | 'emergency_phone'
  >
>;

interface RoutdPersonColumns {
  username: string;
  display_name: string | null;
}

export interface RoutdAdviserRow extends RoutdPersonColumns {
  agency_id: number;
  user_id: number;
  role: RoutdAgencyRole;
  email: string;
}

export interface RoutdClientRow extends RoutdPersonColumns {
  user_id: number;
  note: string | null;
  email: string;
  login_count: number | null;
}

export interface RoutdAgencyTripRow {
  trip_id: number;
  status: RoutdTripStatus;
  client_id: number | null;
  title: string;
  start_date: string | null;
  end_date: string | null;
  username: string | null;
  display_name: string | null;
  member_id: number | null;
}

/** Agencies, their advisers and clients, and the trips they made. */
@Injectable()
export class RoutdAgencyRepository extends RoutdRepository {
  constructor(em: EntityManager) {
    super(em);
  }

  async insertAgency(name: string): Promise<number> {
    const id = newRoutdId();
    const now = dbNow();
    await this.db()
      .insertInto('routd_agencies')
      .values({ id, name, is_demo: 0, created_at: now, updated_at: now })
      .execute();
    return id;
  }

  async agencyExists(agencyId: number): Promise<boolean> {
    const row = await this.db().selectFrom('routd_agencies').select('id').where('id', '=', agencyId).executeTakeFirst();
    return row !== undefined;
  }

  /** The email of an account that can log in, or null (unknown or a trip guest). */
  async accountEmail(userId: number): Promise<string | null> {
    const row = await this.db()
      .selectFrom('users')
      .select(['email', 'is_guest'])
      .where('id', '=', userId)
      .executeTakeFirst();
    return row && !row.is_guest ? row.email : null;
  }

  async insertMember(agencyId: number, userId: number, role: RoutdAgencyRole): Promise<void> {
    await this.db()
      .insertInto('routd_agency_members')
      .values({ agency_id: agencyId, user_id: userId, role, created_at: dbNow() })
      .execute();
  }

  async insertClient(agencyId: number, userId: number, addedBy: number, note: string | null): Promise<void> {
    await this.db()
      .insertInto('routd_clients')
      .values({ agency_id: agencyId, user_id: userId, added_by: addedBy, note, created_at: dbNow() })
      .onConflict((oc) => oc.columns(['agency_id', 'user_id']).doNothing())
      .execute();
  }

  async adviserIds(agencyId: number): Promise<number[]> {
    const rows = await this.db()
      .selectFrom('routd_agency_members')
      .select('user_id')
      .where('agency_id', '=', agencyId)
      .execute();
    return rows.map((row) => row.user_id);
  }

  async clientIds(agencyId: number): Promise<number[]> {
    const rows = await this.db()
      .selectFrom('routd_clients')
      .select('user_id')
      .where('agency_id', '=', agencyId)
      .execute();
    return rows.map((row) => row.user_id);
  }

  /** The agency a user advises, with their role there; one at most. */
  async adviserOf(userId: number): Promise<{ agencyId: number; role: RoutdAgencyRole } | null> {
    const row = await this.db()
      .selectFrom('routd_agency_members')
      .select(['agency_id', 'role'])
      .where('user_id', '=', userId)
      .executeTakeFirst();
    return row ? { agencyId: row.agency_id, role: row.role } : null;
  }

  async findAgency(agencyId: number): Promise<RoutdRow<'routd_agencies'> | undefined> {
    return await this.db().selectFrom('routd_agencies').selectAll().where('id', '=', agencyId).executeTakeFirst();
  }

  async listAgencies(): Promise<Array<{ id: number; name: string }>> {
    return await this.db().selectFrom('routd_agencies').select(['id', 'name']).orderBy('name').execute();
  }

  async updateAgency(agencyId: number, profile: RoutdAgencyProfilePatch): Promise<void> {
    await this.db()
      .updateTable('routd_agencies')
      .set({ ...profile, updated_at: dbNow() })
      .where('id', '=', agencyId)
      .execute();
  }

  /** Every adviser of every agency, with how to reach them. */
  async allAdvisers(): Promise<RoutdAdviserRow[]> {
    return await this.db()
      .selectFrom('routd_agency_members as m')
      .innerJoin('users as u', 'u.id', 'm.user_id')
      .select(['m.agency_id', 'm.user_id', 'm.role', 'u.username', 'u.display_name', 'u.email'])
      .orderBy('m.created_at')
      .execute();
  }

  async clientCounts(): Promise<Map<number, number>> {
    const rows = await this.db()
      .selectFrom('routd_clients')
      .select(['agency_id', (eb) => eb.fn.countAll().as('count')])
      .groupBy('agency_id')
      .execute();
    return new Map(rows.map((row) => [row.agency_id, Number(row.count)]));
  }

  async tripCounts(): Promise<Map<number, number>> {
    const rows = await this.db()
      .selectFrom('routd_agency_trips')
      .select(['agency_id', (eb) => eb.fn.countAll().as('count')])
      .groupBy('agency_id')
      .execute();
    return new Map(rows.map((row) => [row.agency_id, Number(row.count)]));
  }

  /** The agency's clients, or the one named. */
  async clients(agencyId: number, userId?: number): Promise<RoutdClientRow[]> {
    let query = this.db()
      .selectFrom('routd_clients as c')
      .innerJoin('users as u', 'u.id', 'c.user_id')
      .select(['c.user_id', 'c.note', 'u.username', 'u.display_name', 'u.email', 'u.login_count'])
      .where('c.agency_id', '=', agencyId);
    if (userId !== undefined) query = query.where('c.user_id', '=', userId);
    return await query.orderBy('c.created_at', 'desc').execute();
  }

  /** How many of the agency's trips each client has. */
  async tripCountsByClient(agencyId: number): Promise<Map<number, number>> {
    const rows = await this.db()
      .selectFrom('routd_agency_trips')
      .select(['client_id', (eb) => eb.fn.countAll().as('count')])
      .where('agency_id', '=', agencyId)
      .where('client_id', 'is not', null)
      .groupBy('client_id')
      .execute();
    return new Map(rows.map((row) => [Number(row.client_id), Number(row.count)]));
  }

  /** The agency's trips, or the one named, with their client and whether the client is on it. */
  async trips(agencyId: number, tripId?: number): Promise<RoutdAgencyTripRow[]> {
    let query = this.db()
      .selectFrom('routd_agency_trips as a')
      .innerJoin('trips as t', 't.id', 'a.trip_id')
      .leftJoin('users as u', 'u.id', 'a.client_id')
      .leftJoin('trip_members as m', (join) =>
        join.onRef('m.trip_id', '=', 'a.trip_id').onRef('m.user_id', '=', 'a.client_id'),
      )
      .select([
        'a.trip_id',
        'a.status',
        'a.client_id',
        't.title',
        't.start_date',
        't.end_date',
        'u.username',
        'u.display_name',
        'm.user_id as member_id',
      ])
      .where('a.agency_id', '=', agencyId);
    if (tripId !== undefined) query = query.where('a.trip_id', '=', tripId);
    return await query.orderBy('t.start_date').orderBy('t.title').execute();
  }

  async updateAgencyTrip(tripId: number, patch: { status?: RoutdTripStatus; client_id?: number }): Promise<void> {
    await this.db()
      .updateTable('routd_agency_trips')
      .set({ ...patch, updated_at: dbNow() })
      .where('trip_id', '=', tripId)
      .execute();
  }

  /** What to call an account: its display name, else its username. */
  async personName(userId: number): Promise<string> {
    const row = await this.db()
      .selectFrom('users')
      .select(['username', 'display_name'])
      .where('id', '=', userId)
      .executeTakeFirstOrThrow();
    return row.display_name || row.username;
  }

  /** The name people see, for an account ROUTD made. */
  async setDisplayName(userId: number, displayName: string): Promise<void> {
    await this.db().updateTable('users').set({ display_name: displayName }).where('id', '=', userId).execute();
  }

  async insertAgencyTrip(tripId: number, agencyId: number, clientId: number | null, createdBy: number): Promise<void> {
    const now = dbNow();
    await this.db()
      .insertInto('routd_agency_trips')
      .values({
        trip_id: tripId,
        agency_id: agencyId,
        client_id: clientId,
        status: 'offerte',
        created_by: createdBy,
        created_at: now,
        updated_at: now,
      })
      .execute();
  }

  async agencyTripIdsAndOwners(agencyId: number): Promise<Array<{ trip_id: number; user_id: number }>> {
    return await this.db()
      .selectFrom('routd_agency_trips as a')
      .innerJoin('trips as t', 't.id', 'a.trip_id')
      .select(['a.trip_id', 't.user_id'])
      .where('a.agency_id', '=', agencyId)
      .execute();
  }

  /** Whether `userId` and any of `others` are owner and member of a trip no agency made. */
  async sharesOwnTrip(userId: number, others: number[]): Promise<boolean> {
    if (others.length === 0) return false;
    const row = await this.db()
      .selectFrom('trip_members as m')
      .innerJoin('trips as t', 't.id', 'm.trip_id')
      .select('t.id')
      .where((eb) =>
        eb.or([
          eb.and([eb('t.user_id', '=', userId), eb('m.user_id', 'in', others)]),
          eb.and([eb('t.user_id', 'in', others), eb('m.user_id', '=', userId)]),
        ]),
      )
      .where((eb) =>
        eb.not(
          eb.exists(eb.selectFrom('routd_agency_trips as r').select('r.trip_id').whereRef('r.trip_id', '=', 't.id')),
        ),
      )
      .limit(1)
      .executeTakeFirst();
    return row !== undefined;
  }

  /** Whether `userId` and any of `others` are owner and contributor (or link member) of a journal. */
  async sharesJournal(userId: number, others: number[]): Promise<boolean> {
    if (others.length === 0) return false;
    const contributors = this.db().selectFrom('journey_contributors').select(['journey_id', 'user_id']);
    const linked = this.db()
      .selectFrom('trip_journal_link_members as lm')
      .innerJoin('trip_journal_links as l', 'l.id', 'lm.link_id')
      .select(['l.journey_id', 'lm.user_id']);
    const row = await this.db()
      .selectFrom(contributors.union(linked).as('p'))
      .innerJoin('journeys as j', 'j.id', 'p.journey_id')
      .select('j.id')
      .where((eb) =>
        eb.or([
          eb.and([eb('j.user_id', '=', userId), eb('p.user_id', 'in', others)]),
          eb.and([eb('j.user_id', 'in', others), eb('p.user_id', '=', userId)]),
        ]),
      )
      .limit(1)
      .executeTakeFirst();
    return row !== undefined;
  }
}
