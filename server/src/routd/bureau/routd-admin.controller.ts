import { AuditService } from '../../nest/audit/audit.service';
import { getClientIp } from '../../nest/audit/client-ip';
import { AdminGuard } from '../../nest/auth-core/admin.guard';
import { CurrentUser } from '../../nest/auth-core/current-user.decorator';
import { JwtAuthGuard } from '../../nest/auth-core/jwt-auth.guard';
import { ResponseContract } from '../../nest/common/response-contract';
import { rowId } from '../../nest/common/row-id.pipe';
import type { User } from '../../types';
import { RoutdAdminService } from './routd-admin.service';
import { RoutdAdviserAddDto, RoutdAgencyCreateDto } from './routd-bureau.dto';
import { Body, Controller, Get, HttpCode, Param, Post, Req, UseGuards } from '@nestjs/common';
import {
  routdAdminAgencyListResponseSchema,
  routdAdminAgencySchema,
  routdAdviserAddResponseSchema,
} from '@trek/shared';

import type { Request } from 'express';

/** Agencies on this installation, for its admin. Both writes are audited. */
@Controller('api/routd/admin')
@UseGuards(JwtAuthGuard, AdminGuard)
export class RoutdAdminController {
  constructor(
    private readonly admin: RoutdAdminService,
    private readonly audit: AuditService,
  ) {}

  @Get('agencies')
  @ResponseContract(routdAdminAgencyListResponseSchema)
  async list() {
    return await this.admin.list();
  }

  @Post('agencies')
  @ResponseContract(routdAdminAgencySchema)
  async create(@CurrentUser() user: User, @Body() body: RoutdAgencyCreateDto, @Req() req: Request) {
    const agency = await this.admin.create(body.name);
    await this.audit.writeAudit({
      userId: user.id,
      action: 'routd.agency_create',
      resource: String(agency.id),
      ip: getClientIp(req),
      details: { name: agency.name },
    });
    return agency;
  }

  @Post('agencies/:agencyId/advisers')
  @HttpCode(200)
  @ResponseContract(routdAdviserAddResponseSchema)
  async addAdviser(
    @CurrentUser() user: User,
    @Param('agencyId', rowId('Reisbureau niet gevonden.')) agencyId: number,
    @Body() body: RoutdAdviserAddDto,
    @Req() req: Request,
  ) {
    const added = await this.admin.addAdviser(user, agencyId, body);
    await this.audit.writeAudit({
      userId: user.id,
      action: 'routd.adviser_add',
      resource: String(agencyId),
      ip: getClientIp(req),
      details: { email: body.email },
    });
    return added;
  }
}
