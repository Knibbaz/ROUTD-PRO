import type { RoutdClient } from '@trek/shared';
import { Lock, Map, Plus, Send } from 'lucide-react';
import { useState } from 'react';
import { INPUT } from '../../components/shared/dialogParts';
import { CARD, PRIMARY_BUTTON, SECONDARY_BUTTON } from './ui';

interface ClientsPanelProps {
  clients: RoutdClient[];
  busy: boolean;
  onNew: () => void;
  onTrips: (client: RoutdClient) => void;
  onShares: (client: RoutdClient) => void;
  onInvite: (clientId: number) => void;
}

export default function ClientsPanel({ clients, busy, onNew, onTrips, onShares, onInvite }: ClientsPanelProps) {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLocaleLowerCase('nl');
  const visible = clients.filter((c) => `${c.name} ${c.email}`.toLocaleLowerCase('nl').includes(needle));

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          aria-label="Zoek op naam of e-mail"
          placeholder="Zoek op naam of e-mail"
          className={`${INPUT} max-w-xs flex-1`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="button" className={`${PRIMARY_BUTTON} ms-auto`} onClick={onNew}>
          <Plus size={15} aria-hidden /> Reiziger uitnodigen
        </button>
      </div>

      {visible.length === 0 ? (
        <p className={`${CARD} m-0 text-content-muted`}>
          {clients.length === 0 ? 'Nog geen reizigers.' : 'Geen reizigers gevonden.'}
        </p>
      ) : (
        <ul className="m-0 list-none space-y-2 p-0">
          {visible.map((client) => (
            <li key={client.userId} className={CARD}>
              <div className="flex flex-wrap items-start gap-2">
                <div className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-content">{client.name}</span>
                  <span className="block truncate text-caption text-content-muted">{client.email}</span>
                  {client.note && <span className="mt-1 block text-caption text-content-faint">{client.note}</span>}
                </div>
                {!client.activated && (
                  <span className="rounded-full bg-warning-soft px-2.5 py-0.5 text-caption font-semibold text-warning">
                    Nog niet ingelogd
                  </span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className={SECONDARY_BUTTON} onClick={() => onTrips(client)}>
                  <Map size={14} aria-hidden /> Reizen ({client.tripCount})
                </button>
                <button type="button" className={SECONDARY_BUTTON} onClick={() => onShares(client)}>
                  <Lock size={14} aria-hidden /> Gedeeld met ons
                </button>
                {!client.activated && (
                  <button
                    type="button"
                    className={SECONDARY_BUTTON}
                    disabled={busy}
                    onClick={() => onInvite(client.userId)}
                  >
                    <Send size={14} aria-hidden /> Uitnodiging opnieuw
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
