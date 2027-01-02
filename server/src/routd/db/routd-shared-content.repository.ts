import { RoutdRepository } from './routd.repository';
import { EntityManager } from '@mikro-orm/core';
import { Injectable } from '@nestjs/common';
import type { RoutdSharedEntry, RoutdSharedTrip } from '@trek/shared';

export interface EntryOwnership {
  title: string | null;
  date: string;
  type: string;
  isDraft: boolean;
  authorId: number;
  journeyId: number;
  journeyOwnerId: number;
  journeyTitle: string;
}

/**
 * Reads what an agency gets of a shared item. Each column is named, so notes,
 * confirmation numbers, files and prices never leave.
 */
@Injectable()
export class RoutdSharedContentRepository extends RoutdRepository {
  constructor(em: EntityManager) {
    super(em);
  }

  async tripTitle(tripId: number): Promise<string | null> {
    const row = await this.db().selectFrom('trips').select('title').where('id', '=', tripId).executeTakeFirst();
    return row?.title ?? null;
  }

  async journeyTitle(journeyId: number): Promise<string | null> {
    const row = await this.db().selectFrom('journeys').select('title').where('id', '=', journeyId).executeTakeFirst();
    return row?.title ?? null;
  }

  async entry(entryId: number): Promise<EntryOwnership | null> {
    const row = await this.db()
      .selectFrom('journey_entries as e')
      .innerJoin('journeys as j', 'j.id', 'e.journey_id')
      .select([
        'e.title',
        'e.entry_date',
        'e.type',
        'e.is_draft',
        'e.author_id',
        'e.journey_id',
        'j.user_id',
        'j.title as journey_title',
      ])
      .where('e.id', '=', entryId)
      .executeTakeFirst();
    if (!row) return null;
    return {
      title: row.title,
      date: row.entry_date,
      type: row.type,
      isDraft: !!row.is_draft,
      authorId: row.author_id,
      journeyId: row.journey_id,
      journeyOwnerId: row.user_id,
      journeyTitle: row.journey_title,
    };
  }

  async sharedTrip(tripId: number): Promise<RoutdSharedTrip | null> {
    const trip = await this.db()
      .selectFrom('trips')
      .select(['title', 'start_date', 'end_date'])
      .where('id', '=', tripId)
      .executeTakeFirst();
    if (!trip) return null;
    const days = await this.db()
      .selectFrom('days')
      .select(['id', 'day_number', 'date', 'title'])
      .where('trip_id', '=', tripId)
      .orderBy('day_number')
      .execute();
    const visits = await this.db()
      .selectFrom('day_assignments as a')
      .innerJoin('days as d', 'd.id', 'a.day_id')
      .innerJoin('places as p', 'p.id', 'a.place_id')
      .select(['a.day_id', 'p.name', 'p.address', 'p.lat', 'p.lng', 'a.assignment_time', 'a.assignment_end_time'])
      .where('d.trip_id', '=', tripId)
      .orderBy('a.order_index')
      .orderBy('a.id')
      .execute();
    const stays = await this.db()
      .selectFrom('day_accommodations as s')
      .innerJoin('days as first', 'first.id', 's.start_day_id')
      .innerJoin('days as last', 'last.id', 's.end_day_id')
      .leftJoin('places as p', 'p.id', 's.place_id')
      .select(['p.name', 'p.address', 'first.day_number as from_day', 'last.day_number as to_day'])
      .where('s.trip_id', '=', tripId)
      .orderBy('first.day_number')
      .orderBy('s.id')
      .execute();
    const bookings = await this.db()
      .selectFrom('reservations')
      .select(['type', 'title', 'reservation_time', 'reservation_end_time'])
      .where('trip_id', '=', tripId)
      .orderBy('reservation_time')
      .orderBy('id')
      .execute();

    return {
      title: trip.title,
      startDate: trip.start_date,
      endDate: trip.end_date,
      days: days.map((day) => ({
        dayNumber: day.day_number,
        date: day.date,
        title: day.title,
        places: visits
          .filter((visit) => visit.day_id === day.id)
          .map((visit) => ({
            name: visit.name,
            address: visit.address,
            lat: visit.lat,
            lng: visit.lng,
            startTime: visit.assignment_time,
            endTime: visit.assignment_end_time,
          })),
      })),
      stays: stays.map((stay) => ({
        name: stay.name,
        address: stay.address,
        fromDay: stay.from_day,
        toDay: stay.to_day,
      })),
      bookings: bookings.map((booking) => ({
        type: booking.type,
        title: booking.title,
        startTime: booking.reservation_time,
        endTime: booking.reservation_end_time,
      })),
    };
  }

  /** The stories `authorId` wrote: one of them, or all of a journal. Drafts and empty places stay out. */
  async sharedEntries(
    filter: { journeyId: number } | { entryId: number },
    authorId: number,
  ): Promise<RoutdSharedEntry[]> {
    let query = this.db()
      .selectFrom('journey_entries')
      .select(['id', 'entry_date', 'entry_time', 'title', 'story', 'location_name'])
      .where('author_id', '=', authorId)
      .where('is_draft', '=', 0)
      .where('dismissed', '=', 0)
      .where('type', '!=', 'skeleton');
    query =
      'journeyId' in filter ? query.where('journey_id', '=', filter.journeyId) : query.where('id', '=', filter.entryId);
    const entries = await query.orderBy('entry_date').orderBy('sort_order').orderBy('id').execute();
    if (entries.length === 0) return [];
    const photos = await this.db()
      .selectFrom('journey_entry_photos as ep')
      .innerJoin('journey_photos as jp', 'jp.id', 'ep.journey_photo_id')
      .select(['ep.entry_id', 'jp.photo_id', 'jp.caption'])
      .where(
        'ep.entry_id',
        'in',
        entries.map((entry) => entry.id),
      )
      .orderBy('ep.sort_order')
      .execute();
    return entries.map((entry) => ({
      id: entry.id,
      date: entry.entry_date,
      time: entry.entry_time,
      title: entry.title,
      story: entry.story,
      location: entry.location_name,
      photos: photos
        .filter((photo) => photo.entry_id === entry.id)
        .map((photo) => ({ id: photo.photo_id, caption: photo.caption })),
    }));
  }

  async photoOwner(trekPhotoId: number): Promise<number | null> {
    const row = await this.db()
      .selectFrom('trek_photos')
      .select('owner_id')
      .where('id', '=', trekPhotoId)
      .executeTakeFirst();
    return row?.owner_id ?? null;
  }
}
