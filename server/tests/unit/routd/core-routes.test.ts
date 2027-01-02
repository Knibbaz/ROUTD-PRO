/**
 * The privacy rules know the core's routes by name (src/routd/access/core-routes.ts).
 * This suite compares those names with the routes the application has, so an
 * upstream release cannot quietly take a rule out of action.
 *
 * It fails after a sync? Look at each route it names and decide:
 * - a new trip write only the agency may do: add it to AGENCY_ONLY;
 * - one the client may do as well: add it to CLIENT_MAY_WRITE below;
 * - a name that is gone: find what upstream calls it now and change the rule.
 */
import { AppModule } from '../../../src/nest/app.module';
import {
  AGENCY_ONLY,
  ASSISTANT_ROUTE,
  ATLAS_PEOPLE,
  CORE_ROUTES,
  CORE_TRIP_PATHS,
  MAIL_TO_TRIP_ROUTE,
  USER_LISTS,
} from '../../../src/routd/access/core-routes';
import { isAgencyOnlyWrite, isRead } from '../../../src/routd/access/routd-access.rules';
import { routeOf, type RoutdRoute } from '../../../src/routd/access/routd-route';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { ModulesContainer } from '@nestjs/core';
import { Test } from '@nestjs/testing';

import { beforeAll, describe, expect, it } from 'vitest';

/** Every write on a trip that a client may do on an agency trip: the plan, and managing their own things. */
const CLIENT_MAY_WRITE: string[] = [
  'DELETE (trip)',
  'DELETE accommodations/:',
  'DELETE assistant/threads/:',
  'DELETE budget/:',
  'DELETE budget/settlements/:',
  'DELETE collections/:',
  'DELETE days/:',
  'DELETE days/:/assignments',
  'DELETE days/:/assignments/:',
  'DELETE feed/token',
  'DELETE guests/:',
  'DELETE invite-link',
  'DELETE members/:',
  'DELETE packing/:',
  'DELETE packing/:/contributors/:',
  'DELETE packing/bags/:',
  'DELETE places/:',
  'DELETE places/:/activities/reservations/:',
  'DELETE places/:/activities/tours/:',
  'DELETE places/:/rating',
  'DELETE reservations/:',
  'DELETE roadtrip/day-boundaries/:',
  'DELETE roadtrip/days/:/vias/:',
  'DELETE share-link',
  'DELETE tags/:',
  'DELETE todo/:',
  'DELETE tour-draft',
  'DELETE tours/:/activities/:',
  'DELETE tours/:/packing-link',
  'POST accommodations',
  'POST assistant/attachments',
  'POST assistant/chat',
  'POST assistant/stop',
  'POST assistant/threads/:/decisions',
  'POST assistant/threads/:/found-places',
  'POST assistant/threads/:/found-places/tour',
  'POST assistant/threads/:/messages/:/share',
  'POST assistant/threads/:/proposals',
  'POST assistant/tool-calls/:/undo',
  'POST budget',
  'POST budget/freeze-rates',
  'POST budget/receipt-scan',
  'POST budget/settlements',
  'POST collections',
  'POST copy',
  'POST cover',
  'POST days',
  'POST days/:/assignments',
  'POST feed/token',
  'POST guests',
  'POST invite-link',
  'POST members',
  'POST packing',
  'POST packing/:/clone',
  'POST packing/:/contributors',
  'POST packing/apply-template/:',
  'POST packing/bags',
  'POST packing/import',
  'POST packing/save-as-template',
  'POST paddle/route',
  'POST places',
  'POST places/:/activities',
  'POST places/:/image',
  'POST places/bulk-delete',
  'POST places/bulk-update',
  'POST places/import/google-list',
  'POST places/import/gpx',
  'POST places/import/map',
  'POST places/import/naver-list',
  'POST reservations',
  'POST roadtrip/charging-lookup',
  'POST roadtrip/days/:/vias',
  'POST roadtrip/days/:/vias/batch',
  'POST roadtrip/google-maps-import',
  'POST share-link',
  'POST ski/route',
  'POST tags',
  'POST todo',
  'POST tours',
  'POST tours/:/copy',
  'POST tours/:/restore-recorded',
  'POST tours/from-collection',
  'POST tours/import/google-maps/preview',
  'POST tours/import/gpx',
  'POST tours/import/gpx/preview',
  'POST tours/poi-search',
  'POST tours/take-over',
  'POST tours/trail-grades',
  'POST tours/wanderer/import',
  'POST tours/wanderer/search',
  'POST tours/wanderer/sources/:/check',
  'POST transfer',
  'PUT (trip)',
  'PUT accommodations/:',
  'PUT addons/:',
  'PUT assignments/:/end-day',
  'PUT assignments/:/move',
  'PUT assignments/:/notes',
  'PUT assignments/:/participants',
  'PUT assignments/:/route',
  'PUT assignments/:/stay',
  'PUT assignments/:/time',
  'PUT assignments/:/transport',
  'PUT budget/:',
  'PUT budget/:/members',
  'PUT budget/:/members/:/paid',
  'PUT budget/:/payers',
  'PUT budget/reorder/categories',
  'PUT budget/reorder/items',
  'PUT budget/settlements/:',
  'PUT days/:',
  'PUT days/:/assignments/reorder',
  'PUT days/:/transport',
  'PUT days/reorder',
  'PUT feed/token',
  'PUT guests/:',
  'PUT packing/:',
  'PUT packing/:/sharing',
  'PUT packing/bags/:',
  'PUT packing/bags/:/members',
  'PUT packing/category-assignees/:',
  'PUT packing/reorder',
  'PUT places/:',
  'PUT places/:/image/from-file',
  'PUT places/:/rating',
  'PUT reservations/:',
  'PUT reservations/:/travelers',
  'PUT reservations/positions',
  'PUT roadtrip/day-boundaries',
  'PUT roadtrip/days/:/vias',
  'PUT roadtrip/days/:/vias/:',
  'PUT roadtrip/preferences',
  'PUT tags/:',
  'PUT todo/:',
  'PUT todo/category-assignees/:',
  'PUT todo/reorder',
  'PUT tour-draft',
  'PUT tour-visits/:/:',
  'PUT tours/:',
  'PUT tours/:/activities',
  'PUT tours/:/obstacle-reviews',
  'PUT tours/:/packing-link',
  'PUT tours/:/paddle-plan',
  'PUT tours/:/ski',
];

