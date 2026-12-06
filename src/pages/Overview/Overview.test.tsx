import { cleanup, configure, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../api/client';
import type { OverviewDto } from '../../api/overview';
import { UserContext, type UserContextValue } from '../../context/UserContext';
import { installApiMock } from '../../test/apiMock';
import Overview from './Overview';

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 20_000 });

const week = Array.from({ length: 7 }, (_, index) => ({
  date: `2026-11-${String(25 + index).padStart(2, '0')}`,
  label: ['Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue'][index],
  received: index,
  completed: index > 2 ? 1 : 0,
}));

const FULL: OverviewDto = {
  scope: {
    role: 'Campus Action Officer',
    department_id: 1,
    department: 'ICT',
    campus_id: 2,
    campus: 'Kibuli',
    can_pick_department: false,
    can_pick_campus: false,
  },
  cards: {
    awaiting: { count: 4, soon: 2 },
    work_orders: { open: 5, due_by_tomorrow: 2, overdue: 1 },
    utilisation: { percent: 72, allocated: 18, total: 25 },
    returns: { due: 3, overdue: 1, due_today: 2 },
  },
  activity: { days: 7, points: week },
  mix: {
    total: 8,
    items: [
      { label: 'Furniture & fittings', count: 4, percent: 50 },
      { label: 'Maintenance', count: 2, percent: 25 },
      { label: 'Other', count: 2, percent: 25 },
    ],
  },
  attention: [
    {
      ticket_number: 'REQ-20261201-0014',
      title: 'Laptop for a session',
      category: 'Borrow IT equipment',
      requested_by: 'Sarah Namutebi',
      requester_department: 'Science',
      department: 'ICT',
      campus: 'Kibuli',
      created_at: '2026-12-01T09:14:00Z',
      required_by: '2026-12-02T08:00:00Z',
      needed: 'soon',
      stage: 'pending',
    },
    {
      ticket_number: 'REQ-20261201-0015',
      title: 'Lab for a class',
      category: 'Book a computer lab',
      requested_by: 'David Kato',
      requester_department: '',
      department: 'ICT',
      campus: 'Kibuli',
      created_at: '2026-12-01T10:00:00Z',
      required_by: null,
      needed: 'none',
      stage: 'pending',
    },
  ],
  bookings: [
    { id: 11, title: 'Science practical', resource: 'Computer Lab 1', campus: 'Kibuli', starts_at: '2026-12-02T09:00:00Z', ends_at: '2026-12-02T11:00:00Z' },
  ],
  alerts: [
    { kind: 'overdue_return', label: 'Overdue return · Projector', detail: 'ISS-0001 · Kibuli', link: '/issuance' },
    { kind: 'capacity', label: 'Capacity watch · Laptops', detail: 'Only 2 available across registered units', link: '/resources/7' },
  ],
  badges: { service_requests: 4, work_orders: 5 },
};

const EMPTY: OverviewDto = {
  ...FULL,
  cards: {
    awaiting: { count: 0, soon: 0 },
    work_orders: { open: 0, due_by_tomorrow: 0, overdue: 0 },
    utilisation: { percent: null, allocated: 0, total: 0 },
    returns: { due: 0, overdue: 0, due_today: 0 },
  },
  mix: { total: 0, items: [] },
  attention: [],
  bookings: [],
  alerts: [],
};

let current: OverviewDto;
let failing = false;

function install() {
  installApiMock();
  const base = vi.mocked(apiClient.get).getMockImplementation()!;
  vi.mocked(apiClient.get).mockImplementation((async (url: string, config?: unknown) => {
    if (url === '/overview/') {
      if (failing) throw Object.assign(new Error('boom'), { isAxiosError: true, response: { status: 500, data: {} } });
      return { data: JSON.parse(JSON.stringify(current)) };
    }
    return base(url, config as never);
  }) as never);
}

function Where() {
  const location = useLocation();
  return <p data-testid="where">{location.pathname}</p>;
}

