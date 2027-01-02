import { badRequest, conflict, forbidden, notFound } from '../../nest/common/domain-error';
import { TripsService } from '../../nest/trips/trips.service';
import type { User } from '../../types';
import { RoutdAgencyService } from '../agency/routd-agency.service';
import { RoutdAgencyRepository, type RoutdAgencyTripRow, type RoutdClientRow } from '../db/routd-agency.repository';
import type { RoutdAgencyRole, RoutdRow } from '../db/routd-tables';
import { RoutdAccountService } from './routd-account.service';
import { RoutdInviteService, type RoutdSent } from './routd-invite.service';
import { Injectable } from '@nestjs/common';
import type {
  RoutdAgencyProfile,
  RoutdAgencyTrip,
  RoutdAgencyUpdateRequest,
  RoutdBureauResponse,
  RoutdClient,
  RoutdClientCreateRequest,
  RoutdClientCreateResponse,
  RoutdDelivery,
  RoutdTripCreateRequest,
  RoutdTripUpdateRequest,
} from '@trek/shared';

type Actor = Pick<User, 'id' | 'role'>;

/**
 * What an adviser does in the management screen. Every method works on the one
 * agency the adviser belongs to; anybody else gets 404.
 */
@Injectable()
export class RoutdBureauService {
  constructor(
    private readonly agencies: RoutdAgencyRepository,
    private readonly agencyService: RoutdAgencyService,
    private readonly accounts: RoutdAccountService,
    private readonly invites: RoutdInviteService,
    private readonly trips: TripsService,
  ) {}

  async overview(userId: number): Promise<RoutdBureauResponse> {
    const { agencyId, role } = await this.membership(userId);
    return {
      agency: profileOf(await this.agency(agencyId)),
      role,
      mailConfigured: await this.invites.mailConfigured(),
    };
  }

  async updateProfile(userId: number, body: RoutdAgencyUpdateRequest): Promise<RoutdBureauResponse> {
    const { agencyId, role } = await this.membership(userId);
    if (role !== 'owner') throw forbidden('Alleen de eigenaar van het reisbureau kan de huisstijl wijzigen.');
    await this.agencies.updateAgency(agencyId, {
      name: body.name,
      logo: body.logo,
      color: body.color,
      contact_name: body.contactName || null,
      contact_email: body.contactEmail || null,
      contact_phone: body.contactPhone || null,
      emergency_phone: body.emergencyPhone || null,
    });
    return this.overview(userId);
  }

  async clients(userId: number): Promise<RoutdClient[]> {
    const { agencyId } = await this.membership(userId);
    const rows = await this.agencies.clients(agencyId);
    const counts = await this.agencies.tripCountsByClient(agencyId);
    return rows.map((row) => clientOf(row, counts.get(row.user_id) ?? 0));
  }

  /**
   * Makes the account if needed, and invites a client who cannot sign in yet.
   *
   * @txIndependent the account and the link are complete before the mail goes
   * out, and a mail that fails can be sent again.
   */
  async addClient(adviser: Actor, body: RoutdClientCreateRequest): Promise<RoutdClientCreateResponse> {
    const { agencyId } = await this.membership(adviser.id);
    const userId = await this.accounts.findOrCreate(body.name, body.email);
    await this.agencyService.addClient(agencyId, userId, adviser.id, body.note || null);
    const delivery = (await this.invites.canSignIn(userId))
      ? 'not_needed'
      : (await this.welcome(agencyId, userId)).delivery;
    return { client: await this.client(agencyId, userId), delivery };
  }

  async inviteAgain(adviser: Actor, clientId: number): Promise<RoutdDelivery> {
    const { agencyId } = await this.membership(adviser.id);
    await this.client(agencyId, clientId);
    return (await this.welcome(agencyId, clientId)).delivery;
  }

  async tripList(userId: number): Promise<RoutdAgencyTrip[]> {
    const { agencyId } = await this.membership(userId);
    return (await this.agencies.trips(agencyId)).map(tripOf);
  }

  async createTrip(adviser: Actor, body: RoutdTripCreateRequest): Promise<RoutdAgencyTrip> {
    const { agencyId } = await this.membership(adviser.id);
    if (!(await this.trips.can('trip_create', adviser.role, null, adviser.id, false))) {
      throw forbidden('Je mag geen reizen aanmaken.');
    }
    if (body.startDate && body.endDate && body.endDate < body.startDate) {
      throw badRequest('De einddatum ligt vóór de begindatum.');
    }
    const tripId = await this.agencyService.createAgencyTrip(agencyId, adviser, {
      title: body.title,
      start_date: body.startDate,
      end_date: body.endDate,
      clientId: body.clientId,
    });
    return this.trip(agencyId, tripId);
  }

