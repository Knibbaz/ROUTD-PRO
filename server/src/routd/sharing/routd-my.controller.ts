import { CurrentUser } from '../../nest/auth-core/current-user.decorator';
import { JwtAuthGuard } from '../../nest/auth-core/jwt-auth.guard';
import { ResponseContract } from '../../nest/common/response-contract';
import { rowId } from '../../nest/common/row-id.pipe';
import type { User } from '../../types';
import { RoutdContextService } from '../agency/routd-context.service';
import { RoutdShareCreateDto } from './routd-share.dto';
import { RoutdShareService } from './routd-share.service';
import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import {
  routdContextResponseSchema,
  routdMyAgencyListResponseSchema,
  routdShareListResponseSchema,
  routdShareResponseSchema,
  successResponseSchema,
} from '@trek/shared';

/** An account's own side of the agencies: which it belongs to and what it shares. */
@Controller('api/routd/my')
@UseGuards(JwtAuthGuard)
export class RoutdMyController {
  constructor(
    private readonly shares: RoutdShareService,
    private readonly contexts: RoutdContextService,
  ) {}

  @Get('context')
  @ResponseContract(routdContextResponseSchema)
  async context(@CurrentUser() user: User) {
    return await this.contexts.of(user.id);
  }

  @Get('agencies')
  @ResponseContract(routdMyAgencyListResponseSchema)
  async agencies(@CurrentUser() user: User) {
    return { agencies: await this.shares.myAgencies(user.id) };
  }

  @Get('shares')
  @ResponseContract(routdShareListResponseSchema)
  async list(@CurrentUser() user: User) {
    return { shares: await this.shares.myShares(user.id) };
  }

  @Post('shares')
  @ResponseContract(routdShareResponseSchema)
  async share(@CurrentUser() user: User, @Body() body: RoutdShareCreateDto) {
    return { share: await this.shares.share(user.id, body) };
  }

  @Delete('shares/:id')
  @ResponseContract(successResponseSchema)
  async revoke(@CurrentUser() user: User, @Param('id', rowId('Gedeeld item niet gevonden.')) id: number) {
    await this.shares.revoke(user.id, id);
    return { success: true as const };
  }
}
