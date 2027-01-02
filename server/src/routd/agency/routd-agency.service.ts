import { TripAddonsService } from '../../nest/addons/trip-addons.service';
import { badRequest, conflict, notFound } from '../../nest/common/domain-error';
import { inOrder } from '../../nest/common/in-order';
import { UnitOfWork } from '../../nest/database/unit-of-work';
import { TripMemberWritesService } from '../../nest/trip-members/trip-member-writes.service';
import { TripMembersService } from '../../nest/trip-members/trip-members.service';
import { TripAccessService } from '../../nest/trip-membership/trip-access.service';
import { TripsService } from '../../nest/trips/trips.service';
import type { User } from '../../types';
import { RoutdAccessRepository } from '../db/routd-access.repository';
import { RoutdAgencyRepository } from '../db/routd-agency.repository';
import type { RoutdAgencyRole } from '../db/routd-tables';
import { Injectable } from '@nestjs/common';

type Actor = Pick<User, 'id' | 'role'>;

export interface NewAgencyTrip {
  title: string;
  start_date?: string | null;
  end_date?: string | null;
  clientId?: number | null;
}

/**
 * Agencies and the trips they make (docs/routd-pro-ontwerp.md §3.2). An agency
 * trip is an ordinary TREK trip: the adviser owns it, every adviser of the
 * agency is a member, and the client once invited. The rules that keep an
 * adviser out of a client's own trips and journals are checked here when a
 * link is made, and by the access interceptor on every request after it.
 */
@Injectable()
export class RoutdAgencyService {
  constructor(
    private readonly agencies: RoutdAgencyRepository,
    private readonly access: RoutdAccessRepository,
    private readonly trips: TripsService,
    private readonly roster: TripMembersService,
    private readonly memberWrites: TripMemberWritesService,
    private readonly tripAddons: TripAddonsService,
    private readonly tripAccess: TripAccessService,
    private readonly uow: UnitOfWork,
  ) {}

  createAgency(name: string): Promise<number> {
    return this.agencies.insertAgency(name);
  }

  async addAdviser(agencyId: number, userId: number, role: RoutdAgencyRole, by: Actor): Promise<void> {
    await this.requireAccount(agencyId, userId);
    await this.uow.transactional(async () => {
      const theirs = await this.access.affiliations(userId);
      if (theirs.advises.includes(agencyId)) return;
      if (theirs.advises.length > 0) throw conflict('Deze gebruiker is al adviseur bij een ander reisbureau.');
      if (theirs.clientOf.includes(agencyId)) throw conflict('Deze gebruiker is klant van dit reisbureau.');
      await this.refuseSharedOwnItems(userId, await this.agencies.clientIds(agencyId));
      await this.agencies.insertMember(agencyId, userId, role);
    });
    // Outside the transaction: each add broadcasts on its own.
    await inOrder(await this.agencies.agencyTripIdsAndOwners(agencyId), (trip) =>
      this.addToTrip(trip.trip_id, trip.user_id, userId, by),
    );
  }

  async addClient(agencyId: number, userId: number, addedBy: number, note: string | null = null): Promise<void> {
    await this.requireAccount(agencyId, userId);
    await this.uow.transactional(async () => {
      const theirs = await this.access.affiliations(userId);
      if (theirs.advises.includes(agencyId)) throw conflict('Deze gebruiker is adviseur van dit reisbureau.');
      if (theirs.clientOf.includes(agencyId)) return;
      await this.refuseSharedOwnItems(userId, await this.agencies.adviserIds(agencyId));
      await this.agencies.insertClient(agencyId, userId, addedBy, note);
    });
  }

  /**
   * @txIndependent the trip and its agency record commit together; each adviser
   * is then added on their own, since adding someone tells the open tabs.
   */
  async createAgencyTrip(agencyId: number, adviser: Actor, data: NewAgencyTrip): Promise<number> {
    const clientId = data.clientId ?? null;
    await this.requireAdviser(agencyId, adviser.id);
    if (clientId !== null && !(await this.access.affiliations(clientId)).clientOf.includes(agencyId)) {
      throw notFound('Klant niet gevonden.');
    }
    const tripId = await this.uow.transactional(async () => {
      const created = await this.trips.create(adviser.id, {
        title: data.title,
        start_date: data.start_date ?? undefined,
        end_date: data.end_date ?? undefined,
      });
      await this.agencies.insertAgencyTrip(Number(created.tripId), agencyId, clientId, adviser.id);
      return Number(created.tripId);
    });
    await inOrder(await this.agencies.adviserIds(agencyId), (userId) =>
      this.addToTrip(tripId, adviser.id, userId, adviser),
    );
    return tripId;
  }

  /** Puts the trip's client on it. Until then the client does not see an offer. */
  async inviteClient(tripId: number, adviser: Actor): Promise<void> {
    const trip = await this.access.tripFacts(tripId);
    if (!trip?.agency) throw notFound('Reis niet gevonden.');
    await this.requireAdviser(trip.agency.agencyId, adviser.id);
    if (trip.agency.clientId === null) throw badRequest('Aan deze reis is nog geen klant gekoppeld.');
    await this.addToTrip(tripId, trip.ownerId, trip.agency.clientId, adviser);
  }

  private async addToTrip(tripId: number, ownerId: number, userId: number, by: Actor): Promise<void> {
    if (await this.tripAccess.findAccessible(tripId, userId)) return;
    const email = await this.agencies.accountEmail(userId);
    if (email === null) throw notFound('Gebruiker niet gevonden.');
    // TripMemberWritesService.addMember without its invitation: that one mails every
    // adviser about every trip of the agency, and a client gets the agency's own mail.
    const { member } = await this.roster.addMember(tripId, email, ownerId, by.id);
    this.memberWrites.restWriter(tripId, by, undefined).events.emit('member:added', { member });
    await this.tripAddons.reattachJoinedMember(tripId, userId);
  }

  private async requireAccount(agencyId: number, userId: number): Promise<void> {
    if (!(await this.agencies.agencyExists(agencyId))) throw notFound('Reisbureau niet gevonden.');
    if ((await this.agencies.accountEmail(userId)) === null) throw notFound('Gebruiker niet gevonden.');
  }

  private async requireAdviser(agencyId: number, userId: number): Promise<void> {
    if (!(await this.access.affiliations(userId)).advises.includes(agencyId)) {
      throw notFound('Reisbureau niet gevonden.');
    }
  }

  /**
   * Refuses to link two accounts as adviser and client while one of them is
   * already on a trip or journal of the other: the adviser would see it.
   */
  private async refuseSharedOwnItems(userId: number, others: number[]): Promise<void> {
    if (await this.agencies.sharesOwnTrip(userId, others)) {
      throw conflict(
        'Deze gebruiker deelt al een eigen reis met iemand van het reisbureau. Haal die eerst van de reis.',
      );
    }
    if (await this.agencies.sharesJournal(userId, others)) {
      throw conflict(
        'Deze gebruiker deelt al een dagboek met iemand van het reisbureau. Haal die eerst uit het dagboek.',
      );
    }
  }
}
