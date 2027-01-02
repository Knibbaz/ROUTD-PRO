import type { RoutdAgencyTrip } from '@trek/shared';
import { Plus } from 'lucide-react';
import {
  countByPhase,
  filterTrips,
  formatDate,
  formatToday,
  greeting,
  leavingSoon,
  PHASE_LABELS,
  PHASE_STYLES,
  tripPhase,
  tripProgress,
  upcomingTrips,
  type TripPhase,
} from './bureauModel';
import { CARD, PRIMARY_BUTTON } from './ui';

const UPCOMING_SHOWN = 6;

interface OverviewPanelProps {
  trips: RoutdAgencyTrip[];
  today: string;
  name: string;
  onNew: () => void;
  onPhase: (phase: TripPhase) => void;
  onOpen: (tripId: number) => void;
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The adviser's start: where every trip stands, who is away now and who leaves next. */
export default function OverviewPanel({ trips, today, name, onNew, onPhase, onOpen }: OverviewPanelProps) {
  const counts = countByPhase(trips, today);
  const away = filterTrips(trips, { query: '', phase: 'onderweg', clientId: null }, today);
  const upcoming = upcomingTrips(trips, today).slice(0, UPCOMING_SHOWN);
  const hints: Record<TripPhase, string> = {
    offerte: 'nog niet akkoord',
    geboekt: `${count(leavingSoon(trips, today), 'vertrekt', 'vertrekken')} binnen 30 dagen`,
    onderweg: 'nu op reis',
    afgerond: 'voorbij',
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <p className="m-0 text-caption text-content-muted">{formatToday(today)}</p>
          <h1 className="m-0 text-title font-bold text-content">
            {greeting(new Date().getHours())}, {name.split(' ')[0]}
          </h1>
          <p className="m-0 mt-1 text-content-muted">
            Je hebt {count(counts.onderweg, 'reis', 'reizen')} onderweg en{' '}
            {count(counts.offerte, 'offerte', 'offertes')} open.
          </p>
        </div>
        <button type="button" className={PRIMARY_BUTTON} onClick={onNew}>
          <Plus size={15} aria-hidden /> Nieuwe reis
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {(Object.keys(PHASE_LABELS) as TripPhase[]).map((phase) => (
          <button key={phase} type="button" className={`${CARD} text-start`} onClick={() => onPhase(phase)}>
            <span className="block text-caption font-semibold uppercase text-content-muted">{PHASE_LABELS[phase]}</span>
            <span className="block text-title font-bold text-content">{counts[phase]}</span>
            <span className="block text-caption text-content-muted">{hints[phase]}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <section className={CARD} aria-labelledby="routd-upcoming">
          <h2 id="routd-upcoming" className="m-0 text-subtitle font-semibold text-content">
            Eerstvolgende vertrekken
          </h2>
          {upcoming.length === 0 ? (
            <p className="m-0 mt-2 text-content-muted">Er staan geen vertrekken gepland.</p>
          ) : (
            <ul className="m-0 mt-2 list-none divide-y divide-edge-faint p-0">
              {upcoming.map((trip) => {
                const phase = tripPhase(trip, today);
                return (
                  <li key={trip.tripId}>
                    <button
                      type="button"
                      className="flex w-full items-center gap-3 py-2.5 text-start"
                      onClick={() => onOpen(trip.tripId)}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-content">
                          {trip.clientName ?? 'Nog geen reiziger'}
                        </span>
                        <span className="block truncate text-caption text-content-muted">{trip.title}</span>
                      </span>
                      <span className="flex-shrink-0 text-caption text-content-muted">
                        {formatDate(trip.startDate as string)}
                      </span>
                      <span
                        className={`flex-shrink-0 rounded-full px-2.5 py-0.5 text-caption font-semibold ${PHASE_STYLES[phase]}`}
                      >
                        {PHASE_LABELS[phase]}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="rounded-2xl bg-accent p-4 text-accent-text" aria-labelledby="routd-away">
          <h2 id="routd-away" className="m-0 text-caption font-semibold uppercase opacity-70">
            Nu op reis
          </h2>
          {away.length === 0 && <p className="m-0 mt-2 opacity-70">Niemand is nu onderweg.</p>}
          {away.map((trip) => {
            const progress = tripProgress(trip, today);
            return (
              <button
                key={trip.tripId}
                type="button"
                className="mt-3 block w-full text-start"
                onClick={() => onOpen(trip.tripId)}
              >
                <span className="flex items-baseline gap-2">
                  <span className="min-w-0 flex-1 truncate font-semibold">{trip.clientName ?? trip.title}</span>
                  {progress && (
                    <span className="text-caption opacity-70">
                      Dag {progress.day} van {progress.days}
                    </span>
                  )}
                </span>
                <span className="block truncate text-caption opacity-70">{trip.title}</span>
                {progress && (
                  <span className="relative mt-1.5 block h-1 overflow-hidden rounded-full" aria-hidden="true">
                    <span className="absolute inset-0 bg-current opacity-20" />
                    <span
                      className="absolute inset-y-0 start-0 rounded-full bg-current"
                      style={{ width: `${(progress.day / progress.days) * 100}%` }}
                    />
                  </span>
                )}
              </button>
            );
          })}
        </section>
      </div>
    </div>
  );
}
