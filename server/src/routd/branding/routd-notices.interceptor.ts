import { routeOf } from '../access/routd-route';
import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import type { SystemNoticeDto } from '@trek/shared';

import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

const DONATION_SITES = ['buymeacoffee.com', 'ko-fi.com', 'patreon.com'];

/**
 * Upstream's announcements about itself (its release notes, the thank-you that
 * asks for donations) are written for people who host TREK, not for agencies
 * and their clients. Operational notices stay.
 */
export function isUpstreamPromotion(notice: SystemNoticeDto): boolean {
  if (notice.release !== undefined) return true;
  return [notice.cta, notice.secondaryCta, notice.tertiaryCta].some(
    (cta) => cta?.kind === 'link' && DONATION_SITES.some((site) => cta.href.includes(site)),
  );
}

/** Leaves those notices out of GET /api/system-notices/active. */
@Injectable()
export class RoutdNoticesInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const req = context.switchToHttp().getRequest<{ method: string; route?: { path?: unknown } }>();
    const path = req.route?.path;
    if (typeof path !== 'string' || routeOf(path, req.method, {}).pattern !== 'api/system-notices/active') {
      return next.handle();
    }
    return next.handle().pipe(map((notices) => (notices as SystemNoticeDto[]).filter((n) => !isUpstreamPromotion(n))));
  }
}