function renderPage(role = 'Campus Action Officer') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <UserContext.Provider value={{ profile: { role, fullName: 'Belinda Irakoze' } } as unknown as UserContextValue}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/facilities-overview']}>
          <Routes>
            <Route path="/facilities-overview" element={<Overview />} />
            <Route path="*" element={<Where />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </UserContext.Provider>
  );
}

const calls = () =>
  vi
    .mocked(apiClient.get)
    .mock.calls.filter(([url]) => url === '/overview/')
    .map(([, config]) => (config as { params?: Record<string, string> }).params ?? {});

beforeEach(() => {
  failing = false;
  current = FULL;
  install();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Overview — the numbers', () => {
  it('greets the person and says whose position it shows', async () => {
    renderPage();

    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(/^Good (morning|afternoon|evening), Belinda$/);
    expect(await screen.findByText("Today's position for ICT · Kibuli.")).toBeInTheDocument();
  });

  it('shows the four cards with what sits behind each number', async () => {
    renderPage();

    const awaiting = await screen.findByTestId('ov-stat-awaiting');
    await waitFor(() => expect(awaiting).toHaveTextContent('4'));
    expect(awaiting).toHaveTextContent('2 needed within 2 days');
    expect(screen.getByTestId('ov-stat-orders')).toHaveTextContent('5');
    expect(screen.getByTestId('ov-stat-orders')).toHaveTextContent('2 due by tomorrow · 1 overdue');
    expect(screen.getByTestId('ov-stat-utilisation')).toHaveTextContent('72%');
    expect(screen.getByTestId('ov-stat-utilisation')).toHaveTextContent('18 of 25 units in use');
    expect(screen.getByTestId('ov-stat-returns')).toHaveTextContent('3');
    expect(screen.getByTestId('ov-stat-returns')).toHaveTextContent('1 overdue · 2 due today');
  });

  it('says so when a department has nothing registered, instead of showing zero', async () => {
    current = EMPTY;
    renderPage();

    const utilisation = await screen.findByTestId('ov-stat-utilisation');
    await waitFor(() => expect(utilisation).toHaveTextContent('—'));
    expect(utilisation).toHaveTextContent('No resources registered yet');
  });

  it('takes you to the page behind a card', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByTestId('ov-stat-returns'));

    expect(await screen.findByTestId('where')).toHaveTextContent('/issuance');
  });
});

