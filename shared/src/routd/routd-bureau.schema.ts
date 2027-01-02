import { idSchema } from '../common/primitives.schema';

import { z } from 'zod';

/**
 * ROUTD contracts: the agency management screen (/api/routd/bureau for
 * advisers, /api/routd/admin for the installation admin).
 */

/** The stored status; "onderweg" and "afgerond" follow from the dates. */
export const routdTripStatusSchema = z.enum(['offerte', 'geboekt']);
export type RoutdTripStatus = z.infer<typeof routdTripStatusSchema>;

export const routdAgencyRoleSchema = z.enum(['owner', 'advisor']);

/** How an agency presents itself in the app's navigation. */
export const routdBrandSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  logo: z.string().nullable(),
  color: z.string().nullable(),
});
export type RoutdBrand = z.infer<typeof routdBrandSchema>;

/** What the signed-in account is to the travel agencies: it decides the navigation. */
export const routdContextResponseSchema = z.object({
  /** How to address the account holder. */
  name: z.string(),
  advising: z.object({ agency: routdBrandSchema, role: routdAgencyRoleSchema }).nullable(),
  clientOf: z.array(routdBrandSchema),
});
export type RoutdContextResponse = z.infer<typeof routdContextResponseSchema>;

const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Gebruik een datum als JJJJ-MM-DD.');
const emailSchema = z.string().trim().max(254).pipe(z.email('Vul een geldig e-mailadres in.'));
const personNameSchema = z.string().trim().min(1, 'Vul een naam in.').max(80);
const optionalText = (max: number) => z.string().trim().max(max).nullable().optional();

/** An agency's own house style and contact details. */
export const routdAgencyProfileSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  logo: z.string().nullable(),
  color: z.string().nullable(),
  contactName: z.string().nullable(),
  contactEmail: z.string().nullable(),
  contactPhone: z.string().nullable(),
  emergencyPhone: z.string().nullable(),
});
export type RoutdAgencyProfile = z.infer<typeof routdAgencyProfileSchema>;

export const routdBureauResponseSchema = z.object({
  agency: routdAgencyProfileSchema,
  role: routdAgencyRoleSchema,
  /** False: invitations are not mailed, the installation admin has to pass them on. */
  mailConfigured: z.boolean(),
});
export type RoutdBureauResponse = z.infer<typeof routdBureauResponseSchema>;

/**
 * The house style, replaced as a whole. The logo is a small PNG, JPEG or WebP
 * as a data URL; the request body limit is 100 kB.
 */
export const routdAgencyUpdateRequestSchema = z.object({
  name: personNameSchema,
  logo: z
    .string()
    .max(90_000, 'Het logo is te groot.')
    .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/, 'Gebruik een PNG, JPG of WebP.')
    .nullable(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Gebruik een kleur als #0F766E.')
    .nullable(),
  contactName: optionalText(80),
  contactEmail: optionalText(254),
  contactPhone: optionalText(40),
  emergencyPhone: optionalText(40),
});
export type RoutdAgencyUpdateRequest = z.infer<typeof routdAgencyUpdateRequestSchema>;

export const routdClientSchema = z.object({
  userId: z.number().int(),
  name: z.string(),
  email: z.string(),
  note: z.string().nullable(),
  /** The agency's trips made for this client. */
  tripCount: z.number().int(),
  /** False until the client has signed in once. */
  activated: z.boolean(),
});
export type RoutdClient = z.infer<typeof routdClientSchema>;

export const routdClientListResponseSchema = z.object({ clients: z.array(routdClientSchema) });
export type RoutdClientListResponse = z.infer<typeof routdClientListResponseSchema>;

export const routdClientCreateRequestSchema = z.object({
  name: personNameSchema,
  email: emailSchema,
  note: optionalText(500),
});
export type RoutdClientCreateRequest = z.infer<typeof routdClientCreateRequestSchema>;

/**
 * How an invitation went out: mailed, only written to the server log (no mail
 * configured), failed, or not needed because the account already existed.
 */
export const routdDeliverySchema = z.enum(['email', 'log', 'failed', 'not_needed']);
export type RoutdDelivery = z.infer<typeof routdDeliverySchema>;

export const routdClientCreateResponseSchema = z.object({
  client: routdClientSchema,
  delivery: routdDeliverySchema,
});
export type RoutdClientCreateResponse = z.infer<typeof routdClientCreateResponseSchema>;

export const routdDeliveryResponseSchema = z.object({ delivery: routdDeliverySchema });
export type RoutdDeliveryResponse = z.infer<typeof routdDeliveryResponseSchema>;

export const routdAgencyTripSchema = z.object({
  tripId: z.number().int(),
  title: z.string(),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
  status: routdTripStatusSchema,
  clientId: z.number().int().nullable(),
  clientName: z.string().nullable(),
  /** Whether the client is on the trip, and so sees it. */
  invited: z.boolean(),
});
export type RoutdAgencyTrip = z.infer<typeof routdAgencyTripSchema>;

export const routdAgencyTripListResponseSchema = z.object({ trips: z.array(routdAgencyTripSchema) });
export type RoutdAgencyTripListResponse = z.infer<typeof routdAgencyTripListResponseSchema>;

export const routdAgencyTripResponseSchema = z.object({ trip: routdAgencyTripSchema });
export type RoutdAgencyTripResponse = z.infer<typeof routdAgencyTripResponseSchema>;

export const routdTripCreateRequestSchema = z.object({
  title: z.string().trim().min(1, 'Vul een titel in.').max(200),
  startDate: isoDateSchema.nullable().optional(),
  endDate: isoDateSchema.nullable().optional(),
  clientId: idSchema.nullable().optional(),
});
export type RoutdTripCreateRequest = z.infer<typeof routdTripCreateRequestSchema>;

/** A client can be linked while the trip has none; it is never swapped. */
export const routdTripUpdateRequestSchema = z.object({
  status: routdTripStatusSchema.optional(),
  clientId: idSchema.optional(),
});
export type RoutdTripUpdateRequest = z.infer<typeof routdTripUpdateRequestSchema>;

export const routdAdminAdviserSchema = z.object({
  userId: z.number().int(),
  name: z.string(),
  email: z.string(),
  role: routdAgencyRoleSchema,
});

export const routdAdminAgencySchema = z.object({
  id: z.number().int(),
  name: z.string(),
  advisers: z.array(routdAdminAdviserSchema),
  clientCount: z.number().int(),
  tripCount: z.number().int(),
});
export type RoutdAdminAgency = z.infer<typeof routdAdminAgencySchema>;

export const routdAdminAgencyListResponseSchema = z.object({
  agencies: z.array(routdAdminAgencySchema),
  mailConfigured: z.boolean(),
});
export type RoutdAdminAgencyListResponse = z.infer<typeof routdAdminAgencyListResponseSchema>;

export const routdAgencyCreateRequestSchema = z.object({ name: personNameSchema });
export type RoutdAgencyCreateRequest = z.infer<typeof routdAgencyCreateRequestSchema>;

export const routdAdviserAddRequestSchema = z.object({ name: personNameSchema, email: emailSchema });
export type RoutdAdviserAddRequest = z.infer<typeof routdAdviserAddRequestSchema>;

export const routdAdviserAddResponseSchema = z.object({
  delivery: routdDeliverySchema,
  /** The set-password link, only when it could not be mailed (admin only). */
  link: z.string().nullable(),
});
export type RoutdAdviserAddResponse = z.infer<typeof routdAdviserAddResponseSchema>;
