import type { RoutdClientCreateRequest } from '@trek/shared';
import { useId, useState, type FormEvent } from 'react';
import Modal from '../../components/shared/Modal';
import { EditorField, INPUT, TEXTAREA } from '../../components/shared/dialogParts';
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from './ui';

interface NewClientDialogProps {
  open: boolean;
  busy: boolean;
  onClose: () => void;
  onAdd: (client: RoutdClientCreateRequest) => void;
}

export default function NewClientDialog({ open, busy, onClose, onAdd }: NewClientDialogProps) {
  return (
    <Modal isOpen={open} onClose={onClose} title="Reiziger uitnodigen">
      {open && <ClientForm busy={busy} onClose={onClose} onAdd={onAdd} />}
    </Modal>
  );
}

function ClientForm({ busy, onClose, onAdd }: Omit<NewClientDialogProps, 'open'>) {
  const id = useId();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onAdd({ name: name.trim(), email: email.trim(), note: note.trim() || null });
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <EditorField label="Naam" htmlFor={`${id}-name`}>
        <input
          id={`${id}-name`}
          className={INPUT}
          required
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </EditorField>
      <EditorField
        label="E-mailadres"
        htmlFor={`${id}-email`}
        hint="De reiziger krijgt zelf een link om een wachtwoord te kiezen; jij ziet die niet."
      >
        <input
          id={`${id}-email`}
          type="email"
          className={INPUT}
          required
          maxLength={254}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </EditorField>
      <EditorField label="Notitie (alleen voor jullie)" htmlFor={`${id}-note`}>
        <textarea
          id={`${id}-note`}
          className={TEXTAREA}
          rows={3}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </EditorField>
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" className={SECONDARY_BUTTON} onClick={onClose}>
          Annuleren
        </button>
        <button type="submit" className={PRIMARY_BUTTON} disabled={busy || !name.trim() || !email.trim()}>
          Toevoegen en uitnodigen
        </button>
      </div>
    </form>
  );
}
