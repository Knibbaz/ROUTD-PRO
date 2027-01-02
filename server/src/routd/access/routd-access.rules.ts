import type { RoutdRoute } from './routd-route';

/** The agencies a user belongs to, as adviser and as client. */
export interface Affiliations {
  advises: number[];
  clientOf: number[];
}

export const NO_AFFILIATIONS: Affiliations = { advises: [], clientOf: [] };

export const isAffiliated = (a: Affiliations): boolean => a.advises.length > 0 || a.clientOf.length > 0;

const overlaps = (a: number[], b: number[]): boolean => a.some((id) => b.includes(id));

/**
 * One of the two advises an agency the other is a client of. Such a pair only
 * ever shares a trip that the agency made (an agency trip).
 */
export const isAdviserClientPair = (a: Affiliations, b: Affiliations): boolean =>
  overlaps(a.advises, b.clientOf) || overlaps(a.clientOf, b.advises);

/** Read-only requests. Everything else is a write. */
export const isRead = (method: string): boolean => method === 'GET' || method === 'HEAD';

/**
 * Parts of an agency trip that only the agency writes (design §3.3): notes,
 * chat, files and photos, and the routes that add files or link a journal.
 * A client keeps their own in their journal, which stays private.
 */
const AGENCY_ONLY = [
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

/** Whether a non-adviser may not make this request on an agency trip. */
export function isAgencyOnlyWrite(route: RoutdRoute, body: unknown): boolean {
  const path = route.tripPath;
  if (path === null || isRead(route.method)) return false;
  if (AGENCY_ONLY.some((part) => path === part || path.startsWith(`${part}/`))) return true;
  // The day's own notes field, written by the day routes next to its title.
  const notes = (body as { notes?: unknown } | undefined)?.notes;
  return (path === 'days' || path === 'days/:') && notes !== undefined;
}

/**
 * Who a viewer may see in a list of users (design §3.3): an adviser their own
 * agency, a client their travel companions and advisers, anyone else the people
 * outside any agency and their companions.
 */
export function isVisibleUser(viewer: Affiliations, candidate: Affiliations, companion: boolean): boolean {
  if (viewer.advises.length > 0) {
    return overlaps(candidate.advises, viewer.advises) || overlaps(candidate.clientOf, viewer.advises);
  }
  if (viewer.clientOf.length > 0) return companion || overlaps(candidate.advises, viewer.clientOf);
  return companion || !isAffiliated(candidate);
}
