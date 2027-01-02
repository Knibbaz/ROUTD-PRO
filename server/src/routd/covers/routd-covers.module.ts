import { RealtimeModule } from '../../nest/realtime/realtime.module';
import { StorageModule } from '../../nest/storage/storage.module';
import { TripsModule } from '../../nest/trips/trips.module';
import { UnsplashModule } from '../../nest/unsplash/unsplash.module';
import { RoutdCoverInterceptor } from './routd-cover.interceptor';
import { RoutdCoverService } from './routd-cover.service';
import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';

@Module({
  imports: [TripsModule, UnsplashModule, StorageModule, RealtimeModule],
  providers: [RoutdCoverService, { provide: APP_INTERCEPTOR, useClass: RoutdCoverInterceptor }],
})
export class RoutdCoversModule {}
