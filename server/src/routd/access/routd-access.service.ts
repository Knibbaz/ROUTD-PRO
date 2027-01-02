import { Users } from '../../db/entities/Users.entity';
import type { UsersRepository } from '../../db/repositories/Users.repository';
import { toRowId } from '../../db/row-id';
import { forbidden, notFound } from '../../nest/common/domain-error';
import { McpTransportService } from '../../nest/mcp-transport/mcp-transport.service';
import { TripInviteService } from '../../nest/trip-invite/trip-invite.service';
import type { User } from '../../types';
import { RoutdAccessRepository, type TripFacts } from '../db/routd-access.repository';
import { isAdviserClientPair, isAffiliated, isAgencyOnlyWrite, isRead, isVisibleUser } from './routd-access.rules';
import type { RoutdRoute } from './routd-route';
import { InjectRepository } from '@mikro-orm/nestjs';
import { Injectable } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';

import type { Request } from 'express';

export type RoutdRequest = Request & { user?: User };

/** The user pickers whose answer is cut down to who the viewer may see. */
const USER_LISTS = new Set([
  'api/auth/users',
  'api/addons/collections/:/available-users',
  'api/addons/vacay/available-users',
  'api/addons/vacay/shares/available-users',
]);

const ASSISTANT_ROUTE = /^api\/(assistant|trips\/:\/assistant|journeys\/:\/assistant)(\/|$)/;

/** Mail import puts its attachment on the trip the body names, outside the trip's own routes. */
const MAIL_TO_TRIP_ROUTE = /^api\/mail-ingest\/candidates\/:\/(apply|move|file)$/;

const AGENCY_ONLY_MESSAGE =
  "Alleen je reisbureau kan notities, berichten, bestanden en foto's aan deze reis toevoegen. " +
  'Bewaar je eigen verhalen in je dagboek.';

/**
 * The privacy rules of ROUTD Pro (docs/routd-pro-ontwerp.md §3), checked on
 * every request before it reaches the core. Each rule only ever refuses more
 * than the core would; access itself still comes from the core's trip
 * membership.
 *
 * - An adviser and a client of the same agency only share agency trips: they
 *   are never both let into a trip of their own.
 * - On an agency trip, only the agency writes notes, chat, files and photos.
 * - Advisers never get into a client's journal.
 * - Every time an adviser opens a client's trip, the access log says so.
 */
@Injectable()
export class RoutdAccessService {
  constructor(
    private readonly repo: RoutdAccessRepository,
    @InjectRepository(Users) private readonly users: UsersRepository,
    private readonly moduleRef: ModuleRef,
  ) {}

  /** Throws when ROUTD refuses the request. */
  async authorize(route: RoutdRoute, req: RoutdRequest): Promise<void> {
    if (route.pattern === 'mcp') return this.authorizeMcp(req);
    const user = req.user;
    // Anonymous routes (public share links) carry no account to restrict.
    if (!user) return;
    if (ASSISTANT_ROUTE.test(route.pattern)) return this.authorizeAssistant(user);
    if (route.method === 'POST' && route.pattern === 'api/trip-invites/:/accept') {
      return this.authorizeInvite(req.params.token as string, user);
    }
    if (route.pattern.startsWith('api/journeys/:/contributors')) await this.authorizeContributor(route, req);
    if (route.tripId !== null) await this.authorizeTrip(route, route.tripId, req, user);
    if (route.method === 'POST' && MAIL_TO_TRIP_ROUTE.test(route.pattern))
      await this.authorizeMailToTrip(route, req, user);
  }

  /** Whether `filterResponse` has anything to do for this route. */
  filtersResponse(route: RoutdRoute): boolean {
    return route.method === 'GET' && USER_LISTS.has(route.pattern);
  }

