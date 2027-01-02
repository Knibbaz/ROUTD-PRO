// FE-ROUTD-NAV: the navigation of advisers and their travellers, on all four bars.
import userEvent from '@testing-library/user-event';
import type { RoutdContextResponse } from '@trek/shared';
import { http, HttpResponse } from 'msw';
import { useLocation } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildUser } from '../../../tests/helpers/factories';
import { server } from '../../../tests/helpers/msw/server';
import { render, screen, waitFor } from '../../../tests/helpers/render';
import { resetAllStores, seedStore } from '../../../tests/helpers/store';
import BottomNav from '../../components/Layout/BottomNav';
import Navbar from '../../components/Layout/Navbar';
import MBottomNav from '../../mobile/components/MBottomNav';
import MNavRail from '../../mobile/components/MNavRail';
import { useAddonStore } from '../../store/addonStore';
import { useAuthStore } from '../../store/authStore';
import { useRoutdContext } from './useRoutdContext';

const user = buildUser({ id: 4, username: 'dora' });
const zon = { id: 1, name: 'Reisbureau Zon', logo: null, color: '#0f766e' };
const adviser: RoutdContextResponse = { name: 'Dora Dijk', advising: { agency: zon, role: 'owner' }, clientOf: [] };
const traveller: RoutdContextResponse = { name: 'Carla de Vries', advising: null, clientOf: [zon] };
const nobody: RoutdContextResponse = { name: 'Ulla', advising: null, clientOf: [] };

const atlas = { id: 'atlas', name: 'Atlas', type: 'global', icon: 'globe', enabled: true };

function answer(context: RoutdContextResponse) {
  server.use(
    http.get('/api/routd/my/context', () => HttpResponse.json(context)),
    http.get('/api/addons', () => HttpResponse.json({ addons: [atlas] }))
  );
}

function Where() {
  const location = useLocation();
  return <p data-testid="where">{location.pathname + location.search}</p>;
}

const hrefs = (names: string[]) => names.map((name) => screen.getByRole('link', { name }).getAttribute('href'));

beforeEach(() => {
  resetAllStores();
  useRoutdContext.setState({ userId: null, context: null, loadingFor: null });
  seedStore(useAuthStore, { user, isAuthenticated: true });
});

