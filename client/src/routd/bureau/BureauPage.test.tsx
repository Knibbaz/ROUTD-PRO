import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildUser } from '../../../tests/helpers/factories';
import { server } from '../../../tests/helpers/msw/server';
import { render, screen, waitFor, within } from '../../../tests/helpers/render';
import { resetAllStores, seedStore } from '../../../tests/helpers/store';
import { useAuthStore } from '../../store/authStore';
import BureauPage from './BureauPage';

const agency = {
  id: 1,
  name: 'Reisbureau Zon',
  logo: null,
  color: '#0f766e',
  contactName: null,
  contactEmail: null,
  contactPhone: null,
  emergencyPhone: '06-12345678',
};
const carla = {
  userId: 7,
  name: 'Carla de Vries',
  email: 'carla@voorbeeld.nl',
  note: 'Houdt van wandelen',
  tripCount: 1,
  activated: false,
};
const toscane = {
  tripId: 11,
  title: 'Toscane & Cinque Terre',
  startDate: '2027-05-15',
  endDate: '2027-05-24',
  status: 'offerte',
  clientId: 7,
  clientName: 'Carla de Vries',
  invited: false,
};

/** What the page sent, per "METHOD path". */
let sent: Record<string, unknown>;

function bureau({ role = 'owner', mailConfigured = true } = {}) {
  const record = async (request: Request) => {
    const body = request.method === 'GET' ? null : await request.text();
    sent[`${request.method} ${new URL(request.url).pathname}`] = body ? JSON.parse(body) : null;
  };
  server.use(
    http.get('/api/routd/bureau', () => HttpResponse.json({ agency, role, mailConfigured })),
    http.get('/api/routd/bureau/clients', () => HttpResponse.json({ clients: [carla] })),
    http.get('/api/routd/bureau/trips', () => HttpResponse.json({ trips: [toscane] })),
    http.post('/api/routd/bureau/trips', async ({ request }) => {
      await record(request);
      return HttpResponse.json({ trip: toscane }, { status: 201 });
    }),
    http.patch('/api/routd/bureau/trips/11', async ({ request }) => {
      await record(request);
      return HttpResponse.json({ trip: { ...toscane, status: 'geboekt' } });
    }),
    http.post('/api/routd/bureau/trips/11/invite', async ({ request }) => {
      await record(request);
      return HttpResponse.json({ delivery: 'email' });
    }),
    http.post('/api/routd/bureau/clients', async ({ request }) => {
      await record(request);
      return HttpResponse.json({ client: carla, delivery: 'email' }, { status: 201 });
    }),
    http.put('/api/routd/bureau', async ({ request }) => {
      await record(request);
      return HttpResponse.json({ agency, role, mailConfigured });
    }),
    http.get('/api/routd/bureau/clients/7/shares', () =>
      HttpResponse.json({
        shares: [
          {
            id: 3,
            agencyId: 1,
            agencyName: 'Reisbureau Zon',
            kind: 'entry',
            targetId: 5,
            title: 'Lucca',
            sharedAt: '2027-05-18T10:00:00Z',
          },
        ],
      })
    ),
    http.get('/api/routd/bureau/shares/3', () =>
      HttpResponse.json({
        share: {
          id: 3,
          agencyId: 1,
          agencyName: 'Reisbureau Zon',
          kind: 'entry',
          targetId: 5,
          title: 'Lucca',
          sharedAt: '2027-05-18T10:00:00Z',
        },
        trip: null,
        journal: {
          title: 'Carla onderweg',
          entries: [
            {
              id: 5,
              date: '2027-05-18',
              time: null,
              title: 'Lucca',
              story: 'Fietsen over de stadsmuur.',
              location: 'Lucca',
              photos: [{ id: 9, caption: 'De muur' }],
            },
          ],
        },
      })
    )
  );
}

beforeEach(() => {
  sent = {};
  resetAllStores();
  seedStore(useAuthStore, { isAuthenticated: true, user: buildUser({ username: 'dora' }) });
  // Only the date is fixed, before every trip here; timers stay real.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-01-02T10:00:00'));
});

afterEach(() => {
  vi.useRealTimers();
});

const open = (path: string) => render(<BureauPage />, { initialEntries: [path] });

