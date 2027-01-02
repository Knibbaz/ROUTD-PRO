import { TripsController } from '../../nest/trips/trips.controller';
import type { User } from '../../types';
import { RoutdCoverService } from './routd-cover.service';
import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';

import { tap, type Observable } from 'rxjs';

/**
 * Starts the default cover after POST /api/trips has made its trip. The answer does not
 * wait for Unsplash, and a failure leaves the trip as it was.
 */
@Injectable()
export class RoutdCoverInterceptor implements NestInterceptor {
  private readonly logger = new Logger(RoutdCoverInterceptor.name);

  constructor(private readonly covers: RoutdCoverService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getHandler() !== TripsController.prototype.create) return next.handle();
    const { user } = context.switchToHttp().getRequest<{ user: User }>();
    return next.handle().pipe(
      tap((body) => {
        const trip = (body as { trip?: { id: number; title: string; cover_image?: string | null } }).trip;
        if (!trip || trip.cover_image) return;
        this.covers
          .fill(trip.id, trip.title, user)
          .catch((err: unknown) => this.logger.warn(`No default cover for trip ${trip.id}: ${String(err)}`));
      }),
    );
  }
}