describe('Overview — the lists', () => {
  it('lists the requests waiting, with how soon each is needed', async () => {
    renderPage();
    const first = await screen.findByTestId('attention-REQ-20261201-0014');

    expect(first).toHaveTextContent('Laptop for a session');
    expect(first).toHaveTextContent('Sarah Namutebi');
    expect(first).toHaveTextContent('Science');
    expect(first).toHaveTextContent('Soon');
    expect(screen.getByTestId('attention-REQ-20261201-0015')).toHaveTextContent('No date given');
    expect(within(first).getByRole('link', { name: 'REQ-20261201-0014' })).toHaveAttribute(
      'href',
      '/officer/tickets/REQ-20261201-0014'
    );
  });

  it('says when no request is waiting', async () => {
    current = EMPTY;
    renderPage();

    expect(await screen.findByText('No requests are waiting for a decision.')).toBeInTheDocument();
  });

  it('shows the request mix as percentages of the month', async () => {
    renderPage();

    await waitFor(() => expect(screen.getByTestId('mix-total')).toHaveTextContent('8'));
    expect(screen.getByText('Furniture & fittings')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
  });

  it('says when there were no requests this month', async () => {
    current = EMPTY;
    renderPage();

    expect(await screen.findByText('No service requests this month yet.')).toBeInTheDocument();
  });

  it('lists the next bookings with the date, the venue and the hours', async () => {
    renderPage();
    const booking = await screen.findByTestId('booking-11');

    expect(booking).toHaveTextContent('Science practical · Computer Lab 1');
    expect(booking).toHaveTextContent('Kibuli');
  });

  it('says when nothing is booked', async () => {
    current = EMPTY;
    renderPage();

    expect(await screen.findByText('No upcoming bookings.')).toBeInTheDocument();
  });

  it('lists the alerts, counts them, and links each to where it can be dealt with', async () => {
    renderPage();

    const link = await screen.findByRole('link', { name: /overdue return · projector/i });
    expect(link).toHaveAttribute('href', '/issuance');
    expect(screen.getByRole('link', { name: /capacity watch · laptops/i })).toHaveAttribute('href', '/resources/7');
    expect(screen.getByText(/2 alerts/)).toBeInTheDocument();
  });

  it('says when nothing is wrong', async () => {
    current = EMPTY;
    renderPage();

    expect(await screen.findByText('Nothing needs attention right now.')).toBeInTheDocument();
  });

  it('describes the chart in words for someone who cannot see it', async () => {
    renderPage();

    expect(
      await screen.findByRole('img', { name: 'Service requests over the last 7 days: 21 received and 4 completed.' })
    ).toBeInTheDocument();
  });
});

describe('Overview — who may pick what', () => {
  it('lets an officer see their own department only, with no pickers', async () => {
    renderPage();
    await screen.findByTestId('attention-REQ-20261201-0014');

    expect(screen.queryByLabelText('Department')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Campus')).not.toBeInTheDocument();
  });

  it('lets a head pick a campus but not a department', async () => {
    current = { ...FULL, scope: { ...FULL.scope, role: 'Department Head', campus: null, can_pick_campus: true } };
    renderPage('Department Head');

    expect(await screen.findByLabelText('Campus')).toBeInTheDocument();
    expect(screen.queryByLabelText('Department')).not.toBeInTheDocument();
  });

  it('lets an administrator pick a department and a campus, and asks the server for them', async () => {
    const user = userEvent.setup();
    current = {
      ...FULL,
      scope: { ...FULL.scope, role: 'Administrator', department: null, campus: null, can_pick_department: true, can_pick_campus: true },
    };
    renderPage('Administrator');
    const department = (await screen.findByLabelText('Department')) as HTMLSelectElement;
    await waitFor(() => expect(department.options.length).toBeGreaterThan(1));

    await user.selectOptions(department, department.options[1].value);

    await waitFor(() => expect(calls().at(-1)).toMatchObject({ department: department.options[1].value }));
    expect(department.value).toBe(department.options[1].value);
  });

  it('asks for a month when the period is changed', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.selectOptions(await screen.findByLabelText('Activity period'), '30');

    await waitFor(() => expect(calls().at(-1)).toMatchObject({ days: '30' }));
  });

  it('shows the reports link to those who can open reports, and hides it from an officer', async () => {
    current = { ...FULL, scope: { ...FULL.scope, role: 'Department Head' } };
    renderPage('Department Head');
    expect(await screen.findByRole('link', { name: /view reports/i })).toHaveAttribute('href', '/facilities-reports');
    cleanup();

    current = FULL;
    renderPage('Campus Action Officer');
    await screen.findByTestId('attention-REQ-20261201-0014');
    expect(screen.queryByRole('link', { name: /view reports/i })).not.toBeInTheDocument();
  });

  it('takes you to the work orders page to create one', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: /create work order/i }));

    expect(await screen.findByTestId('where')).toHaveTextContent('/work-orders');
  });
});

describe('Overview — when the server cannot answer', () => {
  it('says so, and offers to try again', async () => {
    failing = true;
    renderPage();

    expect(await screen.findByText(/couldn.t load the overview/i)).toBeInTheDocument();
    failing = false;
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByTestId('attention-REQ-20261201-0014')).toBeInTheDocument();
  });
});

describe('Overview — the summary cards', () => {
  it('keeps its four numbers in the shared two-per-row grid', async () => {
    renderPage();
    await screen.findByTestId('ov-stat-awaiting');

    const grids = document.querySelectorAll('.stat-grid');
    expect(grids).toHaveLength(1);
    expect(grids[0]).toHaveClass('op-summary');
    expect(
      Array.from(grids[0].querySelectorAll('.stat-tile')).map((tile) =>
        tile.getAttribute('data-testid')
      )
    ).toEqual([
      'ov-stat-awaiting',
      'ov-stat-orders',
      'ov-stat-utilisation',
      'ov-stat-returns',
    ]);
  });
});
