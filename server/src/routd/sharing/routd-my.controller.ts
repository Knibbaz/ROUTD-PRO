import { CurrentUser } from '../../nest/auth-core/current-user.decorator';
import { JwtAuthGuard } from '../../nest/auth-core/jwt-auth.guard';
import { ResponseContract } from '../../nest/common/response-contract';
import { rowId } from '../../nest/common/row-id.pipe';
import type { User } from '../../types';
import { RoutdShareCreateDto } from './routd-share.dto';
import { RoutdShareService } from './routd-share.service';
import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import {
  routdMyAgencyListResponseSchema,
  routdShareListResponseSchema,
  routdShareResponseSchema,
  successResponseSchema,
} from '@trek/shared';

/** What a client shares with their travel agency, and with whom. */
@Controller('api/routd/my')
@UseGuards(JwtAuthGuard)
export class RoutdMyController {
  constructor(private readonly shares: RoutdShareService) {}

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
