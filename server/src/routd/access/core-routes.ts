/**
 * The core's routes that the privacy rules know by name. An upstream release
 * can rename one or add another, and a rule that matches nothing refuses
 * nothing. tests/unit/routd/core-routes.test.ts therefore compares this file
 * with the routes the application really has, and fails until a person has
 * looked at the difference.
 *
 * Patterns are RoutdRoute patterns: the declared route, every parameter as `:`.
 */
export const CORE_ROUTES = {
  mcp: 'mcp',
  acceptInvite: 'api/trip-invites/:/accept',
  contributors: 'api/journeys/:/contributors',
} as const;

/** The trip routes with a rule of their own, as what follows the trip id. */
export const CORE_TRIP_PATHS = {
  members: 'members',
  transfer: 'transfer',
  journal: 'journal',
  journalMembers: 'journal/members',
} as const;

/** The user pickers whose answer is cut down to who the viewer may see. */
export const USER_LISTS: ReadonlySet<string> = new Set([
  'api/auth/users',
  'api/addons/collections/:/available-users',
  'api/addons/vacay/available-users',
  'api/addons/vacay/shares/available-users',
]);

/**
 * The atlas comparison: names and visited countries of any account id asked
 * for. The countries come from people's own trips, so an adviser and their
 * client never see each other's here.
 */
export const ATLAS_PEOPLE = 'api/addons/atlas/people';

export const ASSISTANT_ROUTE = /^api\/(assistant|trips\/:\/assistant|journeys\/:\/assistant)(\/|$)/;

/** Mail import puts its attachment on the trip the body names, outside the trip's own routes. */
export const MAIL_TO_TRIP_ROUTE = /^api\/mail-ingest\/candidates\/:\/(apply|move|file)$/;

/**
 * Parts of an agency trip that only the agency writes (design §3.3): notes,
 * chat, files and photos, and the routes that add files or link a journal.
 * A client keeps their own in their journal, which stays private.
 */
export const AGENCY_ONLY: readonly string[] = [
  'days/:/notes',
  'collab',
  'files',
  'photos',
  'album-links',
  'journal',
  'mail-ingest',
  'docsync',
  'reservations/import',
];
