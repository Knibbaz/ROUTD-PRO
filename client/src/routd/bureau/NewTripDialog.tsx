import type { RoutdClient, RoutdTripCreateRequest } from '@trek/shared';
import { useId, useState, type FormEvent } from 'react';
import Modal from '../../components/shared/Modal';
import { EditorField, INPUT } from '../../components/shared/dialogParts';
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from './ui';

interface NewTripDialogProps {
  open: boolean;
  clients: RoutdClient[];
  busy: boolean;
  onClose: () => void;
  onCreate: (trip: RoutdTripCreateRequest) => void;
}

export default function NewTripDialog({ open, clients, busy, onClose, onCreate }: NewTripDialogProps) {
  return (
    <Modal isOpen={open} onClose={onClose} title="Nieuwe reis">
      {/* Mounted per opening, so every new trip starts with an empty form. */}
      {open && <TripForm clients={clients} busy={busy} onClose={onClose} onCreate={onCreate} />}
    </Modal>
  );
}

function TripForm({ clients, busy, onClose, onCreate }: Omit<NewTripDialogProps, 'open'>) {
  const id = useId();
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [clientId, setClientId] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onCreate({
      title: title.trim(),
      startDate: startDate || null,
      endDate: endDate || null,
      clientId: clientId ? Number(clientId) : null,
    });
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <EditorField label="Titel" htmlFor={`${id}-title`}>
        <input
          id={`${id}-title`}
          className={INPUT}
          required
          maxLength={200}
          placeholder="10 dagen Toscane & Cinque Terre"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </EditorField>
      <EditorField label="Reiziger" htmlFor={`${id}-client`} hint="Koppelen kan ook later.">
        <select id={`${id}-client`} className={INPUT} value={clientId} onChange={(e) => setClientId(e.target.value)}>
          <option value="">Nog geen reiziger</option>
          {clients.map((client) => (
            <option key={client.userId} value={client.userId}>
              {client.name}
            </option>
          ))}
        </select>
      </EditorField>
      <div className="grid grid-cols-2 gap-3 max-sm:grid-cols-1">
        <EditorField label="Vertrek" htmlFor={`${id}-start`}>
          <input
            id={`${id}-start`}
            type="date"
            className={INPUT}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </EditorField>
        <EditorField label="Terugkomst" htmlFor={`${id}-end`}>
          <input
            id={`${id}-end`}
            type="date"
            className={INPUT}
            min={startDate || undefined}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </EditorField>
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" className={SECONDARY_BUTTON} onClick={onClose}>
          Annuleren
        </button>
        <button type="submit" className={PRIMARY_BUTTON} disabled={busy || !title.trim()}>
          Reis aanmaken
        </button>
      </div>
    </form>
  );
}
