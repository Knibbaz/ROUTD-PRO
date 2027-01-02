import { toRowId } from '../../db/row-id';

/** What a request is aimed at, read from the route Express matched rather than from the URL. */
export interface RoutdRoute {
  /** The declared route with every parameter as `:`, e.g. `api/trips/:/days/:/notes`. */
  pattern: string;
  method: string;
  /** The trip the path names (the parameter after a `trips` segment), or null. */
  tripId: number | null;
  /** What follows the trip id in the pattern (`''` for the trip itself), or null without a trip. */
  tripPath: string | null;
}

/**
 * `routePath` is `req.route.path`, the route as the controller declared it:
 * Express matches paths case-insensitively, so the raw URL would let a
 * differently cased request slip past a string comparison.
 */
export function routeOf(routePath: string, method: string, params: Record<string, string>): RoutdRoute {
  const segments = routePath.split('/').filter(Boolean);
  const pattern = segments.map(asPlaceholder).join('/');
  const trips = segments.findIndex((s, i) => s === 'trips' && segments[i + 1]?.startsWith(':'));
  if (trips < 0) return { pattern, method, tripId: null, tripPath: null };
  // toRowId, as the routes themselves read it: '0x5' names no trip.
  const tripId = toRowId(params[segments[trips + 1].slice(1)]);
  const tripPath = segments
    .slice(trips + 2)
    .map(asPlaceholder)
    .join('/');
  return { pattern, method, tripId, tripPath: tripId === null ? null : tripPath };
}

const asPlaceholder = (segment: string): string => (segment.startsWith(':') ? ':' : segment);
