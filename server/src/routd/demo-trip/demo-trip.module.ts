import { AccommodationsModule } from '../../nest/accommodations/accommodations.module';
import { AssignmentsModule } from '../../nest/assignments/assignments.module';
import { CategoriesModule } from '../../nest/categories/categories.module';
import { DayNotesModule } from '../../nest/day-notes/day-notes.module';
import { DaysModule } from '../../nest/days/days.module';
import { PlacesModule } from '../../nest/places/places.module';
import { ReservationsModule } from '../../nest/reservations/reservations.module';
import { TripsModule } from '../../nest/trips/trips.module';
import { DemoTripSeeder } from './demo-trip.seeder';
import { Module } from '@nestjs/common';

@Module({
  imports: [
    TripsModule,
    DaysModule,
    DayNotesModule,
    CategoriesModule,
    PlacesModule,
    AssignmentsModule,
    AccommodationsModule,
    ReservationsModule,
  ],
  providers: [DemoTripSeeder],
  exports: [DemoTripSeeder],
})
export class DemoTripModule {}
