import { AccommodationsService } from '../../nest/accommodations/accommodations.service';
import { AssignmentsService } from '../../nest/assignments/assignments.service';
import { CategoriesService } from '../../nest/categories/categories.service';
import { UnitOfWork } from '../../nest/database/unit-of-work';
import { DayNotesService } from '../../nest/day-notes/day-notes.service';
import { DaysService } from '../../nest/days/days.service';
import { PlacesService } from '../../nest/places/places.service';
import { ReservationsService } from '../../nest/reservations/reservations.service';
import { TripsService } from '../../nest/trips/trips.service';
import {
  DEMO_DAYS,
  DEMO_STAYS,
  DEMO_TRANSPORTS,
  DEMO_TRIP,
  type DemoDay,
  type DemoNote,
  type DemoPoint,
  type DemoStop,
  type DemoStay,
  type DemoTransport,
} from './demo-trip.data';
import { inOrder } from './in-order';
import { Injectable } from '@nestjs/common';

export interface DemoTripOptions {
  /** The account that owns the trip. */
  userId: number;
  agencyName: string;
  emergencyNumber: string;
}

/** Sorts a note under every stop of its day; notes above the stops count up from below zero. */
const END_OF_DAY = 9999;

interface Written {
  tripId: number;
  dayIds: number[];
  categoryIds: Map<string, number>;
  options: DemoTripOptions;
}

/**
 * Writes the demo trip for one account through the services the API itself
 * uses, so days, stops, stays and bookings hang together the way a trip made
 * in the app does.
 */
@Injectable()
export class DemoTripSeeder {
  constructor(
    private readonly trips: TripsService,
    private readonly days: DaysService,
    private readonly dayNotes: DayNotesService,
    private readonly categories: CategoriesService,
    private readonly places: PlacesService,
    private readonly assignments: AssignmentsService,
    private readonly accommodations: AccommodationsService,
    private readonly reservations: ReservationsService,
    private readonly uow: UnitOfWork,
  ) {}

  /** All of the trip or nothing; answers its id. */
  seed(options: DemoTripOptions): Promise<number> {
    return this.uow.transactional(() => this.write(options));
  }

  private async write(options: DemoTripOptions): Promise<number> {
    const { tripId } = await this.trips.create(options.userId, {
      title: DEMO_TRIP.title,
      description: DEMO_TRIP.description,
      start_date: DEMO_TRIP.startDate,
      end_date: DEMO_TRIP.endDate,
      currency: DEMO_TRIP.currency,
      // A reminder mail about a trip nobody takes would only confuse.
      reminder_days: 0,
    });
    const written: Written = {
      tripId,
      dayIds: (await this.days.list(tripId)).days.map((day) => day.id),
      categoryIds: new Map((await this.categories.list()).map((category) => [category.name, category.id])),
      options,
    };

    // One after the other: a stop's place in its day is the order it was added in.
    await inOrder(DEMO_DAYS, (day, index) => this.writeDay(written, day, written.dayIds[index]));
    await inOrder(DEMO_STAYS, (stay) => this.writeStay(written, stay));
    await inOrder(DEMO_TRANSPORTS, (transport) => this.writeTransport(written, transport));
    return tripId;
  }

  private async writeDay(written: Written, day: DemoDay, dayId: number): Promise<void> {
    await this.days.update(dayId, { title: day.title });
    await inOrder(day.stops, async (stop) => {
      const placeId = await this.writePlace(written, stop);
      await this.assignments.createAssignment(dayId, placeId, null, { startTime: stop.start, endTime: stop.end });
    });
    await inOrder(day.notes, (note, index) => this.writeNote(written, dayId, note, index - day.notes.length));
  }

  private async writeNote(written: Written, dayId: number, note: DemoNote, above: number): Promise<void> {
    const text = note.text
      .replaceAll('{agency}', () => written.options.agencyName)
      .replaceAll('{emergency}', () => written.options.emergencyNumber);
    const sortOrder = note.atEnd ? END_OF_DAY : above;
    await this.dayNotes.create(dayId, written.tripId, text, note.time, note.icon, sortOrder);
  }

  private async writePlace(written: Written, stop: DemoStop): Promise<number> {
    const place = await this.places.create(String(written.tripId), {
      name: stop.name,
      lat: stop.lat,
      lng: stop.lng,
      address: stop.address,
      description: stop.description,
      category_id: written.categoryIds.get(stop.category),
    });
    return place.id;
  }

  /** The stay writes its own hotel booking and the stop on the check-in day. */
  private async writeStay(written: Written, stay: DemoStay): Promise<void> {
    const placeId = await this.writePlace(written, stay.place);
    await this.accommodations.createAccommodation(written.tripId, {
      place_id: placeId,
      start_day_id: written.dayIds[stay.fromDay - 1],
      end_day_id: written.dayIds[stay.toDay - 1],
      check_in: stay.checkIn,
      check_out: stay.checkOut,
      confirmation: stay.reference,
      notes: stay.note,
    });
  }

  private async writeTransport(written: Written, transport: DemoTransport): Promise<void> {
    const departureDate = dateOfDay(transport.fromDay);
    const arrivalDate = dateOfDay(transport.toDay);
    const endpoint = (role: 'from' | 'to', point: DemoPoint, date: string, time: string) => ({
      role,
      name: point.name,
      code: point.code,
      lat: point.lat,
      lng: point.lng,
      timezone: point.timezone,
      local_date: date,
      local_time: time,
    });
    await this.reservations.create(written.tripId, {
      type: transport.type,
      title: transport.title,
      status: 'confirmed',
      confirmation_number: transport.reference,
      notes: transport.note,
      metadata: transport.metadata,
      reservation_time: `${departureDate}T${transport.departs}`,
      reservation_end_time: `${arrivalDate}T${transport.arrives}`,
      endpoints: [
        endpoint('from', transport.from, departureDate, transport.departs),
        endpoint('to', transport.to, arrivalDate, transport.arrives),
      ],
    });
  }
}

/** The calendar date of the trip's day `number` (1-based). */
function dateOfDay(number: number): string {
  const date = new Date(`${DEMO_TRIP.startDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + number - 1);
  return date.toISOString().slice(0, 10);
}
