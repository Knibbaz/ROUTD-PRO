import { Building2 } from 'lucide-react';
import PageShell from '../../components/Layout/PageShell';
import { Spinner } from '../../components/shared/Spinner';
import ClientsPanel from './ClientsPanel';
import NewClientDialog from './NewClientDialog';
import NewTripDialog from './NewTripDialog';
import OverviewPanel from './OverviewPanel';
import SharesDialog from './SharesDialog';
import StylePanel from './StylePanel';
import TripsPanel from './TripsPanel';
import { CARD, SECONDARY_BUTTON } from './ui';
import { useBureau, type BureauSection } from './useBureau';

const TITLES: Record<Exclude<BureauSection, 'overview'>, string> = {
  trips: 'Reizen',
  clients: 'Reizigers',
  style: 'Bureau en huisstijl',
};

/**
 * The agency's management pages under /bureau: overview, trips, travellers and
 * house style. The navigation (routd/shell) leads between them.
 */
export default function BureauPage() {
  const page = useBureau();
  const { bureau, section } = page;

  return (
    <PageShell background="var(--bg-secondary)">
      <div
        className={`mx-auto px-4 pb-[calc(var(--bottom-nav-h)+1.5rem)] pt-6 max-md:pt-[calc(env(safe-area-inset-top,0px)+12px)] ${
          section === 'overview' ? 'max-w-6xl' : 'max-w-4xl'
        }`}
      >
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
            {/* A phone has no top bar, so the page itself says whose it is. */}
            <p className="m-0 flex items-center gap-2 md:hidden">
              {bureau.agency.logo ? (
                <img src={bureau.agency.logo} alt="" className="h-7 max-w-[120px] object-contain" />
              ) : (
                <Building2 size={16} className="text-content-muted" aria-hidden />
              )}
              <span className="truncate text-caption font-semibold text-content-muted">{bureau.agency.name}</span>
            </p>

            {!bureau.mailConfigured && (
              <p className="m-0 rounded-xl bg-warning-soft p-3 text-caption text-warning">
                E-mail is nog niet ingesteld: uitnodigingen worden niet gemaild. Vraag je beheerder.
              </p>
            )}

            {section !== 'overview' && <h1 className="m-0 text-title font-bold text-content">{TITLES[section]}</h1>}

            {section === 'overview' && (
              <OverviewPanel
                trips={page.trips}
                today={page.today}
                name={page.name}
                onNew={() => page.setDialog('trip')}
                onPhase={page.showPhase}
                onOpen={page.openTrip}
              />
            )}
            {section === 'trips' && (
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
            {section === 'clients' && (
              <ClientsPanel
                clients={page.clients}
                busy={page.busy}
                onNew={() => page.setDialog('client')}
                onTrips={page.showTripsOf}
                onShares={page.setSharesFor}
                onInvite={(id) => void page.inviteClient(id)}
              />
            )}
            {section === 'style' && (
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
