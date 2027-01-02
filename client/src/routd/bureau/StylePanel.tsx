import type { RoutdAgencyProfile, RoutdAgencyUpdateRequest } from '@trek/shared';
import { Trash2, Upload } from 'lucide-react';
import { useId, useState, type ChangeEvent, type FormEvent } from 'react';
import { EditorField, INPUT } from '../../components/shared/dialogParts';
import { logoDataUrl } from './logoImage';
import { CARD, PRIMARY_BUTTON, SECONDARY_BUTTON } from './ui';

/** Offered while an agency has no colour of its own: ROUTD's teal. */
const DEFAULT_COLOR = '#0f766e';

interface StylePanelProps {
  agency: RoutdAgencyProfile;
  canEdit: boolean;
  busy: boolean;
  onSave: (profile: RoutdAgencyUpdateRequest) => void;
}

export default function StylePanel({ agency, canEdit, busy, onSave }: StylePanelProps) {
  const id = useId();
  const [draft, setDraft] = useState<RoutdAgencyUpdateRequest>(() => ({
    name: agency.name,
    logo: agency.logo,
    color: agency.color,
    contactName: agency.contactName,
    contactEmail: agency.contactEmail,
    contactPhone: agency.contactPhone,
    emergencyPhone: agency.emergencyPhone,
  }));
  const [logoError, setLogoError] = useState<string | null>(null);

  const set = (patch: Partial<RoutdAgencyUpdateRequest>) => setDraft((current) => ({ ...current, ...patch }));

  const pickLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      set({ logo: await logoDataUrl(file) });
      setLogoError(null);
    } catch (error) {
      setLogoError(error instanceof Error ? error.message : 'Het logo kon niet worden gelezen.');
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSave(draft);
  };

  const textField = (
    key: 'contactName' | 'contactEmail' | 'contactPhone' | 'emergencyPhone',
    label: string,
    type = 'text',
    hint?: string
  ) => (
    <EditorField label={label} htmlFor={`${id}-${key}`} hint={hint}>
      <input
        id={`${id}-${key}`}
        type={type}
        className={INPUT}
        disabled={!canEdit}
        value={draft[key] ?? ''}
        onChange={(e) => set({ [key]: e.target.value || null })}
      />
    </EditorField>
  );

  return (
    <form onSubmit={submit} className={`${CARD} space-y-3`}>
      {!canEdit && (
        <p className="m-0 text-caption text-content-muted">Alleen de eigenaar van het bureau kan dit wijzigen.</p>
      )}
      <EditorField label="Naam van het reisbureau" htmlFor={`${id}-name`}>
        <input
          id={`${id}-name`}
          className={INPUT}
          required
          maxLength={80}
          disabled={!canEdit}
          value={draft.name}
          onChange={(e) => set({ name: e.target.value })}
        />
      </EditorField>

      <EditorField label="Logo" htmlFor={`${id}-logo`} hint="PNG, JPG of WebP, liefst breed." error={logoError}>
        <div className="flex flex-wrap items-center gap-3">
          {draft.logo && (
            <img src={draft.logo} alt="Logo van het reisbureau" className="h-12 max-w-[180px] object-contain" />
          )}
          {canEdit && (
            <>
              <label className={`${SECONDARY_BUTTON} cursor-pointer`}>
                <Upload size={14} aria-hidden /> Logo kiezen
                <input
                  id={`${id}-logo`}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(e) => void pickLogo(e)}
                />
              </label>
              {draft.logo && (
                <button type="button" className={SECONDARY_BUTTON} onClick={() => set({ logo: null })}>
                  <Trash2 size={14} aria-hidden /> Verwijderen
                </button>
              )}
            </>
          )}
        </div>
      </EditorField>

      <EditorField label="Kleur" htmlFor={`${id}-color`}>
        <input
          id={`${id}-color`}
          type="color"
          className="h-9 w-16 cursor-pointer rounded-lg border border-edge bg-surface-input p-1"
          disabled={!canEdit}
          value={draft.color ?? DEFAULT_COLOR}
          onChange={(e) => set({ color: e.target.value })}
        />
      </EditorField>

      <div className="grid grid-cols-2 gap-3 max-sm:grid-cols-1">
        {textField('contactName', 'Contactpersoon')}
        {textField('contactEmail', 'E-mail', 'email')}
        {textField('contactPhone', 'Telefoon', 'tel')}
        {textField('emergencyPhone', 'Noodnummer', 'tel', 'Komt bij de reiziger op de reis te staan.')}
      </div>

      {canEdit && (
        <div className="flex justify-end">
          <button type="submit" className={PRIMARY_BUTTON} disabled={busy || !draft.name.trim()}>
            Huisstijl opslaan
          </button>
        </div>
      )}
    </form>
  );
}
