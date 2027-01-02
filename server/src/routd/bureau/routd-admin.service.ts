import { notFound } from '../../nest/common/domain-error';
import type { User } from '../../types';
import { RoutdAgencyService } from '../agency/routd-agency.service';
import { RoutdAgencyRepository } from '../db/routd-agency.repository';
import { RoutdAccountService } from './routd-account.service';
import { RoutdInviteService } from './routd-invite.service';
import { Injectable } from '@nestjs/common';
import type {
  RoutdAdminAgency,
  RoutdAdminAgencyListResponse,
  RoutdAdviserAddRequest,
  RoutdAdviserAddResponse,
} from '@trek/shared';

/** The installation admin: agencies and who advises them. */
@Injectable()
export class RoutdAdminService {
  constructor(
    private readonly agencies: RoutdAgencyRepository,
    private readonly agencyService: RoutdAgencyService,
    private readonly accounts: RoutdAccountService,
    private readonly invites: RoutdInviteService,
  ) {}

  async list(): Promise<RoutdAdminAgencyListResponse> {
    const [agencies, advisers, clients, trips] = await Promise.all([
      this.agencies.listAgencies(),
      this.agencies.allAdvisers(),
      this.agencies.clientCounts(),
      this.agencies.tripCounts(),
    ]);
    return {
      agencies: agencies.map(({ id, name }) => ({
        id,
        name,
        advisers: advisers
          .filter((a) => a.agency_id === id)
          .map((a) => ({ userId: a.user_id, name: a.display_name || a.username, email: a.email, role: a.role })),
        clientCount: clients.get(id) ?? 0,
        tripCount: trips.get(id) ?? 0,
      })),
      mailConfigured: await this.invites.mailConfigured(),
    };
  }

  async create(name: string): Promise<RoutdAdminAgency> {
    const id = await this.agencyService.createAgency(name);
    return { id, name, advisers: [], clientCount: 0, tripCount: 0 };
  }

  /**
   * The first adviser of an agency owns it.
   *
   * @txIndependent the account, the membership and the invitation are each
   * complete on their own; adding the same adviser again sends the mail again.
   */
  async addAdviser(
    admin: Pick<User, 'id' | 'role'>,
    agencyId: number,
    body: RoutdAdviserAddRequest,
  ): Promise<RoutdAdviserAddResponse> {
    const agency = await this.agencies.findAgency(agencyId);
    if (!agency) throw notFound('Reisbureau niet gevonden.');
    const role = (await this.agencies.adviserIds(agencyId)).length === 0 ? 'owner' : 'advisor';
    const userId = await this.accounts.findOrCreate(body.name, body.email);
    await this.agencyService.addAdviser(agencyId, userId, role, admin);
    if (await this.invites.canSignIn(userId)) return { delivery: 'not_needed', link: null };
    const sent = await this.invites.invite(userId, {
      subject: `Je bent reisadviseur van ${agency.name}`,
      body: `Er staat een account voor je klaar om namens ${agency.name} reizen te maken voor klanten.`,
      footer: `Je krijgt deze mail omdat je als adviseur van ${agency.name} bent toegevoegd.`,
      path: '/bureau',
    });
    return { delivery: sent.delivery, link: sent.delivery === 'email' ? null : sent.link };
  }
}
