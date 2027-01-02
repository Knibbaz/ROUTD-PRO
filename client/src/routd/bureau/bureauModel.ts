import type { RoutdAgencyTrip, RoutdDelivery } from '@trek/shared';

/** Where a trip stands; "onderweg" and "afgerond" follow from the dates. */
export type TripPhase = 'offerte' | 'geboekt' | 'onderweg' | 'afgerond';

export const PHASE_LABELS: Record<TripPhase, string> = {
  offerte: 'Offerte',
  geboekt: 'Geboekt',
  onderweg: 'Onderweg',
  afgerond: 'Afgerond',
};

export const PHASE_STYLES: Record<TripPhase, string> = {
  offerte: 'bg-warning-soft text-warning',
  geboekt: 'bg-info-soft text-info',
  onderweg: 'bg-success-soft text-success',
  afgerond: 'bg-surface-tertiary text-content-muted',
};

/** Today as YYYY-MM-DD in the browser's time zone. */
export function todayIso(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function tripPhase(trip: Pick<RoutdAgencyTrip, 'status' | 'startDate' | 'endDate'>, today: string): TripPhase {
  if (trip.status === 'offerte') return 'offerte';
  if (trip.endDate && trip.endDate < today) return 'afgerond';
  if (trip.startDate && trip.startDate <= today) return 'onderweg';
  return 'geboekt';
}

/** Who is away now, then what is coming, then what is over. */
const PHASE_ORDER: Record<TripPhase, number> = { onderweg: 0, geboekt: 1, offerte: 1, afgerond: 2 };

/** Within a group by departure: the next one first, the latest finished one first. */
function compareTrips(today: string) {
  return (a: RoutdAgencyTrip, b: RoutdAgencyTrip): number => {
    const phase = tripPhase(a, today);
    const byPhase = PHASE_ORDER[phase] - PHASE_ORDER[tripPhase(b, today)];
    if (byPhase !== 0) return byPhase;
    // A trip without dates goes after the dated ones.
    const byStart = (a.startDate ?? '9999').localeCompare(b.startDate ?? '9999');
    return phase === 'afgerond' ? -byStart : byStart;
  };
}

export interface TripFilter {
  query: string;
  phase: TripPhase | 'all';
  clientId: number | null;
}

export function filterTrips(trips: RoutdAgencyTrip[], filter: TripFilter, today: string): RoutdAgencyTrip[] {
  const needle = filter.query.trim().toLocaleLowerCase('nl');
  const matching = trips.filter(
    (trip) =>
      (filter.phase === 'all' || tripPhase(trip, today) === filter.phase) &&
      (filter.clientId === null || trip.clientId === filter.clientId) &&
      (needle === '' || `${trip.title} ${trip.clientName ?? ''}`.toLocaleLowerCase('nl').includes(needle))
  );
  return matching.sort(compareTrips(today));
}

export function countByPhase(trips: RoutdAgencyTrip[], today: string): Record<TripPhase, number> {
  const counts: Record<TripPhase, number> = { offerte: 0, geboekt: 0, onderweg: 0, afgerond: 0 };
  for (const trip of trips) counts[tripPhase(trip, today)] += 1;
  return counts;
}

const DAY_MS = 86_400_000;
const daysBetween = (from: string, to: string): number => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

/** How far a trip with dates has come: day `day` of `days`. */
export function tripProgress(
  trip: Pick<RoutdAgencyTrip, 'startDate' | 'endDate'>,
  today: string
): { day: number; days: number } | null {
  if (!trip.startDate || !trip.endDate) return null;
  const days = daysBetween(trip.startDate, trip.endDate) + 1;
  return { day: Math.min(Math.max(daysBetween(trip.startDate, today) + 1, 1), days), days };
}

/** Trips that still have to leave, booked or not, the next one first. */
export function upcomingTrips(trips: RoutdAgencyTrip[], today: string): RoutdAgencyTrip[] {
  return trips
    .filter((trip) => trip.startDate !== null && trip.startDate > today)
    .sort((a, b) => (a.startDate as string).localeCompare(b.startDate as string));
}

/** Booked trips leaving within 30 days. */
export function leavingSoon(trips: RoutdAgencyTrip[], today: string): number {
  return upcomingTrips(trips, today).filter(
    (trip) => trip.status === 'geboekt' && daysBetween(today, trip.startDate as string) <= 30
  ).length;
}

export function greeting(hour: number): string {
  if (hour < 12) return 'Goedemorgen';
  return hour < 18 ? 'Goedemiddag' : 'Goedenavond';
}

const LONG_DATE = new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

/** "Zaterdag 2 januari". */
export function formatToday(today: string): string {
  const text = LONG_DATE.format(new Date(`${today}T00:00:00Z`));
  return text.charAt(0).toLocaleUpperCase('nl') + text.slice(1);
}

/** The filter a link into the trip list carries: ?zoek=, ?fase= and ?reiziger=. */
export function filterFromParams(params: URLSearchParams): TripFilter {
  const phase = params.get('fase');
  const client = Number(params.get('reiziger'));
  return {
    query: params.get('zoek') ?? '',
    phase: phase && phase in PHASE_LABELS ? (phase as TripPhase) : 'all',
    clientId: Number.isInteger(client) && client > 0 ? client : null,
  };
}

const DATE = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function formatDate(iso: string): string {
  return DATE.format(new Date(`${iso}T00:00:00Z`));
}

export function formatPeriod(startDate: string | null, endDate: string | null): string {
  if (!startDate || !endDate) return 'Nog geen data';
  return startDate === endDate ? formatDate(startDate) : `${formatDate(startDate)} – ${formatDate(endDate)}`;
}

/** What to tell the adviser after an invitation. */
export function deliveryMessage(delivery: RoutdDelivery): string {
  switch (delivery) {
    case 'email':
      return 'De uitnodiging is gemaild.';
    case 'log':
      return 'E-mail is nog niet ingesteld: vraag je beheerder de uitnodiging door te sturen.';
    case 'failed':
      return 'Het mailen is mislukt. Probeer het later opnieuw.';
    case 'not_needed':
      return 'Deze persoon kan al inloggen, er is niets verstuurd.';
  }
}
