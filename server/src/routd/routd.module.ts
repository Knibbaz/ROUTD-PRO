import { PasswordResetTokens } from '../db/entities/PasswordResetTokens.entity';
import { Users } from '../db/entities/Users.entity';
import { AuditModule } from '../nest/audit/audit.module';
import { RateLimitModule } from '../nest/common/rate-limit.module';
import { DatabaseLifecycleModule } from '../nest/database/database-lifecycle.module';
import { MemoriesModule } from '../nest/memories/memories.module';
import { MailerModule } from '../nest/notifications/mailer/mailer.module';
import { TripMembersModule } from '../nest/trip-members/trip-members.module';
import { TripMembershipModule } from '../nest/trip-membership/trip-membership.module';
import { TripsModule } from '../nest/trips/trips.module';
import { RoutdAccessInterceptor } from './access/routd-access.interceptor';
import { RoutdAccessService } from './access/routd-access.service';
import { RoutdAgencyService } from './agency/routd-agency.service';
import { RoutdContextService } from './agency/routd-context.service';
import { RoutdAccountService } from './bureau/routd-account.service';
import { RoutdAdminController } from './bureau/routd-admin.controller';
import { RoutdAdminService } from './bureau/routd-admin.service';
import { RoutdBureauController } from './bureau/routd-bureau.controller';
import { RoutdBureauService } from './bureau/routd-bureau.service';
import { RoutdInviteService } from './bureau/routd-invite.service';
import { RoutdAccessRepository } from './db/routd-access.repository';
import { RoutdAgencyRepository } from './db/routd-agency.repository';
import { RoutdSchemaService } from './db/routd-schema.service';
import { RoutdShareRepository } from './db/routd-share.repository';
import { RoutdSharedContentRepository } from './db/routd-shared-content.repository';
import { RoutdBureauSharesController } from './sharing/routd-bureau-shares.controller';
import { RoutdMyController } from './sharing/routd-my.controller';
import { RoutdShareService } from './sharing/routd-share.service';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';

/**
 * ROUTD Pro: travel agencies on top of TREK, beside the core rather than in it.
 * Hooked in through nest/managed/managed-ext.module.ts. Its access interceptor
 * is global: it applies to every route of the application.
 */
@Module({
  imports: [
    MikroOrmModule.forFeature([Users, PasswordResetTokens]),
    AuditModule,
    DatabaseLifecycleModule,
    MailerModule,
    MemoriesModule,
    RateLimitModule,
    TripMembersModule,
    TripMembershipModule,
    TripsModule,
  ],
  controllers: [RoutdMyController, RoutdBureauSharesController, RoutdBureauController, RoutdAdminController],
  providers: [
    RoutdSchemaService,
    RoutdAccessRepository,
    RoutdAgencyRepository,
    RoutdShareRepository,
    RoutdSharedContentRepository,
    RoutdAccessService,
    RoutdAgencyService,
    RoutdContextService,
    RoutdShareService,
    RoutdAccountService,
    RoutdInviteService,
    RoutdBureauService,
    RoutdAdminService,
    { provide: APP_INTERCEPTOR, useClass: RoutdAccessInterceptor },
  ],
})
export class RoutdModule {}
