import type { RoutdAdminAgency, RoutdAdviserAddRequest } from '@trek/shared';
import { useCallback, useEffect, useState } from 'react';
import { useToast } from '../../components/shared/Toast';
import { getApiErrorMessage } from '../../types';
import { routdAdminApi } from '../api';
import { deliveryMessage } from '../bureau/bureauModel';

const FAILED = 'Er ging iets mis. Probeer het opnieuw.';

/** The admin tab's agencies: listing, adding one, and adding advisers. */
export function useRoutdAgencies() {
  const toast = useToast();
  const [agencies, setAgencies] = useState<RoutdAdminAgency[] | null>(null);
  const [mailConfigured, setMailConfigured] = useState(true);
  /** The set-password link of the last adviser, when it could not be mailed. */
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      routdAdminApi
        .agencies()
        .then((found) => {
          setAgencies(found.agencies);
          setMailConfigured(found.mailConfigured);
        })
        .catch((error: unknown) => {
          setAgencies([]);
          toast.error(getApiErrorMessage(error, FAILED));
        }),
    [toast]
  );

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (write: () => Promise<string>): Promise<boolean> => {
    setBusy(true);
    try {
      const message = await write();
      await load();
      toast.success(message);
      return true;
    } catch (error) {
      toast.error(getApiErrorMessage(error, FAILED));
      return false;
    } finally {
      setBusy(false);
    }
  };

  return {
    agencies,
    mailConfigured,
    link,
    busy,
    createAgency: (name: string) =>
      act(async () => {
        await routdAdminApi.createAgency(name);
        return 'Reisbureau aangemaakt.';
      }),
    addAdviser: (agencyId: number, body: RoutdAdviserAddRequest) =>
      act(async () => {
        const added = await routdAdminApi.addAdviser(agencyId, body);
        setLink(added.link);
        return `Adviseur toegevoegd. ${deliveryMessage(added.delivery)}`;
      }),
  };
}
