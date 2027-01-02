import { dbNow } from '../../db/types';
import type { RoutdAgencyRole } from './routd-tables';
import { newRoutdId, RoutdRepository } from './routd.repository';
import { EntityManager } from '@mikro-orm/core';
import { Injectable } from '@nestjs/common';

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
