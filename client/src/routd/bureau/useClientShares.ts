import type { RoutdShare, RoutdSharedContentResponse } from '@trek/shared';
import { useEffect, useState } from 'react';
import { getApiErrorMessage } from '../../types';
import { bureauApi } from '../api';

const FAILED = 'Dit kon niet worden geopend. Misschien heeft de reiziger het delen ingetrokken.';

/** What a client shares with the agency; each open item is read anew and logged. */
export function useClientShares(clientId: number) {
  const [shares, setShares] = useState<RoutdShare[] | null>(null);
  const [content, setContent] = useState<RoutdSharedContentResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    bureauApi
      .sharesOf(clientId)
      .then((list) => live && setShares(list))
      .catch((cause: unknown) => live && setError(getApiErrorMessage(cause, FAILED)));
    return () => {
      live = false;
    };
  }, [clientId]);

  const open = (shareId: number) =>
    bureauApi
      .share(shareId)
      .then((found) => {
        setContent(found);
        setError(null);
      })
      .catch((cause: unknown) => setError(getApiErrorMessage(cause, FAILED)));

  return { shares, content, error, open, back: () => setContent(null) };
}
