import { CurrentUser } from '../../nest/auth-core/current-user.decorator';
import { JwtAuthGuard } from '../../nest/auth-core/jwt-auth.guard';
import { ResponseContract } from '../../nest/common/response-contract';
import { rowId } from '../../nest/common/row-id.pipe';
import type { User } from '../../types';
import { RoutdShareService } from './routd-share.service';
import { Controller, Get, Param, Res, UseGuards } from '@nestjs/common';
import { routdShareListResponseSchema, routdSharedContentResponseSchema } from '@trek/shared';

import type { Response } from 'express';

/** What an adviser reads of the items their clients share. Read-only. */
@Controller('api/routd/bureau')
@UseGuards(JwtAuthGuard)
export class RoutdBureauSharesController {
  constructor(private readonly shares: RoutdShareService) {}

  @Get('clients/:clientId/shares')
  @ResponseContract(routdShareListResponseSchema)
  async byClient(@CurrentUser() user: User, @Param('clientId', rowId('Klant niet gevonden.')) clientId: number) {
    return { shares: await this.shares.sharedByClient(user.id, clientId) };
  }

  @Get('shares/:id')
  @ResponseContract(routdSharedContentResponseSchema)
  async read(@CurrentUser() user: User, @Param('id', rowId('Gedeeld item niet gevonden.')) id: number) {
    return await this.shares.read(user.id, id);
  }

  // response-contract-exempt: streams the photo bytes through @Res().
  @Get('shares/:id/photos/:photoId/:kind')
  async photo(
    @CurrentUser() user: User,
    @Param('id', rowId('Gedeeld item niet gevonden.')) id: number,
    @Param('photoId', rowId('Gedeeld item niet gevonden.')) photoId: number,
    @Param('kind') kind: string,
    @Res() res: Response,
  ): Promise<void> {
    const size = kind === 'thumbnail' || kind === 'preview' ? kind : 'original';
    await this.shares.streamPhoto(user.id, id, photoId, size, res);
  }
}
