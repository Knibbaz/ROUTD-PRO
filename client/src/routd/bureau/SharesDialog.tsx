import type {
  RoutdClient,
  RoutdShare,
  RoutdSharedContentResponse,
  RoutdSharedJournal,
  RoutdSharedTrip,
} from '@trek/shared';
import { ArrowLeft, BookOpen, Map } from 'lucide-react';
import Modal from '../../components/shared/Modal';
import { Spinner } from '../../components/shared/Spinner';
import { sharedPhotoUrl } from '../api';
import { formatDate, formatPeriod } from './bureauModel';
import { SECONDARY_BUTTON } from './ui';
import { useClientShares } from './useClientShares';

const KINDS: Record<RoutdShare['kind'], string> = { trip: 'Eigen reis', journey: 'Dagboek', entry: 'Verhaal' };

export default function SharesDialog({ client, onClose }: { client: RoutdClient; onClose: () => void }) {
  const { shares, content, error, open, back } = useClientShares(client.userId);
  return (
    <Modal isOpen onClose={onClose} title={`Gedeeld door ${client.name}`} size="lg">
      {error && <p className="mt-0 text-danger">{error}</p>}
      {content ? (
        <SharedContent content={content} onBack={back} />
      ) : (
        <ShareList shares={shares} onOpen={(id) => void open(id)} />
      )}
    </Modal>
  );
}

function ShareList({ shares, onOpen }: { shares: RoutdShare[] | null; onOpen: (id: number) => void }) {
  if (!shares) return <Spinner className="h-6 w-6 border-2 border-edge border-t-current" />;
  if (shares.length === 0) {
    return (
      <p className="m-0 text-content-muted">
        Nog niets gedeeld. Eigen reizen en verhalen van de reiziger zie je pas als die ze deelt.
      </p>
    );
  }
  return (
    <ul className="m-0 list-none space-y-2 p-0">
      {shares.map((share) => (
        <li key={share.id}>
          <button
            type="button"
            onClick={() => onOpen(share.id)}
            className="flex w-full items-center gap-3 rounded-xl border border-edge-faint bg-surface-secondary p-3 text-start hover:bg-surface-hover"
          >
            {share.kind === 'trip' ? <Map size={16} aria-hidden /> : <BookOpen size={16} aria-hidden />}
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-content">{share.title}</span>
              <span className="block text-caption text-content-muted">
                {KINDS[share.kind]} · gedeeld op {formatDate(share.sharedAt.slice(0, 10))}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function SharedContent({ content, onBack }: { content: RoutdSharedContentResponse; onBack: () => void }) {
  return (
    <div className="space-y-3">
      <button type="button" className={SECONDARY_BUTTON} onClick={onBack}>
        <ArrowLeft size={14} aria-hidden /> Terug
      </button>
      {content.trip && <SharedTripView trip={content.trip} />}
      {content.journal && <SharedJournalView shareId={content.share.id} journal={content.journal} />}
      {!content.trip && !content.journal && <p className="m-0 text-content-muted">Dit onderdeel bestaat niet meer.</p>}
    </div>
  );
}

function SharedTripView({ trip }: { trip: RoutdSharedTrip }) {
  return (
    <div className="space-y-3">
      <div>
        <h3 className="m-0 text-subtitle font-semibold text-content">{trip.title}</h3>
        <p className="m-0 text-caption text-content-muted">{formatPeriod(trip.startDate, trip.endDate)}</p>
      </div>
      <ol className="m-0 list-none space-y-2 p-0">
        {trip.days.map((day) => (
          <li key={day.dayNumber} className="rounded-xl bg-surface-secondary p-3">
            <span className="block font-semibold text-content">
              Dag {day.dayNumber}
              {day.title ? `: ${day.title}` : ''}
            </span>
            {day.places.length > 0 && (
              <span className="block text-caption text-content-muted">{day.places.map((p) => p.name).join(' · ')}</span>
            )}
          </li>
        ))}
      </ol>
      {(trip.stays.length > 0 || trip.bookings.length > 0) && (
        <ul className="m-0 list-none space-y-1 p-0 text-caption text-content-muted">
          {trip.stays.map((stay) => (
            <li key={`${stay.name}-${stay.fromDay}`}>
              Verblijf: {stay.name} (dag {stay.fromDay} t/m {stay.toDay})
            </li>
          ))}
          {trip.bookings.map((booking) => (
            <li key={`${booking.title}-${booking.startTime}`}>Boeking: {booking.title}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SharedJournalView({ shareId, journal }: { shareId: number; journal: RoutdSharedJournal }) {
  return (
    <div className="space-y-3">
      <h3 className="m-0 text-subtitle font-semibold text-content">{journal.title}</h3>
      {journal.entries.length === 0 && <p className="m-0 text-content-muted">Nog geen verhalen.</p>}
      {journal.entries.map((entry) => (
        <article key={entry.id} className="rounded-xl bg-surface-secondary p-3">
          <h4 className="m-0 font-semibold text-content">{entry.title ?? 'Zonder titel'}</h4>
          <p className="m-0 text-caption text-content-muted">
            {entry.date ? formatDate(entry.date) : ''}
            {entry.location ? ` · ${entry.location}` : ''}
          </p>
          {entry.story && <p className="mb-0 mt-2 whitespace-pre-wrap text-content">{entry.story}</p>}
          {entry.photos.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {entry.photos.map((photo) => (
                <img
                  key={photo.id}
                  src={sharedPhotoUrl(shareId, photo.id)}
                  alt={photo.caption ?? ''}
                  className="h-24 w-24 rounded-lg object-cover"
                />
              ))}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
