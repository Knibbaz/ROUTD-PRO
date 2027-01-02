import { idSchema } from '../common/primitives.schema';

import { z } from 'zod';

/**
 * ROUTD contracts: what a client shares with their travel agency, and what an
 * adviser of that agency reads of it (/api/routd/my and /api/routd/bureau).
 *
 * Every field an adviser reads is picked by hand. A shared trip or story never
 * carries notes, booking or confirmation numbers, files or prices, so a new
 * column in the core cannot reach an agency by accident.
 */

export const routdShareKindSchema = z.enum(['trip', 'journey', 'entry']);
export type RoutdShareKind = z.infer<typeof routdShareKindSchema>;

export const routdPersonSchema = z.object({ userId: z.number().int(), name: z.string() });
export type RoutdPerson = z.infer<typeof routdPersonSchema>;

/** An agency as its client sees it: who they are sharing with. */
export const routdMyAgencySchema = z.object({
  id: z.number().int(),
  name: z.string(),
  logo: z.string().nullable(),
  color: z.string().nullable(),
  contactName: z.string().nullable(),
  contactEmail: z.string().nullable(),
  contactPhone: z.string().nullable(),
  emergencyPhone: z.string().nullable(),
  advisers: z.array(routdPersonSchema),
});
export type RoutdMyAgency = z.infer<typeof routdMyAgencySchema>;

export const routdMyAgencyListResponseSchema = z.object({ agencies: z.array(routdMyAgencySchema) });
export type RoutdMyAgencyListResponse = z.infer<typeof routdMyAgencyListResponseSchema>;

export const routdShareSchema = z.object({
  id: z.number().int(),
  agencyId: z.number().int(),
  agencyName: z.string(),
  kind: routdShareKindSchema,
  targetId: z.number().int(),
  title: z.string(),
  sharedAt: z.string(),
});
export type RoutdShare = z.infer<typeof routdShareSchema>;

export const routdShareListResponseSchema = z.object({ shares: z.array(routdShareSchema) });
export type RoutdShareListResponse = z.infer<typeof routdShareListResponseSchema>;

export const routdShareResponseSchema = z.object({ share: routdShareSchema });
export type RoutdShareResponse = z.infer<typeof routdShareResponseSchema>;

export const routdShareCreateRequestSchema = z.object({
  agencyId: idSchema,
  kind: routdShareKindSchema,
  targetId: idSchema,
});
export type RoutdShareCreateRequest = z.infer<typeof routdShareCreateRequestSchema>;

export const routdSharedPlaceSchema = z.object({
  name: z.string(),
  address: z.string().nullable(),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  startTime: z.string().nullable(),
  endTime: z.string().nullable(),
});
export type RoutdSharedPlace = z.infer<typeof routdSharedPlaceSchema>;

export const routdSharedTripSchema = z.object({
  title: z.string(),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
  days: z.array(
    z.object({
      dayNumber: z.number().int(),
      date: z.string().nullable(),
      title: z.string().nullable(),
      places: z.array(routdSharedPlaceSchema),
    }),
  ),
  stays: z.array(
    z.object({
      name: z.string().nullable(),
      address: z.string().nullable(),
      fromDay: z.number().int(),
      toDay: z.number().int(),
    }),
  ),
  bookings: z.array(
    z.object({
      type: z.string().nullable(),
      title: z.string(),
      startTime: z.string().nullable(),
      endTime: z.string().nullable(),
    }),
  ),
});
export type RoutdSharedTrip = z.infer<typeof routdSharedTripSchema>;

export const routdSharedEntrySchema = z.object({
  id: z.number().int(),
  date: z.string(),
  time: z.string().nullable(),
  title: z.string().nullable(),
  story: z.string().nullable(),
  location: z.string().nullable(),
  /** TREK photo ids, read through the share's own photo route. */
  photos: z.array(z.object({ id: z.number().int(), caption: z.string().nullable() })),
});
export type RoutdSharedEntry = z.infer<typeof routdSharedEntrySchema>;

export const routdSharedJournalSchema = z.object({
  title: z.string(),
  entries: z.array(routdSharedEntrySchema),
});
export type RoutdSharedJournal = z.infer<typeof routdSharedJournalSchema>;

/** One shared item: `trip` for a shared trip, `journal` for a journal or a single story. */
export const routdSharedContentResponseSchema = z.object({
  share: routdShareSchema,
  trip: routdSharedTripSchema.nullable(),
  journal: routdSharedJournalSchema.nullable(),
});
export type RoutdSharedContentResponse = z.infer<typeof routdSharedContentResponseSchema>;