/** Routes that name a trip without a `trips/` segment before it, which routeOf reads as no trip. All are reads. */
const TRIP_OUTSIDE_TRIPS: string[] = [
  'api/addons/collections/:/importable/:',
  'api/day-schedule/:',
  'api/day-tints/:',
  'api/integrations/memories/immich/assets/:/:/:/info',
  'api/integrations/memories/immich/assets/:/:/:/original',
  'api/integrations/memories/immich/assets/:/:/:/thumbnail',
  'api/integrations/memories/synologyphotos/assets/:/:/:/:',
  'api/integrations/memories/synologyphotos/assets/:/:/:/info',
  'api/map-layers/:',
  'api/map-markers/:',
  'api/pdf-sections/:',
  'api/trip-warnings/:',
  'api/view-contributions/:/:',
];

/** Lists of users that need no cutting down, with the reason. */
const OTHER_USER_LISTS: string[] = [
  // For the installation admin, who sees everyone.
  'api/admin/users',
];

interface CoreRoute extends RoutdRoute {
  declared: string;
}

let routes: CoreRoute[];

const paths = (target: object): string[] => {
  const path = Reflect.getMetadata(PATH_METADATA, target) as string | string[] | undefined;
  return ([] as string[]).concat(path ?? '');
};

/** Every route the core declares; ROUTD's own are left out. */
function coreRoutes(container: ModulesContainer): CoreRoute[] {
  const controllers = [...container.values()].flatMap((module) =>
    [...module.controllers.values()].map((wrapper) => wrapper.metatype as new () => object),
  );
  return [...new Set(controllers)].flatMap((controller) => {
    const prototype = controller.prototype as Record<string, unknown>;
    return Object.getOwnPropertyNames(prototype).flatMap((name) => {
      const handler = prototype[name];
      if (name === 'constructor' || typeof handler !== 'function') return [];
      const method = Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod | undefined;
      if (method === undefined) return [];
      return paths(controller).flatMap((base) =>
        paths(handler).map((path) => {
          const declared = `${base}/${path}`;
          // Any number will do for the ids: only the shape of the route matters here.
          const params = new Proxy<Record<string, string>>({}, { get: () => '1' });
          return { ...routeOf(declared, RequestMethod[method], params), declared };
        }),
      );
    });
  });
}

