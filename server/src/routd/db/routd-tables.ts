import type { InsertOptional } from '../../db/kysely/columns';
import type { DB } from '../../db/kysely/db';

import type { Selectable } from 'kysely';

/**
 * The ROUTD tables (docs/routd-pro-ontwerp.md §3.1). ROUTD creates and migrates
 * them itself (routd-migrations.ts), so they are not in the core's entities or
 * generated Kysely types. These interfaces are kept beside the migrations, and
 * ROUTD_COLUMNS lets a test compare them with the migrated database.
 */

export type RoutdAgencyRole = 'owner' | 'advisor';
type RoutdTripStatus = 'offerte' | 'geboekt';
export type RoutdAccessSubject = 'agency_trip' | 'share' | 'share_list';

interface RoutdMigrationsTable {
  name: string;
  applied_at: string;
}

interface RoutdAgenciesTable {
  id: number;
  name: string;
  logo: InsertOptional<string | null>;
  color: InsertOptional<string | null>;
  contact_name: InsertOptional<string | null>;
  contact_email: InsertOptional<string | null>;
  contact_phone: InsertOptional<string | null>;
  emergency_phone: InsertOptional<string | null>;
  is_demo: number;
  created_at: string;
  updated_at: string;
}

interface RoutdAgencyMembersTable {
  agency_id: number;
  user_id: number;
  role: RoutdAgencyRole;
  created_at: string;
}

interface RoutdClientsTable {
  agency_id: number;
  user_id: number;
  added_by: InsertOptional<number | null>;
  note: InsertOptional<string | null>;
  created_at: string;
}

interface RoutdAgencyTripsTable {
  trip_id: number;
  agency_id: number;
  client_id: InsertOptional<number | null>;
  status: RoutdTripStatus;
  created_by: InsertOptional<number | null>;
  created_at: string;
  updated_at: string;
}

interface RoutdSharesTable {
  id: number;
  agency_id: number;
  client_id: number;
  kind: 'trip' | 'journey' | 'entry';
  target_id: number;
  created_at: string;
  revoked_at: InsertOptional<string | null>;
}

interface RoutdAccessLogTable {
  id: number;
  agency_id: number;
  adviser_id: number;
  client_id: number;
  subject: RoutdAccessSubject;
  target_id: number;
  /** `YYYY-MM-DD HH:MM`: requests within one minute count once. */
  opened_minute: string;
  opened_at: string;
}

/** A row as a read returns it: the insert-optional columns as their own type. */
export type RoutdRow<T extends keyof RoutdTables> = Selectable<RoutdTables[T]>;

export interface RoutdTables {
  routd_migrations: RoutdMigrationsTable;
  routd_agencies: RoutdAgenciesTable;
  routd_agency_members: RoutdAgencyMembersTable;
  routd_clients: RoutdClientsTable;
  routd_agency_trips: RoutdAgencyTripsTable;
  routd_shares: RoutdSharesTable;
  routd_access_log: RoutdAccessLogTable;
}

/** The ROUTD tables and the core tables ROUTD reads. */
export type RoutdDB = RoutdTables &
  Pick<
    DB,
    | 'users'
    | 'trips'
    | 'trip_members'
    | 'days'
    | 'day_assignments'
    | 'day_accommodations'
    | 'places'
    | 'reservations'
    | 'journeys'
    | 'journey_contributors'
    | 'journey_entries'
    | 'journey_entry_photos'
    | 'journey_photos'
    | 'trip_journal_links'
    | 'trip_journal_link_members'
    | 'trek_photos'
    | 'settings'
  >;

/** Every column of every ROUTD table, exhaustive by type: a test compares it with the database. */
export const ROUTD_COLUMNS: { [T in keyof RoutdTables]: Record<keyof RoutdTables[T], true> } = {
  routd_migrations: { name: true, applied_at: true },
  routd_agencies: {
    id: true,
    name: true,
    logo: true,
    color: true,
    contact_name: true,
    contact_email: true,
    contact_phone: true,
    emergency_phone: true,
    is_demo: true,
    created_at: true,
    updated_at: true,
  },
  routd_agency_members: { agency_id: true, user_id: true, role: true, created_at: true },
  routd_clients: { agency_id: true, user_id: true, added_by: true, note: true, created_at: true },
  routd_agency_trips: {
    trip_id: true,
    agency_id: true,
    client_id: true,
    status: true,
    created_by: true,
    created_at: true,
    updated_at: true,
  },
  routd_shares: {
    id: true,
    agency_id: true,
    client_id: true,
    kind: true,
    target_id: true,
    created_at: true,
    revoked_at: true,
  },
  routd_access_log: {
    id: true,
    agency_id: true,
    adviser_id: true,
    client_id: true,
    subject: true,
    target_id: true,
    opened_minute: true,
    opened_at: true,
  },
};
