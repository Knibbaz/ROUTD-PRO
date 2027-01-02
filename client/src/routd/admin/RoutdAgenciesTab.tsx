import type { RoutdAdminAgency, RoutdAdviserAddRequest } from '@trek/shared';
import { Plus, UserPlus } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { INPUT } from '../../components/shared/dialogParts';
import { Spinner } from '../../components/shared/Spinner';
import { CARD, PRIMARY_BUTTON, SECONDARY_BUTTON } from '../bureau/ui';
import { useRoutdAgencies } from './useRoutdAgencies';

/** Admin → Reisbureaus: the agencies on this installation and their advisers. */
export default function RoutdAgenciesTab() {
  const { agencies, mailConfigured, link, busy, createAgency, addAdviser } = useRoutdAgencies();
  const [name, setName] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (await createAgency(name.trim())) setName('');
  };

  if (!agencies) {
    return (
      <div className="flex justify-center py-10">
        <Spinner className="h-6 w-6 border-2 border-edge border-t-current" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {!mailConfigured && (
        <p className="m-0 rounded-xl bg-warning-soft p-3 text-caption text-warning">
          SMTP is nog niet ingesteld: klanten krijgen hun uitnodiging niet per e-mail.
        </p>
      )}
      {link && (
        <div className={CARD}>
          <p className="mt-0 text-caption text-content-muted">
            Geef deze link alleen aan de adviseur zelf; hij werkt 7 dagen.
          </p>
          <input readOnly className={INPUT} aria-label="Uitnodigingslink" value={link} />
        </div>
      )}

      <form onSubmit={(e) => void submit(e)} className={`${CARD} flex flex-wrap gap-2`}>
        <input
          className={`${INPUT} min-w-[200px] flex-1`}
          aria-label="Naam van het reisbureau"
          placeholder="Naam van het reisbureau"
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" className={PRIMARY_BUTTON} disabled={busy || !name.trim()}>
          <Plus size={15} aria-hidden /> Nieuw reisbureau
        </button>
      </form>

      {agencies.map((agency) => (
        <AgencyCard key={agency.id} agency={agency} busy={busy} onAdd={(body) => addAdviser(agency.id, body)} />
      ))}
      {agencies.length === 0 && <p className="m-0 text-content-muted">Nog geen reisbureaus.</p>}
    </div>
  );
}

interface AgencyCardProps {
  agency: RoutdAdminAgency;
  busy: boolean;
  onAdd: (body: RoutdAdviserAddRequest) => Promise<boolean>;
}

function AgencyCard({ agency, busy, onAdd }: AgencyCardProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (await onAdd({ name: name.trim(), email: email.trim() })) {
      setName('');
      setEmail('');
      setOpen(false);
    }
  };

  return (
    <section className={CARD} aria-labelledby={id}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 id={id} className="m-0 flex-1 font-semibold text-content">
          {agency.name}
        </h3>
        <span className="text-caption text-content-muted">
          {agency.clientCount} klanten · {agency.tripCount} reizen
        </span>
        <button type="button" className={SECONDARY_BUTTON} aria-expanded={open} onClick={() => setOpen(!open)}>
          <UserPlus size={14} aria-hidden /> Adviseur toevoegen
        </button>
      </div>

      <ul className="m-0 mt-2 list-none p-0 text-caption text-content-muted">
        {agency.advisers.map((adviser) => (
          <li key={adviser.userId}>
            {adviser.name} · {adviser.email} {adviser.role === 'owner' ? '(eigenaar)' : ''}
          </li>
        ))}
        {agency.advisers.length === 0 && <li>Nog geen adviseurs. De eerste wordt eigenaar.</li>}
      </ul>

      {open && (
        <form onSubmit={(e) => void submit(e)} className="mt-3 flex flex-wrap gap-2">
          <input
            className={`${INPUT} min-w-[160px] flex-1`}
            aria-label="Naam van de adviseur"
            placeholder="Naam"
            required
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <input
            type="email"
            className={`${INPUT} min-w-[200px] flex-1`}
            aria-label="E-mailadres van de adviseur"
            placeholder="E-mailadres"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <button type="submit" className={PRIMARY_BUTTON} disabled={busy}>
            Toevoegen
          </button>
        </form>
      )}
    </section>
  );
}
