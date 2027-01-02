import { CurrentUser } from '../../nest/auth-core/current-user.decorator';
import { JwtAuthGuard } from '../../nest/auth-core/jwt-auth.guard';
import { DomainError } from '../../nest/common/domain-error';
import { RateLimitService } from '../../nest/common/rate-limit.service';
import { ResponseContract } from '../../nest/common/response-contract';
import { rowId } from '../../nest/common/row-id.pipe';
import type { User } from '../../types';
import { RoutdAgencyUpdateDto, RoutdClientCreateDto, RoutdTripCreateDto, RoutdTripUpdateDto } from './routd-bureau.dto';
import { RoutdBureauService } from './routd-bureau.service';
import { Body, Controller, Get, HttpCode, Param, Patch, Post, Put, UseGuards } from '@nestjs/common';
import {
  routdAgencyTripListResponseSchema,
  routdAgencyTripResponseSchema,
  routdBureauResponseSchema,
  routdClientCreateResponseSchema,
  routdClientListResponseSchema,
  routdDeliveryResponseSchema,
} from '@trek/shared';

/** The agency's own management screen, for its advisers. */
@Controller('api/routd/bureau')
@UseGuards(JwtAuthGuard)
export class RoutdBureauController {
  constructor(
    private readonly bureau: RoutdBureauService,
    private readonly rl: RateLimitService,
  ) {}

  @Get()
  @ResponseContract(routdBureauResponseSchema)
  async overview(@CurrentUser() user: User) {
    return await this.bureau.overview(user.id);
  }

  @Put()
  @ResponseContract(routdBureauResponseSchema)
  async update(@CurrentUser() user: User, @Body() body: RoutdAgencyUpdateDto) {
    return await this.bureau.updateProfile(user.id, body);
  }

  @Get('clients')
  @ResponseContract(routdClientListResponseSchema)
  async clients(@CurrentUser() user: User) {
    return { clients: await this.bureau.clients(user.id) };
  }

  @Post('clients')
  @ResponseContract(routdClientCreateResponseSchema)
  async addClient(@CurrentUser() user: User, @Body() body: RoutdClientCreateDto) {
    await this.limitMail(user);
    return await this.bureau.addClient(user, body);
  }

  @Post('clients/:clientId/invite')
  @HttpCode(200)
  @ResponseContract(routdDeliveryResponseSchema)
  async inviteAgain(@CurrentUser() user: User, @Param('clientId', rowId('Klant niet gevonden.')) clientId: number) {
    await this.limitMail(user);
    return { delivery: await this.bureau.inviteAgain(user, clientId) };
  }

  @Get('trips')
  @ResponseContract(routdAgencyTripListResponseSchema)
  async trips(@CurrentUser() user: User) {
    return { trips: await this.bureau.tripList(user.id) };
  }

  @Post('trips')
  @ResponseContract(routdAgencyTripResponseSchema)
  async createTrip(@CurrentUser() user: User, @Body() body: RoutdTripCreateDto) {
    return { trip: await this.bureau.createTrip(user, body) };
  }

  @Patch('trips/:tripId')
  @ResponseContract(routdAgencyTripResponseSchema)
  async updateTrip(
    @CurrentUser() user: User,
    @Param('tripId', rowId('Reis niet gevonden.')) tripId: number,
    @Body() body: RoutdTripUpdateDto,
  ) {
    return { trip: await this.bureau.updateTrip(user, tripId, body) };
  }

  @Post('trips/:tripId/invite')
  @HttpCode(200)
  @ResponseContract(routdDeliveryResponseSchema)
  async inviteToTrip(@CurrentUser() user: User, @Param('tripId', rowId('Reis niet gevonden.')) tripId: number) {
    await this.limitMail(user);
    return { delivery: await this.bureau.inviteToTrip(user, tripId) };
  }

  /** Each of these may send mail to a client's address. */
  private async limitMail(user: User): Promise<void> {
    if (!(await this.rl.check('routd_invite', String(user.id), 30, 15 * 60 * 1000, Date.now()))) {
      throw new DomainError(429, 'Te veel uitnodigingen in korte tijd. Probeer het later opnieuw.');
    }
  }
}