describe('ROUTD navigation', () => {
  it('FE-ROUTD-NAV-001: an adviser gets the agency bar', async () => {
    answer(adviser);
    const events = userEvent.setup();
    render(<Navbar />);

    expect(await screen.findByRole('link', { name: 'Reisbureau Zon, bureau-omgeving' })).toHaveAttribute(
      'href',
      '/bureau'
    );
    expect(screen.getByText('RZ')).toBeInTheDocument();
    expect(hrefs(['Overzicht', 'Voorstellen', 'Reizen', 'Taken', 'Reizigers', 'Standaardreizen'])).toEqual([
      '/bureau',
      '/bureau/voorstellen',
      '/bureau/reizen',
      '/bureau/taken',
      '/bureau/reizigers',
      '/bureau/standaardreizen',
    ]);
    expect(screen.queryByRole('link', { name: 'My Trips' })).not.toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Zoek op reis of reiziger' })).toBeInTheDocument();

    await events.click(screen.getByRole('button', { name: 'dora' }));
    expect(hrefs(['Bureau en huisstijl', 'Mijn eigen reizen', 'Atlas'])).toEqual([
      '/bureau/instellingen',
      '/dashboard',
      '/atlas',
    ]);
  });

  it('FE-ROUTD-NAV-002: the search opens the matching trips', async () => {
    answer(adviser);
    const events = userEvent.setup();
    render(
      <>
        <Navbar />
        <Where />
      </>
    );
    await events.type(
      await screen.findByRole('searchbox', { name: 'Zoek op reis of reiziger' }),
      'Lucca & Pisa{Enter}'
    );
    expect(screen.getByTestId('where')).toHaveTextContent('/bureau/reizen?zoek=Lucca%20%26%20Pisa');
  });

  it("FE-ROUTD-NAV-003: an agency's traveller gets their own destinations", async () => {
    answer(traveller);
    render(<Navbar />);

    expect(await screen.findByRole('link', { name: 'Voorstellen' })).toHaveAttribute('href', '/voorstellen');
    expect(hrefs(['ROUTD', 'Mijn reizen', 'Documenten', 'Atlas', 'Zelf een reis plannen'])).toEqual([
      '/dashboard',
      '/dashboard',
      '/documenten',
      '/atlas',
      '/dashboard?create=1',
    ]);
  });

  it('FE-ROUTD-NAV-004: anyone else keeps the built-in destinations, under the ROUTD logo', async () => {
    answer(nobody);
    render(<Navbar />);

    await waitFor(() => expect(useRoutdContext.getState().context).toEqual(nobody));
    expect(await screen.findByRole('link', { name: 'My Trips' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'ROUTD' })).toHaveAttribute('href', '/dashboard');
    expect(screen.queryByRole('link', { name: 'Voorstellen' })).not.toBeInTheDocument();
  });

  it('FE-ROUTD-NAV-005: without an answer the kept one is used, so the bar works offline', async () => {
    server.use(http.get('/api/routd/my/context', () => HttpResponse.error()));
    useRoutdContext.setState({ userId: user.id, context: adviser });
    render(<Navbar />);

    await waitFor(() => expect(useRoutdContext.getState().loadingFor).toBeNull());
    expect(screen.getByRole('link', { name: 'Overzicht' })).toBeInTheDocument();
  });

  it("FE-ROUTD-NAV-006: somebody else's kept answer is not shown", () => {
    server.use(http.get('/api/routd/my/context', () => HttpResponse.error()));
    useRoutdContext.setState({ userId: 99, context: adviser });
    render(<Navbar />);

    expect(screen.queryByRole('link', { name: 'Overzicht' })).not.toBeInTheDocument();
  });

  it('FE-ROUTD-NAV-007: an adviser opens on the overview once, then reaches their own trips', async () => {
    answer(adviser);
    const first = render(
      <>
        <Navbar />
        <Where />
      </>,
      { initialEntries: ['/dashboard'] }
    );
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(/^\/bureau$/));
    first.unmount();

    render(
      <>
        <Navbar />
        <Where />
      </>,
      { initialEntries: ['/dashboard'] }
    );
    await screen.findByRole('link', { name: 'Overzicht' });
    expect(screen.getByTestId('where')).toHaveTextContent('/dashboard');
  });

  it("FE-ROUTD-NAV-008: the phone dock holds the adviser's three destinations and makes agency trips", async () => {
    answer(adviser);
    const events = userEvent.setup();
    render(
      <>
        <MBottomNav />
        <Where />
      </>,
      { initialEntries: ['/bureau'] }
    );

    expect(await screen.findByRole('button', { name: 'Overzicht' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Reizen' })).not.toHaveAttribute('aria-current');
    await events.click(screen.getByRole('button', { name: 'Reizigers' }));
    expect(screen.getByTestId('where')).toHaveTextContent('/bureau/reizigers');
    await events.click(screen.getByRole('button', { name: 'Reiziger toevoegen' }));
    expect(screen.getByTestId('where')).toHaveTextContent('/bureau/reizigers?create=1');
    await events.click(screen.getByRole('button', { name: 'Overzicht' }));
    await events.click(screen.getByRole('button', { name: 'Nieuwe reis' }));
    expect(screen.getByTestId('where')).toHaveTextContent('/bureau/reizen?create=1');

    await events.click(screen.getByRole('button', { name: 'More' }));
    expect(screen.getByRole('button', { name: 'Standaardreizen' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mijn eigen reizen' })).toBeInTheDocument();
  });

  it('FE-ROUTD-NAV-009: the tablet rail lists every destination of a traveller', async () => {
    answer(traveller);
    // The rail leaves loading the addons to the app around it.
    seedStore(useAddonStore, { addons: [atlas] });
    render(<MNavRail />, { initialEntries: ['/voorstellen'] });

    expect(await screen.findByRole('button', { name: 'Voorstellen' })).toHaveAttribute('aria-current', 'page');
    for (const name of ['Mijn reizen', 'Documenten', 'Atlas']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
  });

  it('FE-ROUTD-NAV-010: a narrow window shows the dock destinations', async () => {
    answer(traveller);
    render(<BottomNav />, { initialEntries: ['/documenten'] });

    expect(await screen.findByRole('button', { name: 'Documenten' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mijn reizen' })).toBeInTheDocument();
  });
});
