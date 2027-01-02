import { Users } from '../db/entities/Users.entity';
import { AddonsModule } from '../nest/addons/addons.module';
import { DatabaseLifecycleModule } from '../nest/database/database-lifecycle.module';
import { MemoriesModule } from '../nest/memories/memories.module';
import { TripMembersModule } from '../nest/trip-members/trip-members.module';
import { TripMembershipModule } from '../nest/trip-membership/trip-membership.module';
import { TripsModule } from '../nest/trips/trips.module';
import { RoutdAccessInterceptor } from './access/routd-access.interceptor';
import { RoutdAccessService } from './access/routd-access.service';
import { RoutdAgencyService } from './agency/routd-agency.service';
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
 * ROUTD: travel agencies on top of TREK, beside the core rather than in it.
 * Hooked in through nest/managed/managed-ext.module.ts. Its access interceptor
 * is global: it applies to every route of the application.
 */
@Module({
  imports: [
    MikroOrmModule.forFeature([Users]),
    AddonsModule,
    DatabaseLifecycleModule,
    MemoriesModule,
    TripMembersModule,
    TripMembershipModule,
    TripsModule,
  ],
  controllers: [RoutdMyController, RoutdBureauSharesController],
  providers: [
    RoutdSchemaService,
    RoutdAccessRepository,
    RoutdAgencyRepository,
    RoutdShareRepository,
    RoutdSharedContentRepository,
    RoutdAccessService,
    RoutdAgencyService,
    RoutdShareService,
    { provide: APP_INTERCEPTOR, useClass: RoutdAccessInterceptor },
  ],
})
export class RoutdModule {}
