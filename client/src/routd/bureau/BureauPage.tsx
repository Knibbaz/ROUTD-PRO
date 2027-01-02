import { Building2 } from 'lucide-react';
import PageShell from '../../components/Layout/PageShell';
import { Segmented } from '../../components/shared/dialogParts';
import { Spinner } from '../../components/shared/Spinner';
import ClientsPanel from './ClientsPanel';
import NewClientDialog from './NewClientDialog';
import NewTripDialog from './NewTripDialog';
import SharesDialog from './SharesDialog';
import StylePanel from './StylePanel';
import TripsPanel from './TripsPanel';
import { CARD, SECONDARY_BUTTON } from './ui';
import { useBureau, type BureauTab } from './useBureau';

const TABS: Array<{ value: BureauTab; label: string }> = [
  { value: 'trips', label: 'Reizen' },
  { value: 'clients', label: 'Klanten' },
  { value: 'style', label: 'Huisstijl' },
];

/** The agency's management screen at /bureau: its clients, trips and house style. */
export default function BureauPage() {
  const page = useBureau();
  const { bureau } = page;

  return (
    <PageShell background="var(--bg-primary)">
      <div className="mx-auto max-w-4xl px-4 pb-[calc(var(--bottom-nav-h)+1.5rem)] pt-6 max-md:pt-[calc(env(safe-area-inset-top,0px)+12px)]">
        {page.status === 'loading' && (
          <div className="flex justify-center py-16">
            <Spinner className="h-6 w-6 border-2 border-edge border-t-current" />
          </div>
        )}
        {page.status === 'none' && (
          <p className={`${CARD} m-0 text-content-muted`}>
            Dit scherm is voor reisadviseurs. Je account hoort niet bij een reisbureau.
          </p>
        )}
        {page.status === 'error' && (
          <div className={`${CARD} flex flex-wrap items-center gap-3`}>
            <p className="m-0 flex-1 text-content-muted">Het laden is niet gelukt.</p>
            <button type="button" className={SECONDARY_BUTTON} onClick={page.retry}>
              Opnieuw proberen
            </button>
          </div>
        )}

        {page.status === 'ready' && bureau && (
          <div className="space-y-4">
            <header
              className={`${CARD} flex items-center gap-3 border-s-4`}
              style={{ borderInlineStartColor: bureau.agency.color ?? undefined }}
            >
              {bureau.agency.logo ? (
                <img src={bureau.agency.logo} alt="" className="h-10 max-w-[140px] object-contain" />
              ) : (
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-input text-content-muted">
                  <Building2 size={18} aria-hidden />
                </span>
              )}
              <div className="min-w-0">
                <h1 className="m-0 truncate text-subtitle font-semibold text-content">{bureau.agency.name}</h1>
                <p className="m-0 text-caption text-content-muted">
                  {page.clients.length} klanten · {page.trips.length} reizen
                </p>
              </div>
            </header>

            {!bureau.mailConfigured && (
              <p className="m-0 rounded-xl bg-warning-soft p-3 text-caption text-warning">
                E-mail is nog niet ingesteld: uitnodigingen worden niet gemaild. Vraag je beheerder.
              </p>
            )}

            <Segmented<BureauTab> label="Onderdeel" value={page.tab} onChange={page.setTab} options={TABS} />

            {page.tab === 'trips' && (
              <TripsPanel
                trips={page.visibleTrips}
                total={page.trips.length}
                clients={page.clients}
                today={page.today}
                filter={page.filter}
                busy={page.busy}
                onFilter={page.setFilter}
                onNew={() => page.setDialog('trip')}
                onOpen={page.openTrip}
                onInvite={(id) => void page.inviteToTrip(id)}
                onStatus={(id, status) => void page.setTripStatus(id, status)}
              />
            )}
            {page.tab === 'clients' && (
              <ClientsPanel
                clients={page.clients}
                busy={page.busy}
                onNew={() => page.setDialog('client')}
                onTrips={page.showTripsOf}
                onShares={page.setSharesFor}
                onInvite={(id) => void page.inviteClient(id)}
              />
            )}
            {page.tab === 'style' && (
              <StylePanel
                key={bureau.agency.id}
                agency={bureau.agency}
                canEdit={bureau.role === 'owner'}
                busy={page.busy}
                onSave={(profile) => void page.saveStyle(profile)}
              />
            )}
          </div>
        )}
      </div>

      <NewTripDialog
        open={page.dialog === 'trip'}
        clients={page.clients}
        busy={page.busy}
        onClose={() => page.setDialog(null)}
        onCreate={(trip) => void page.createTrip(trip)}
      />
      <NewClientDialog
        open={page.dialog === 'client'}
        busy={page.busy}
        onClose={() => page.setDialog(null)}
        onAdd={(client) => void page.addClient(client)}
      />
      {page.sharesFor && (
        <SharesDialog key={page.sharesFor.userId} client={page.sharesFor} onClose={() => page.setSharesFor(null)} />
      )}
    </PageShell>
  );
}