  /** Cuts a user list down to the people the viewer may see. The admin sees everyone. */
  async filterResponse(route: RoutdRoute, req: RoutdRequest, body: unknown): Promise<unknown> {
    const viewer = req.user;
    const list = (body as { users?: Array<{ id: number }> } | undefined)?.users;
    if (!this.filtersResponse(route) || !viewer || !Array.isArray(list)) return body;
    if (viewer.role === 'admin' || !(await this.repo.hasAnyAgency())) return body;
    const affiliationsOf = await this.repo.affiliationsOf([viewer.id, ...list.map((u) => u.id)]);
    const mine = affiliationsOf(viewer.id);
    const companions = mine.advises.length > 0 ? new Set<number>() : await this.repo.companionIds(viewer.id);
    const users = list.filter((u) => isVisibleUser(mine, affiliationsOf(u.id), companions.has(u.id)));
    return { ...(body as object), users };
  }

  private async authorizeTrip(route: RoutdRoute, tripId: number, req: RoutdRequest, user: User): Promise<void> {
    const trip = await this.repo.tripFacts(tripId);
    // An unknown trip is answered by the core's own "not found".
    if (!trip) return;
    if (trip.agency) {
      await this.authorizeAgencyTrip(route, tripId, trip.agency, req, user);
    } else if (trip.ownerId !== user.id && (await this.isPair(user.id, trip.ownerId))) {
      // A client's own trip is not there for their adviser, whatever put them on it.
      throw notFound('Trip not found');
    }
    if (route.method === 'POST' && route.tripPath === 'members') await this.authorizeMemberAdd(trip, req.body);
    if (route.method === 'POST' && route.tripPath === 'transfer') await this.authorizeTransfer(tripId, trip, req.body);
    const linksJournal =
      (route.method === 'PUT' && route.tripPath === 'journal') ||
      (route.method === 'PATCH' && route.tripPath === 'journal/members');
    if (linksJournal) await this.authorizeJournalLink(route, tripId, req.body);
  }

  private async authorizeAgencyTrip(
    route: RoutdRoute,
    tripId: number,
    agency: NonNullable<TripFacts['agency']>,
    req: RoutdRequest,
    user: User,
  ): Promise<void> {
    const mine = await this.repo.affiliations(user.id);
    if (!mine.advises.includes(agency.agencyId)) {
      if (isAgencyOnlyWrite(route, req.body)) throw forbidden(AGENCY_ONLY_MESSAGE);
      return;
    }
    if (agency.clientId !== null && isRead(route.method)) {
      await this.repo.logAccess({
        agencyId: agency.agencyId,
        adviserId: user.id,
        clientId: agency.clientId,
        subject: 'agency_trip',
        targetId: tripId,
      });
    }
  }

  private async authorizeMailToTrip(route: RoutdRoute, req: RoutdRequest, user: User): Promise<void> {
    const tripId = toRowId((req.body as { trip_id?: unknown } | undefined)?.trip_id);
    if (tripId !== null) await this.authorizeTrip({ ...route, tripId, tripPath: 'mail-ingest' }, tripId, req, user);
  }

  /** Who may join a trip: on an agency trip nobody of another agency, elsewhere no adviser-client pair. */
  private async mayJoin(trip: TripFacts, userId: number): Promise<boolean> {
    const theirs = await this.repo.affiliations(userId);
    if (!trip.agency) return !isAdviserClientPair(theirs, await this.repo.affiliations(trip.ownerId));
    const { agencyId } = trip.agency;
    return !isAffiliated(theirs) || theirs.advises.includes(agencyId) || theirs.clientOf.includes(agencyId);
  }

  private async isPair(userId: number, otherId: number): Promise<boolean> {
    const affiliationsOf = await this.repo.affiliationsOf([userId, otherId]);
    return isAdviserClientPair(affiliationsOf(userId), affiliationsOf(otherId));
  }

  private async authorizeMemberAdd(trip: TripFacts, body: unknown): Promise<void> {
    const identifier = (body as { identifier?: unknown } | undefined)?.identifier;
    if (typeof identifier !== 'string' || !identifier.trim()) return;
    // The lookup the members route itself uses.
    const target = await this.users.findInvitableByEmailOrUsername(identifier.trim());
    // Answered like an unknown name, so a refusal says nothing about the account.
    if (target && !(await this.mayJoin(trip, target.id))) throw notFound('User not found');
  }

