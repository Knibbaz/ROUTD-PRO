import { RoutdAgencyRepository } from '../db/routd-agency.repository';
import { RoutdShareRepository } from '../db/routd-share.repository';
import type { RoutdRow } from '../db/routd-tables';
import { Injectable } from '@nestjs/common';
import type { RoutdBrand, RoutdContextResponse } from '@trek/shared';

const brandOf = (agency: RoutdRow<'routd_agencies'>): RoutdBrand => ({
  id: agency.id,
  name: agency.name,
  logo: agency.logo,
  color: agency.color,
});

/** What an account is to the agencies, for the app's navigation. */
@Injectable()
export class RoutdContextService {
  constructor(
    private readonly agencies: RoutdAgencyRepository,
    private readonly shares: RoutdShareRepository,
  ) {}

  async of(userId: number): Promise<RoutdContextResponse> {
    const adviser = await this.agencies.adviserOf(userId);
    const agency = adviser ? await this.agencies.findAgency(adviser.agencyId) : undefined;
    const clientOf = await this.shares.agenciesOfClient(userId);
    return {
      name: await this.agencies.personName(userId),
      advising: adviser && agency ? { agency: brandOf(agency), role: adviser.role } : null,
      clientOf: clientOf.map(brandOf),
    };
  }
}