  async updateTrip(adviser: Actor, tripId: number, body: RoutdTripUpdateRequest): Promise<RoutdAgencyTrip> {
    const { agencyId } = await this.membership(adviser.id);
    const trip = await this.trip(agencyId, tripId);
    const linkTo = body.clientId !== undefined && body.clientId !== trip.clientId ? body.clientId : undefined;
    if (linkTo !== undefined) {
      if (trip.clientId !== null) throw conflict('Deze reis heeft al een klant.');
      await this.client(agencyId, linkTo);
    }
    if (body.status !== undefined || linkTo !== undefined) {
      await this.agencies.updateAgencyTrip(tripId, {
        ...(body.status === undefined ? {} : { status: body.status }),
        ...(linkTo === undefined ? {} : { client_id: linkTo }),
      });
    }
    return this.trip(agencyId, tripId);
  }

  /**
   * Puts the client on the trip and tells them it is ready.
   *
   * @txIndependent the client is on the trip before the mail goes out, and
   * adding them notifies on its own.
   */
  async inviteToTrip(adviser: Actor, tripId: number): Promise<RoutdDelivery> {
    const { agencyId } = await this.membership(adviser.id);
    const trip = await this.trip(agencyId, tripId);
    if (trip.clientId === null) throw badRequest('Koppel eerst een klant aan deze reis.');
    await this.agencyService.inviteClient(tripId, adviser);
    const { name } = await this.agency(agencyId);
    const sent = await this.invites.invite(trip.clientId, {
      subject: `Je reis "${trip.title}" staat klaar`,
      body: `${name} heeft je reis "${trip.title}" voor je klaargezet.`,
      footer: `Je krijgt deze mail omdat ${name} deze reis met je deelt.`,
      path: `/trips/${tripId}`,
    });
    return sent.delivery;
  }

  private async welcome(agencyId: number, userId: number): Promise<RoutdSent> {
    const { name } = await this.agency(agencyId);
    return this.invites.invite(userId, {
      subject: `${name} nodigt je uit`,
      body: `${name} heeft een account voor je gemaakt, zodat je de reizen die ze voor je samenstellen kunt bekijken.`,
      footer: `Je krijgt deze mail omdat ${name} je als klant heeft toegevoegd.`,
      path: '/dashboard',
    });
  }

  private async membership(userId: number): Promise<{ agencyId: number; role: RoutdAgencyRole }> {
    const mine = await this.agencies.adviserOf(userId);
    if (!mine) throw notFound('Reisbureau niet gevonden.');
    return mine;
  }

  private async agency(agencyId: number): Promise<RoutdRow<'routd_agencies'>> {
    const row = await this.agencies.findAgency(agencyId);
    if (!row) throw notFound('Reisbureau niet gevonden.');
    return row;
  }

  private async client(agencyId: number, userId: number): Promise<RoutdClient> {
    const [row] = await this.agencies.clients(agencyId, userId);
    if (!row) throw notFound('Klant niet gevonden.');
    const counts = await this.agencies.tripCountsByClient(agencyId);
    return clientOf(row, counts.get(userId) ?? 0);
  }

  private async trip(agencyId: number, tripId: number): Promise<RoutdAgencyTrip> {
    const [row] = await this.agencies.trips(agencyId, tripId);
    if (!row) throw notFound('Reis niet gevonden.');
    return tripOf(row);
  }
}

function profileOf(row: RoutdRow<'routd_agencies'>): RoutdAgencyProfile {
  return {
    id: row.id,
    name: row.name,
    logo: row.logo,
    color: row.color,
    contactName: row.contact_name,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    emergencyPhone: row.emergency_phone,
  };
}

function clientOf(row: RoutdClientRow, tripCount: number): RoutdClient {
  return {
    userId: row.user_id,
    name: row.display_name || row.username,
    email: row.email,
    note: row.note,
    tripCount,
    activated: !!row.login_count,
  };
}

function tripOf(row: RoutdAgencyTripRow): RoutdAgencyTrip {
  return {
    tripId: row.trip_id,
    title: row.title,
    startDate: row.start_date,
    endDate: row.end_date,
    status: row.status,
    clientId: row.client_id,
    clientName: row.client_id === null ? null : row.display_name || row.username,
    invited: row.member_id !== null,
  };
}