describe('BureauPage', () => {
  it('FE-ROUTD-BUREAU-001: shows the agency and its trips, and marks one booked', async () => {
    bureau();
    const user = userEvent.setup();
    open('/bureau/reizen');

    expect(await screen.findByRole('heading', { name: 'Reizen' })).toBeInTheDocument();
    expect(screen.getByText('Reisbureau Zon')).toBeInTheDocument();
    expect(screen.getByText('Toscane & Cinque Terre')).toBeInTheDocument();
    expect(screen.getByText('De reiziger ziet deze reis nog niet.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Markeer als geboekt/ }));
    await waitFor(() => expect(sent['PATCH /api/routd/bureau/trips/11']).toEqual({ status: 'geboekt' }));
    await user.click(screen.getByRole('button', { name: /Reiziger uitnodigen/ }));
    await waitFor(() => expect(sent).toHaveProperty('POST /api/routd/bureau/trips/11/invite'));
  });

  it('FE-ROUTD-BUREAU-002: makes a new trip for a client', async () => {
    bureau();
    const user = userEvent.setup();
    open('/bureau/reizen');
    await user.click(await screen.findByRole('button', { name: /Nieuwe reis/ }));

    const dialog = within(document.body);
    await user.type(dialog.getByLabelText('Titel'), 'IJsland');
    await user.selectOptions(dialog.getByLabelText('Reiziger'), '7');
    await user.type(dialog.getByLabelText('Vertrek'), '2027-08-01');
    await user.type(dialog.getByLabelText('Terugkomst'), '2027-08-08');
    await user.click(dialog.getByRole('button', { name: 'Reis aanmaken' }));

    await waitFor(() =>
      expect(sent['POST /api/routd/bureau/trips']).toEqual({
        title: 'IJsland',
        startDate: '2027-08-01',
        endDate: '2027-08-08',
        clientId: 7,
      })
    );
  });

  it('FE-ROUTD-BUREAU-003: invites a traveller and shows what they share', async () => {
    bureau();
    const user = userEvent.setup();
    open('/bureau/reizigers');

    expect(await screen.findByText('Nog niet ingelogd')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Reiziger uitnodigen/ }));
    await user.type(screen.getByLabelText('Naam'), 'Piet Post');
    await user.type(screen.getByLabelText('E-mailadres'), 'piet@voorbeeld.nl');
    await user.click(screen.getByRole('button', { name: 'Toevoegen en uitnodigen' }));
    await waitFor(() =>
      expect(sent['POST /api/routd/bureau/clients']).toEqual({
        name: 'Piet Post',
        email: 'piet@voorbeeld.nl',
        note: null,
      })
    );

    await user.click(screen.getByRole('button', { name: /Gedeeld met ons/ }));
    await user.click(await screen.findByRole('button', { name: /Lucca/ }));
    expect(await screen.findByText('Fietsen over de stadsmuur.')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'De muur' })).toHaveAttribute(
      'src',
      '/api/routd/bureau/shares/3/photos/9/thumbnail'
    );
  });

  it('FE-ROUTD-BUREAU-004: the owner saves the house style', async () => {
    bureau({ mailConfigured: false });
    const user = userEvent.setup();
    open('/bureau/instellingen');

    expect(await screen.findByText(/E-mail is nog niet ingesteld/)).toBeInTheDocument();
    await user.type(screen.getByLabelText('Contactpersoon'), 'Dora');
    await user.click(screen.getByRole('button', { name: 'Huisstijl opslaan' }));
    await waitFor(() =>
      expect(sent['PUT /api/routd/bureau']).toMatchObject({
        name: 'Reisbureau Zon',
        contactName: 'Dora',
        emergencyPhone: '06-12345678',
      })
    );
  });

  it('FE-ROUTD-BUREAU-005: an adviser who is not the owner only reads the house style', async () => {
    bureau({ role: 'advisor' });
    open('/bureau/instellingen');

    expect(await screen.findByText('Alleen de eigenaar van het bureau kan dit wijzigen.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Huisstijl opslaan' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Contactpersoon')).toBeDisabled();
  });

  it('FE-ROUTD-BUREAU-007: the overview greets the adviser and leads to the filtered trips', async () => {
    bureau();
    const user = userEvent.setup();
    open('/bureau');

    expect(await screen.findByRole('heading', { level: 1, name: 'Goedemorgen, dora' })).toBeInTheDocument();
    expect(screen.getByText('Zaterdag 2 januari')).toBeInTheDocument();
    expect(screen.getByText('Niemand is nu onderweg.')).toBeInTheDocument();
    const upcoming = screen.getByRole('region', { name: 'Eerstvolgende vertrekken' });
    expect(within(upcoming).getByText('Carla de Vries')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Geboekt/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Reizen' })).toBeInTheDocument();
    expect(await screen.findByText('Geen reizen gevonden.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Geboekt' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('FE-ROUTD-BUREAU-008: a link can search the trips or open the new trip dialog', async () => {
    bureau();
    const searched = open('/bureau/reizen?zoek=ijsland');
    expect(await screen.findByText('Geen reizen gevonden.')).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Zoek op reis of reiziger' })).toHaveValue('ijsland');
    searched.unmount();

    open('/bureau/reizen?create=1');
    expect(await screen.findByRole('button', { name: 'Reis aanmaken' })).toBeInTheDocument();
  });

  it('FE-ROUTD-BUREAU-006: tells somebody who advises no agency', async () => {
    server.use(
      http.get('/api/routd/bureau', () => HttpResponse.json({ error: 'Reisbureau niet gevonden.' }, { status: 404 })),
      http.get('/api/routd/bureau/clients', () => HttpResponse.json({ error: 'x' }, { status: 404 })),
      http.get('/api/routd/bureau/trips', () => HttpResponse.json({ error: 'x' }, { status: 404 }))
    );
    render(<BureauPage />);
    expect(await screen.findByText(/Dit scherm is voor reisadviseurs/)).toBeInTheDocument();
  });
});