const named = (route: RoutdRoute): string => `${route.method} ${route.tripPath === '' ? '(trip)' : route.tripPath}`;
const sorted = (values: Iterable<string>): string[] => [...new Set(values)].sort();

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  routes = coreRoutes(moduleRef.get(ModulesContainer, { strict: false })).filter(
    (route) => !route.pattern.startsWith('api/routd/'),
  );
  await moduleRef.close();
}, 60_000);

describe('the core routes the privacy rules rely on', () => {
  it('ROUTD-CORE-001: every write on a trip is either the agency only or known to be open to the client', () => {
    const open = routes.filter((r) => r.tripId !== null && !isRead(r.method) && !isAgencyOnlyWrite(r, {}));
    expect(sorted(open.map(named))).toEqual(sorted(CLIENT_MAY_WRITE));
  });

  it('ROUTD-CORE-002: every agency-only part still exists', () => {
    const writes = routes.filter((r) => r.tripPath !== null && !isRead(r.method)).map((r) => r.tripPath as string);
    const gone = AGENCY_ONLY.filter((part) => !writes.some((path) => path === part || path.startsWith(`${part}/`)));
    expect(gone).toEqual([]);
  });

  it('ROUTD-CORE-003: every route with a rule of its own still exists', () => {
    const patterns = new Set(routes.map((r) => r.pattern));
    const tripPaths = new Set(routes.map((r) => r.tripPath));
    expect(
      [...Object.values(CORE_ROUTES), ...USER_LISTS, ATLAS_PEOPLE].filter((pattern) => !patterns.has(pattern)),
    ).toEqual([]);
    expect(Object.values(CORE_TRIP_PATHS).filter((path) => !tripPaths.has(path))).toEqual([]);
    for (const action of ['apply', 'move', 'file']) {
      const route = `api/mail-ingest/candidates/:/${action}`;
      expect(patterns.has(route) && MAIL_TO_TRIP_ROUTE.test(route), route).toBe(true);
    }
    const assistant = [...patterns].filter((pattern) => pattern.split('/').includes('assistant'));
    expect(assistant.length).toBeGreaterThan(0);
    expect(assistant.filter((pattern) => !ASSISTANT_ROUTE.test(pattern))).toEqual([]);
  });

  it('ROUTD-CORE-004: no other list of users has appeared', () => {
    const lists = routes.filter((r) => r.method === 'GET' && /(users|people|contacts)$/.test(r.pattern));
    expect(sorted(lists.map((r) => r.pattern).filter((p) => !USER_LISTS.has(p) && p !== ATLAS_PEOPLE))).toEqual(
      sorted(OTHER_USER_LISTS),
    );
  });

  it('ROUTD-CORE-005: a trip named outside a trips/ segment is known, and only read', () => {
    const outside = routes.filter((r) => r.tripId === null && /:tripId\b/.test(r.declared));
    expect(outside.filter((r) => !isRead(r.method)).map((r) => r.pattern)).toEqual([]);
    expect(sorted(outside.map((r) => r.pattern))).toEqual(sorted(TRIP_OUTSIDE_TRIPS));
  });
});
