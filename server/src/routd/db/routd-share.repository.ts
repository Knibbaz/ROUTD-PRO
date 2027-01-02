import { dbNow } from '../../db/types';
import type { RoutdRow } from './routd-tables';
import { newRoutdId, RoutdRepository } from './routd.repository';
import { EntityManager } from '@mikro-orm/core';
import { Injectable } from '@nestjs/common';
import type { RoutdShareKind } from '@trek/shared';

export interface ShareWithAgency extends RoutdRow<'routd_shares'> {
  agency_name: string;
}

export interface AdviserRow {
  agency_id: number;
  user_id: number;
  username: string;
  display_name: string | null;
}

/** What clients share with their agency. */
@Injectable()
export class RoutdShareRepository extends RoutdRepository {
  constructor(em: EntityManager) {
    super(em);
  }

  /** The agencies this user is a client of. */
  async agenciesOfClient(userId: number): Promise<RoutdRow<'routd_agencies'>[]> {
    return await this.db()
      .selectFrom('routd_agencies as a')
      .innerJoin('routd_clients as c', 'c.agency_id', 'a.id')
      .selectAll('a')
      .where('c.user_id', '=', userId)
      .orderBy('a.name')
      .execute();
  }

  async advisersOf(agencyIds: number[]): Promise<AdviserRow[]> {
    if (agencyIds.length === 0) return [];
    return await this.db()
      .selectFrom('routd_agency_members as m')
      .innerJoin('users as u', 'u.id', 'm.user_id')
      .select(['m.agency_id', 'm.user_id', 'u.username', 'u.display_name'])
      .where('m.agency_id', 'in', agencyIds)
      .orderBy('u.username')
      .execute();
  }

  /** Shares that are not revoked, newest first; every filter given must match. */
  async live(filter: {
    id?: number;
    clientId?: number;
    agencyId?: number;
    kind?: RoutdShareKind;
    targetId?: number;
  }): Promise<ShareWithAgency[]> {
    let query = this.db()
      .selectFrom('routd_shares as s')
      .innerJoin('routd_agencies as a', 'a.id', 's.agency_id')
      .selectAll('s')
      .select('a.name as agency_name')
      .where('s.revoked_at', 'is', null);
    if (filter.id !== undefined) query = query.where('s.id', '=', filter.id);
    if (filter.clientId !== undefined) query = query.where('s.client_id', '=', filter.clientId);
    if (filter.agencyId !== undefined) query = query.where('s.agency_id', '=', filter.agencyId);
    if (filter.kind !== undefined) query = query.where('s.kind', '=', filter.kind);
    if (filter.targetId !== undefined) query = query.where('s.target_id', '=', filter.targetId);
    return await query.orderBy('s.created_at', 'desc').orderBy('s.id', 'desc').execute();
  }

  /** Records a share; a live one of the same item stays as it is. */
  async insert(agencyId: number, clientId: number, kind: RoutdShareKind, targetId: number): Promise<void> {
    await this.db()
      .insertInto('routd_shares')
      .values({
        id: newRoutdId(),
        agency_id: agencyId,
        client_id: clientId,
        kind,
        target_id: targetId,
        created_at: dbNow(),
      })
      .onConflict((oc) => oc.doNothing())
      .execute();
  }

  async revoke(shareId: number): Promise<void> {
    await this.db().updateTable('routd_shares').set({ revoked_at: dbNow() }).where('id', '=', shareId).execute();
  }
}
