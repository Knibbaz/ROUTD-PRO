import { RoutdAccessService, type RoutdRequest } from './routd-access.service';
import { routeOf } from './routd-route';
import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';

import { Observable } from 'rxjs';
import { mergeMap } from 'rxjs/operators';

/**
 * Applies the ROUTD access rules to every HTTP request, after the core's guards
 * have identified the user and before the route's own handler and upload
 * parsers run.
 */
@Injectable()
export class RoutdAccessInterceptor implements NestInterceptor {
  constructor(private readonly access: RoutdAccessService) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    if (context.getType() !== 'http') return next.handle();
    const req = context.switchToHttp().getRequest<RoutdRequest>();
    const routePath = (req.route as { path?: unknown } | undefined)?.path;
    if (typeof routePath !== 'string') return next.handle();
    const route = routeOf(routePath, req.method, req.params as Record<string, string>);

    try {
      await this.access.authorize(route, req);
    } catch (error) {
      await drainUpload(req);
      throw error;
    }

    if (!this.access.filtersResponse(route)) return next.handle();
    return next.handle().pipe(mergeMap((body: unknown) => this.access.filterResponse(route, req, body)));
  }
}

/**
 * A refused upload is read to the end first: answering while the client is
 * still sending gets them a reset connection instead of the reason.
 */
async function drainUpload(req: RoutdRequest): Promise<void> {
  if (!req.is('multipart/form-data') || req.readableEnded || req.destroyed) return;
  await new Promise<void>((resolve) => {
    const done = (): void => resolve();
    req.once('end', done).once('close', done).once('error', done);
    req.resume();
  });
}
