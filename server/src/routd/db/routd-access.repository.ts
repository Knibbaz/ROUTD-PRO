import { dbNow } from '../../db/types';
import type { Affiliations } from '../access/routd-access.rules';
import type { RoutdAccessSubject } from './routd-tables';
import { newRoutdId, RoutdRepository } from './routd.repository';
import { EntityManager } from '@mikro-orm/core';
import { Injectable } from '@nestjs/common';

export interface TripFacts {
  ownerId: number;
  /** Set when an agency made the trip. */
  agency: { agencyId: number; clientId: number | null } | null;
}

export interface AccessEntry {
  agencyId: number;
  adviserId: number;
  clientId: number;
  subject: RoutdAccessSubject;
  targetId: number;
}

/** What the access rules need to know, and the audit log. */
@Injectable()
export class RoutdAccessRepository extends RoutdRepository {
  constructor(em: EntityManager) {
    super(em);
  }

  async hasAnyAgency(): Promise<boolean> {
    const row = await this.db().selectFrom('routd_agencies').select('id').limit(1).executeTakeFirst();
    return row !== undefined;
  }

  /** The app language the user chose, or null. */
  async savedLanguage(userId: number): Promise<string | null> {
    const row = await this.db()
      .selectFrom('settings')
      .select('value')
      .where('user_id', '=', userId)
      .where('key', '=', 'language')
      .executeTakeFirst();
    return row?.value ?? null;
  }

  async affiliations(userId: number): Promise<Affiliations> {
    return (await this.affiliationsOf([userId]))(userId);
  }

  /** The affiliations of several users at once, looked up by id. */
  async affiliationsOf(userIds: number[]): Promise<(userId: number) => Affiliations> {
    const members = await this.db()
      .selectFrom('routd_agency_members')
      .select(['user_id', 'agency_id'])
      .where('user_id', 'in', userIds)
      .execute();
    const clients = await this.db()
      .selectFrom('routd_clients')
      .select(['user_id', 'agency_id'])
      .where('user_id', 'in', userIds)
      .execute();
    const agencies = (rows: typeof members, userId: number): number[] =>
      rows.filter((row) => row.user_id === userId).map((row) => row.agency_id);
    return (userId) => ({ advises: agencies(members, userId), clientOf: agencies(clients, userId) });
  }

  async tripFacts(tripId: number): Promise<TripFacts | null> {
    const row = await this.db()
      .selectFrom('trips as t')
      .leftJoin('routd_agency_trips as a', 'a.trip_id', 't.id')
      .select(['t.user_id', 'a.agency_id', 'a.client_id'])
      .where('t.id', '=', tripId)
      .executeTakeFirst();
    if (!row) return null;
    const agency = row.agency_id === null ? null : { agencyId: row.agency_id, clientId: row.client_id };
    return { ownerId: row.user_id, agency };
  }

  async memberIds(tripId: number): Promise<number[]> {
    const rows = await this.db().selectFrom('trip_members').select('user_id').where('trip_id', '=', tripId).execute();
    return rows.map((row) => row.user_id);
  }

  async journeyOwner(journeyId: number): Promise<number | null> {
    const row = await this.db().selectFrom('journeys').select('user_id').where('id', '=', journeyId).executeTakeFirst();
    return row?.user_id ?? null;
  }

  /** The owner of the journal a trip shows as its own, if any. */
  async linkedJournalOwner(tripId: number): Promise<number | null> {
    const row = await this.db()
      .selectFrom('trip_journal_links as l')
      .innerJoin('journeys as j', 'j.id', 'l.journey_id')
      .select('j.user_id')
      .where('l.trip_id', '=', tripId)
      .executeTakeFirst();
    return row?.user_id ?? null;
  }

  /** Everyone on a trip with this user. */
  async companionIds(userId: number): Promise<Set<number>> {
    const owned = this.db().selectFrom('trips').select('id').where('user_id', '=', userId);
    const joined = this.db().selectFrom('trip_members').select('trip_id as id').where('user_id', '=', userId);
    const tripIds = (await owned.union(joined).execute()).map((row) => row.id);
    if (tripIds.length === 0) return new Set();
    const owners = this.db().selectFrom('trips').select('user_id').where('id', 'in', tripIds);
    const members = this.db().selectFrom('trip_members').select('user_id').where('trip_id', 'in', tripIds);
    return new Set((await owners.union(members).execute()).map((row) => row.user_id));
  }

  /** One row per adviser, client and item per minute: requests close together count once. */
  async logAccess(entry: AccessEntry): Promise<void> {
    const now = dbNow();
    await this.db()
      .insertInto('routd_access_log')
      .values({
        id: newRoutdId(),
        agency_id: entry.agencyId,
        adviser_id: entry.adviserId,
        client_id: entry.clientId,
        subject: entry.subject,
        target_id: entry.targetId,
        opened_minute: now.slice(0, 16),
        opened_at: now,
      })
      .onConflict((oc) => oc.columns(['adviser_id', 'client_id', 'subject', 'target_id', 'opened_minute']).doNothing())
      .execute();
  }
}
