import { UnitOfWork } from '../../nest/database/unit-of-work';
import { RealtimeService } from '../../nest/realtime/realtime.service';
import { StorageReleaseService } from '../../nest/storage/storage-release.service';
import { TripsService } from '../../nest/trips/trips.service';
import { UnsplashService } from '../../nest/unsplash/unsplash.service';
import type { User } from '../../types';
import { Injectable } from '@nestjs/common';

/** Years and other numbers say nothing about what a photo should show: "Japan 2027" searches "Japan". */
export function coverQuery(title: string): string {
  return title.replace(/\d+/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Gives a new trip without a cover the first Unsplash photo its title finds. */
@Injectable()
export class RoutdCoverService {
  constructor(
    private readonly trips: TripsService,
    private readonly unsplash: UnsplashService,
    private readonly uow: UnitOfWork,
    private readonly release: StorageReleaseService,
    private readonly realtime: RealtimeService,
  ) {}

  async fill(tripId: number, title: string, user: Pick<User, 'id' | 'role'>): Promise<void> {
    // Only with an Access Key: the keyless endpoint is for a person's own search, not for
    // a request TREK makes on its own.
    const key = await this.unsplash.getUnsplashKey(user.id);
    const query = coverQuery(title);
    if (!key || !query) return;
    if (!(await this.trips.can('trip_cover_upload', user.role, user.id, user.id, false))) return;

    const [photo] = (await this.unsplash.searchUnsplashPhotos(query, 1, key)).photos;
    if (!photo) return;
    const cover = `/uploads/covers/${await this.unsplash.saveUnsplashCover(photo.url)}`;

    // The creator may have chosen a cover while the photo was downloading; theirs stays.
    const applied = await this.uow.transactional(async () => {
      const trip = await this.trips.getRaw(tripId);
      if (!trip || trip.cover_image) return false;
      await this.trips.updateCoverImage(tripId, cover);
      return true;
    });
    if (!applied) {
      await this.release.releaseValues([cover]);
      return;
    }

    // Nobody asked for this change, so every tab hears it, the creating one included.
    this.trips.broadcast(String(tripId), 'trip:updated', { trip: await this.trips.get(tripId, user.id) }, undefined);
    this.realtime.broadcastToUser(user.id, { type: 'trips:changed' }, undefined);
  }
}
