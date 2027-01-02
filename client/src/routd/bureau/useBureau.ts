import type {
  RoutdAgencyTrip,
  RoutdBureauResponse,
  RoutdClient,
  RoutdClientCreateRequest,
  RoutdTripCreateRequest,
  RoutdTripStatus,
} from '@trek/shared';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useToast } from '../../components/shared/Toast';
import { getApiErrorMessage } from '../../types';
import { bureauApi } from '../api';
import { deliveryMessage, filterTrips, todayIso, type TripFilter } from './bureauModel';

export type BureauTab = 'trips' | 'clients' | 'style';

const NO_FILTER: TripFilter = { query: '', phase: 'all', clientId: null };

/** Everything the agency screen shows and does; BureauPage only draws it. */
export function useBureau() {
  const toast = useToast();
  const navigate = useNavigate();
  const [status, setStatus] = useState<'loading' | 'ready' | 'none' | 'error'>('loading');
  const [bureau, setBureau] = useState<RoutdBureauResponse | null>(null);
  const [clients, setClients] = useState<RoutdClient[]>([]);
  const [trips, setTrips] = useState<RoutdAgencyTrip[]>([]);
  const [tab, setTab] = useState<BureauTab>('trips');
  const [filter, setFilter] = useState<TripFilter>(NO_FILTER);
  const [dialog, setDialog] = useState<'trip' | 'client' | null>(null);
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
      return `Klant toegevoegd. ${deliveryMessage(delivery)}`;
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
      return 'Huisstijl opgeslagen.';
    });

  const showTripsOf = (client: RoutdClient) => {
    setFilter({ ...NO_FILTER, clientId: client.userId });
    setTab('trips');
  };

  const today = todayIso();

  return {
    status,
    bureau,
    clients,
    trips,
    visibleTrips: filterTrips(trips, filter, today),
    today,
    tab,
    setTab,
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
    openTrip: (tripId: number) => void navigate(`/trips/${tripId}`),
  };
}
