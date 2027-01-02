import type { RoutdAgencyTrip, RoutdClient, RoutdTripStatus } from '@trek/shared';
import { CheckCircle2, ExternalLink, Plus, Send, Undo2, X } from 'lucide-react';
import { INPUT } from '../../components/shared/dialogParts';
import { formatPeriod, PHASE_LABELS, PHASE_STYLES, tripPhase, type TripFilter, type TripPhase } from './bureauModel';
import { CARD, PRIMARY_BUTTON, SECONDARY_BUTTON } from './ui';

const PHASES: Array<TripPhase | 'all'> = ['all', 'offerte', 'geboekt', 'onderweg', 'afgerond'];

interface TripsPanelProps {
  trips: RoutdAgencyTrip[];
  total: number;
  clients: RoutdClient[];
  today: string;
  filter: TripFilter;
  busy: boolean;
  onFilter: (filter: TripFilter) => void;
  onNew: () => void;
  onOpen: (tripId: number) => void;
  onInvite: (tripId: number) => void;
  onStatus: (tripId: number, status: RoutdTripStatus) => void;
}

export default function TripsPanel({ trips, total, clients, today, filter, busy, ...on }: TripsPanelProps) {
  const filteredClient = clients.find((client) => client.userId === filter.clientId);
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          aria-label="Zoek op reis of reiziger"
          placeholder="Zoek op reis of reiziger"
          className={`${INPUT} max-w-xs flex-1`}
          value={filter.query}
          onChange={(e) => on.onFilter({ ...filter, query: e.target.value })}
        />
        <button type="button" className={`${PRIMARY_BUTTON} ms-auto`} onClick={on.onNew}>
          <Plus size={15} aria-hidden /> Nieuwe reis
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter op status">
        {PHASES.map((phase) => (
          <button
            key={phase}
            type="button"
            aria-pressed={filter.phase === phase}
            onClick={() => on.onFilter({ ...filter, phase })}
            className={`rounded-full px-3 py-1 text-caption font-semibold transition-colors ${
              filter.phase === phase
                ? 'bg-accent text-accent-text'
                : 'bg-surface-card text-content-muted dark:bg-surface-secondary'
            }`}
          >
            {phase === 'all' ? 'Alle' : PHASE_LABELS[phase]}
          </button>
        ))}
        {filteredClient && (
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-full bg-info-soft px-3 py-1 text-caption font-semibold text-info"
            onClick={() => on.onFilter({ ...filter, clientId: null })}
          >
            Reiziger: {filteredClient.name} <X size={12} aria-label="Filter weghalen" />
          </button>
        )}
      </div>

      {trips.length === 0 ? (
        <p className={`${CARD} m-0 text-content-muted`}>
          {total === 0 ? 'Nog geen reizen. Maak de eerste reis voor een reiziger.' : 'Geen reizen gevonden.'}
        </p>
      ) : (
        <ul className="m-0 list-none space-y-2 p-0">
          {trips.map((trip) => (
            <TripCard key={trip.tripId} trip={trip} today={today} busy={busy} {...on} />
          ))}
        </ul>
      )}
    </section>
  );
}

interface TripCardProps {
  trip: RoutdAgencyTrip;
  today: string;
  busy: boolean;
  onOpen: (tripId: number) => void;
  onInvite: (tripId: number) => void;
  onStatus: (tripId: number, status: RoutdTripStatus) => void;
}

function TripCard({ trip, today, busy, onOpen, onInvite, onStatus }: TripCardProps) {
  const phase = tripPhase(trip, today);
  return (
    <li className={CARD}>
      <div className="flex flex-wrap items-start gap-2">
        <button type="button" className="min-w-0 flex-1 text-start" onClick={() => onOpen(trip.tripId)}>
          <span className="block truncate font-semibold text-content">{trip.title}</span>
          <span className="block text-caption text-content-muted">
            {trip.clientName ?? 'Nog geen reiziger'} · {formatPeriod(trip.startDate, trip.endDate)}
          </span>
        </button>
        <span className={`rounded-full px-2.5 py-0.5 text-caption font-semibold ${PHASE_STYLES[phase]}`}>
          {PHASE_LABELS[phase]}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className={SECONDARY_BUTTON} onClick={() => onOpen(trip.tripId)}>
          <ExternalLink size={14} aria-hidden /> Openen
        </button>
        {trip.clientId !== null && (
          <button type="button" className={SECONDARY_BUTTON} disabled={busy} onClick={() => onInvite(trip.tripId)}>
            <Send size={14} aria-hidden /> {trip.invited ? 'Opnieuw sturen' : 'Reiziger uitnodigen'}
          </button>
        )}
        <button
          type="button"
          className={SECONDARY_BUTTON}
          disabled={busy}
          onClick={() => onStatus(trip.tripId, trip.status === 'offerte' ? 'geboekt' : 'offerte')}
        >
          {trip.status === 'offerte' ? (
            <>
              <CheckCircle2 size={14} aria-hidden /> Markeer als geboekt
            </>
          ) : (
            <>
              <Undo2 size={14} aria-hidden /> Terug naar offerte
            </>
          )}
        </button>
        {trip.clientId !== null && !trip.invited && (
          <span className="text-caption text-content-faint">De reiziger ziet deze reis nog niet.</span>
        )}
      </div>
    </li>
  );
}