  /** An ownership transfer must not leave an adviser-client pair on the new owner's own trip. */
  private async authorizeTransfer(tripId: number, trip: TripFacts, body: unknown): Promise<void> {
    const newOwnerId = toRowId((body as { newOwnerId?: unknown } | undefined)?.newOwnerId);
    if (newOwnerId === null) return;
    if (trip.agency) {
      const theirs = await this.repo.affiliations(newOwnerId);
      if (!theirs.advises.includes(trip.agency.agencyId)) {
        throw forbidden('Een reis van het reisbureau kan alleen aan een adviseur van dat bureau worden overgedragen.');
      }
      return;
    }
    // The old owner stays on as a member, so every other account on the trip counts.
    const others = [trip.ownerId, ...(await this.repo.memberIds(tripId))].filter((id) => id !== newOwnerId);
    const affiliationsOf = await this.repo.affiliationsOf([newOwnerId, ...others]);
    if (others.some((id) => isAdviserClientPair(affiliationsOf(newOwnerId), affiliationsOf(id)))) {
      throw notFound('User not found');
    }
  }

  private async authorizeJournalLink(route: RoutdRoute, tripId: number, body: unknown): Promise<void> {
    const request = (body ?? {}) as { journey_id?: unknown; members?: unknown };
    const journeyId = toRowId(request.journey_id);
    const owner =
      route.method === 'PUT'
        ? journeyId === null
          ? null
          : await this.repo.journeyOwner(journeyId)
        : await this.repo.linkedJournalOwner(tripId);
    if (owner === null || !Array.isArray(request.members)) return;
    const members = request.members
      .map((member) => toRowId((member as { user_id?: unknown } | undefined)?.user_id))
      .filter((id): id is number => id !== null);
    const affiliationsOf = await this.repo.affiliationsOf([owner, ...members]);
    if (members.some((id) => isAdviserClientPair(affiliationsOf(id), affiliationsOf(owner)))) {
      throw forbidden('Not allowed');
    }
  }

  private async authorizeContributor(route: RoutdRoute, req: RoutdRequest): Promise<void> {
    if (route.method !== 'POST' && route.method !== 'PATCH') return;
    const journeyId = toRowId(req.params.id);
    const target = toRowId(route.method === 'POST' ? (req.body as { user_id?: unknown })?.user_id : req.params.userId);
    if (journeyId === null || target === null) return;
    const owner = await this.repo.journeyOwner(journeyId);
    if (owner !== null && (await this.isPair(owner, target))) throw forbidden('Not allowed');
  }

  private async authorizeInvite(token: string, user: User): Promise<void> {
    const invites = this.moduleRef.get(TripInviteService, { strict: false });
    const invite = await invites.resolve(token);
    if (!invite) return;
    const trip = await this.repo.tripFacts(invite.trip_id);
    if (trip && !(await this.mayJoin(trip, user.id))) throw notFound('Invalid or expired invite link');
  }

  /** The assistant's tools act as the user past these rules, so agencies and their clients do not get it. */
  private async authorizeAssistant(user: User): Promise<void> {
    if (isAffiliated(await this.repo.affiliations(user.id))) {
      throw forbidden('De assistent is niet beschikbaar voor reisbureaus en hun klanten.');
    }
  }

  /** MCP calls the services past this interceptor: once agencies exist, only the admin may use it. */
  private async authorizeMcp(req: RoutdRequest): Promise<void> {
    if (!(await this.repo.hasAnyAgency())) return;
    const transport = this.moduleRef.get(McpTransportService, { strict: false });
    const verified = await transport.verifyToken(req.headers.authorization);
    if (verified && verified.user.role !== 'admin') {
      throw forbidden('MCP is on this installation only available to the administrator.');
    }
  }
}
