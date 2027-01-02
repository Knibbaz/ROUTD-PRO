import type {
  RoutdAgencyTrip,
  RoutdBureauResponse,
  RoutdClient,
  RoutdClientCreateRequest,
  RoutdTripCreateRequest,
  RoutdTripStatus,
} from '@trek/shared';
import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { useToast } from '../../components/shared/Toast';
import { useAuthStore } from '../../store/authStore';
import { getApiErrorMessage } from '../../types';
import { bureauApi } from '../api';
import { useRoutdContext } from '../shell/useRoutdContext';
import {
  deliveryMessage,
  filterFromParams,
  filterTrips,
  todayIso,
  type TripFilter,
  type TripPhase,
} from './bureauModel';

/** One page per destination of the agency's navigation. */
export type BureauSection = 'overview' | 'trips' | 'clients' | 'style';

const SECTIONS: Record<string, BureauSection> = {
  '/bureau/reizen': 'trips',
  '/bureau/reizigers': 'clients',
  '/bureau/instellingen': 'style',
};

const NO_FILTER: TripFilter = { query: '', phase: 'all', clientId: null };

/**
 * The open dialog, and the links into the page: ?create=1 opens the dialog, any
 * other parameter filters the trips. A link is followed once, as soon as there
 * is data, while rendering, so the page never paints the unfiltered list first.
 */
function useLinkedDialog(ready: boolean, section: BureauSection, onFilter: (filter: TripFilter) => void) {
  const { key: locationKey } = useLocation();
  const [params, setParams] = useSearchParams();
  const [dialog, setOpenDialog] = useState<'trip' | 'client' | null>(null);
  const [followed, setFollowed] = useState<string | null>(null);

  if (ready && params.size > 0 && followed !== locationKey) {
    setFollowed(locationKey);
    if (params.get('create') === '1') setOpenDialog(section === 'clients' ? 'client' : 'trip');
    else onFilter(filterFromParams(params));
  }

  const setDialog = useCallback(
    (next: 'trip' | 'client' | null) => {
      setOpenDialog(next);
      // Closed: a reload must not open it again.
      if (next === null && params.has('create')) setParams({}, { replace: true });
    },
    [params, setParams]
  );

  return { dialog, setDialog };
}

/** Everything the agency screen shows and does; BureauPage only draws it. */
export function useBureau() {
  const toast = useToast();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const section = SECTIONS[pathname] ?? 'overview';
  const userId = useAuthStore((s) => s.user?.id);
  const username = useAuthStore((s) => s.user?.username);
  const name = useRoutdContext((s) => (s.userId === userId ? s.context?.name : undefined)) ?? username ?? '';
  const [status, setStatus] = useState<'loading' | 'ready' | 'none' | 'error'>('loading');
  const [bureau, setBureau] = useState<RoutdBureauResponse | null>(null);
  const [clients, setClients] = useState<RoutdClient[]>([]);
  const [trips, setTrips] = useState<RoutdAgencyTrip[]>([]);
  const [filter, setFilter] = useState<TripFilter>(NO_FILTER);
  const { dialog, setDialog } = useLinkedDialog(status === 'ready', section, setFilter);
  const [sharesFor, setSharesFor] = useState<RoutdClient | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      Promise.all([bureauApi.overview(), bureauApi.clients(), bureauApi.trips()])
        .then(([overview, clientList, tripList]) => {
          setBureau(overview);
          setClients(clientList);
          setTrips(tripList);
          setStatus('ready');
        })
        .catch((error: unknown) => {
          // 404: this account advises no agency.
          const code = (error as { response?: { status?: number } }).response?.status;
          setStatus(code === 404 ? 'none' : 'error');
        }),
    []
  );

  useEffect(() => {
    void load();
  }, [load]);

  /** Runs a write, reloads, and tells the adviser how it went. */
  const act = useCallback(
    async (write: () => Promise<string | void>): Promise<boolean> => {
      setBusy(true);
      try {
        const message = await write();
        await load();
        if (message) toast.success(message);
        return true;
      } catch (error) {
        toast.error(getApiErrorMessage(error, 'Er ging iets mis. Probeer het opnieuw.'));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [load, toast]
  );

  const createTrip = async (body: RoutdTripCreateRequest) => {
    const done = await act(async () => {
      await bureauApi.createTrip(body);
      return 'Reis aangemaakt.';
    });
    if (done) setDialog(null);
  };

  const addClient = async (body: RoutdClientCreateRequest) => {
    const done = await act(async () => {
      const { delivery } = await bureauApi.addClient(body);
      return `Reiziger toegevoegd. ${deliveryMessage(delivery)}`;
    });
    if (done) setDialog(null);
  };

  const setTripStatus = (tripId: number, next: RoutdTripStatus) =>
    act(async () => {
      await bureauApi.updateTrip(tripId, { status: next });
    });

  const inviteToTrip = (tripId: number) => act(async () => deliveryMessage(await bureauApi.inviteToTrip(tripId)));

  const inviteClient = (clientId: number) => act(async () => deliveryMessage(await bureauApi.inviteClient(clientId)));

  const saveStyle = (body: Parameters<typeof bureauApi.update>[0]) =>
    act(async () => {
      await bureauApi.update(body);
      // The top bar carries the agency's name, logo and colour.
      if (userId !== undefined) void useRoutdContext.getState().load(userId);
      return 'Huisstijl opgeslagen.';
    });

  const showTripsOf = (client: RoutdClient) => void navigate(`/bureau/reizen?reiziger=${client.userId}`);
  const showPhase = (phase: TripPhase) => void navigate(`/bureau/reizen?fase=${phase}`);

  const today = todayIso();

  return {
    status,
    bureau,
    clients,
    trips,
    visibleTrips: filterTrips(trips, filter, today),
    today,
    section,
    name,
    filter,
    setFilter,
    dialog,
    setDialog,
    sharesFor,
    setSharesFor,
    busy,
    retry: () => {
      setStatus('loading');
      void load();
    },
    createTrip,
    addClient,
    setTripStatus,
    inviteToTrip,
    inviteClient,
    saveStyle,
    showTripsOf,
    showPhase,
    openTrip: (tripId: number) => void navigate(`/trips/${tripId}`),
  };
}
