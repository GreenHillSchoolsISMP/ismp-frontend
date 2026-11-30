import { cleanup, configure, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../api/client';
import type {
  KindCounts,
  OfficerTicketsDto,
  TeamWorkloadDto,
  WorkloadOfficer,
  WorkloadTicket,
} from '../../api/teamWorkload';
import { UserContext, type UserContextValue } from '../../context/UserContext';
import { installApiMock } from '../../test/apiMock';
import TeamWorkload from './TeamWorkload';

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 20_000 });

const counts = (incidents: number, service_requests: number): KindCounts => ({
  incidents,
  service_requests,
  total: incidents + service_requests,
});

function officer(id: number, name: string, extra: Partial<WorkloadOfficer> = {}): WorkloadOfficer {
  return {
    id,
    name,
    email: `${name.split(' ')[0].toLowerCase()}@greenhill.test`,
    campus_id: 1,
    campus: 'Kibuli',
    department_id: 1,
    department: 'ICT',
    is_available: true,
    ticket_cap: null,
    at_cap: false,
    last_login_at: null,
    open: counts(0, 0),
    awaiting_acceptance: counts(0, 0),
    overdue: counts(0, 0),
    completed: counts(0, 0),
    avg_resolution_hours: { incidents: null, service_requests: null, overall: null },
    ...extra,
  };
}

const OLIVIA = officer(11, 'Olivia Officer', {
  ticket_cap: 6,
  open: counts(3, 2),
  awaiting_acceptance: counts(1, 1),
  overdue: counts(1, 0),
  completed: counts(4, 6),
  avg_resolution_hours: { incidents: 24, service_requests: 35, overall: 30.5 },
});
const BEN = officer(12, 'Ben Away', {
  campus: 'Entebbe',
  department: 'Facilities',
  is_available: false,
  open: counts(0, 1),
  completed: counts(2, 0),
  avg_resolution_hours: { incidents: 3, service_requests: null, overall: 3 },
});
const CARA = officer(13, 'Cara Capped', {
  ticket_cap: 4,
  at_cap: true,
  open: counts(4, 0),
});

function dataset(officers: WorkloadOfficer[], extra: Partial<TeamWorkloadDto> = {}): TeamWorkloadDto {
  const sum = (pick: (o: WorkloadOfficer) => KindCounts): KindCounts => {
    const incidents = officers.reduce((n, o) => n + pick(o).incidents, 0);
    const service_requests = officers.reduce((n, o) => n + pick(o).service_requests, 0);
    return counts(incidents, service_requests);
  };
  return {
    period: '30',
    generated_at: new Date('2026-11-30T10:30:00Z').toISOString(),
    scope: { role: 'Administrator', department_id: null, department: null },
    summary: {
      officers: officers.length,
      available: officers.filter((o) => o.is_available).length,
      at_cap: officers.filter((o) => o.at_cap).length,
      open: sum((o) => o.open),
      awaiting_acceptance: sum((o) => o.awaiting_acceptance),
      overdue: sum((o) => o.overdue),
      completed: sum((o) => o.completed),
      unassigned: counts(2, 3),
    },
    officers,
    ...extra,
  };
}

function ticket(number: string, kind: 'incident' | 'service', extra: Partial<WorkloadTicket> = {}): WorkloadTicket {
  return {
    ticket_number: number,
    kind,
    title: `Title of ${number}`,
    status: 'OPEN',
    state_label: 'Open',
    priority: kind === 'incident' ? 'P2' : null,
    campus: 'Kibuli',
    department: 'ICT',
    created_at: '2026-11-20T08:00:00Z',
    due_at: '2026-12-05T08:00:00Z',
    accepted: true,
    overdue: false,
    resolved_at: null,
    ...extra,
  };
}

let current: TeamWorkloadDto;
let tickets: (params: Record<string, string>) => OfficerTicketsDto;
let failWorkload = false;

function install() {
  installApiMock();
  const base = vi.mocked(apiClient.get).getMockImplementation()!;
  vi.mocked(apiClient.get).mockImplementation((async (
    url: string,
    config?: { params?: Record<string, string> }
  ) => {
    if (url === '/team-workload/') {
      if (failWorkload) {
        throw Object.assign(new Error('boom'), {
          isAxiosError: true,
          response: { status: 500, data: { detail: 'boom' } },
        });
      }
      return { data: current };
    }
    if (/^\/team-workload\/officers\/\d+\/tickets\/$/.test(url)) {
      return { data: tickets(config?.params ?? {}) };
    }
    return base(url, config as never);
  }) as never);
}

function userWith(role: string): UserContextValue {
  return { profile: { role } } as unknown as UserContextValue;
}

function renderPage(role?: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const page = (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/team-workload']}>
        <Routes>
          <Route path="/team-workload" element={<TeamWorkload />} />
          <Route path="/admin" element={<p>Admin dashboard page</p>} />
          <Route path="/dashboard" element={<p>Department dashboard page</p>} />
          <Route path="/staff" element={<p>Staff page</p>} />
          <Route path="/officer/tickets/:id" element={<p>A ticket page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
  return render(role ? <UserContext.Provider value={userWith(role)}>{page}</UserContext.Provider> : page);
}

/** The parameters of the workload requests made so far, newest last. */
const workloadCalls = () =>
  vi
    .mocked(apiClient.get)
    .mock.calls.filter(([url]) => url === '/team-workload/')
    .map(([, config]) => (config as { params?: Record<string, string> }).params ?? {});

const rowOf = (name: string) =>
  screen.getByRole('button', { name: `View the tickets of ${name}` }).closest('tr') as HTMLElement;
const rowNames = () =>
  within(screen.getByRole('table')).getAllByRole('button', { name: /^View the tickets of/ })
    .map((b) => b.textContent);

beforeEach(() => {
  failWorkload = false;
  current = dataset([OLIVIA, BEN, CARA]);
  tickets = () => ({
    officer: { id: 11, name: 'Olivia Officer', campus: 'Kibuli', department: 'ICT' },
    state: 'open',
    counts: counts(1, 1),
    truncated: false,
    results: [ticket('INC-1', 'incident', { overdue: true }), ticket('REQ-1', 'service', { accepted: false })],
  });
  install();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Team workload — the summary and the table', () => {
  it('shows every officer with incidents and requests kept apart', async () => {
    renderPage();

    expect(await screen.findByText('Olivia Officer')).toBeInTheDocument();
    expect(screen.getByText('Ben Away')).toBeInTheDocument();
    expect(screen.getByText('Cara Capped')).toBeInTheDocument();

    const olivia = within(rowOf('Olivia Officer'));
    expect(olivia.getByText('3 incidents · 2 requests')).toBeInTheDocument();
    expect(olivia.getByText('1 incident · 1 request')).toBeInTheDocument(); // waiting
    expect(olivia.getByText('4 incidents · 6 requests')).toBeInTheDocument(); // completed
    expect(olivia.getByText('30.5 h')).toBeInTheDocument(); // average time to resolve
  });

  it('shows the totals in cards across the top', async () => {
    renderPage();
    await screen.findByText('Olivia Officer');

    const cards = within(screen.getByRole('list', { name: 'Summary' }));
    const card = (label: RegExp) => cards.getByText(label).closest('li') as HTMLElement;

    expect(within(card(/^Officers$/)).getByText('3')).toBeInTheDocument();
    expect(within(card(/^Officers$/)).getByText(/2 available · 1 at their limit/)).toBeInTheDocument();
    expect(within(card(/^Open tickets$/)).getByText('10')).toBeInTheDocument();
    expect(within(card(/^Open tickets$/)).getByText('7 incidents · 3 requests')).toBeInTheDocument();
    expect(within(card(/^Not assigned yet$/)).getByText('5')).toBeInTheDocument();
    expect(within(card(/^Not assigned yet$/)).getByText('2 incidents · 3 requests')).toBeInTheDocument();
    expect(card(/^Overdue$/)).toHaveClass('is-danger');
  });

  it('shows availability, the limit, and a bar for how full the desk is', async () => {
    renderPage();
    await screen.findByText('Olivia Officer');

    expect(within(rowOf('Olivia Officer')).getByText('Available')).toBeInTheDocument();
    expect(within(rowOf('Olivia Officer')).getByRole('img', { name: '5 of 6 tickets' })).toBeInTheDocument();
    expect(within(rowOf('Olivia Officer')).getByText('Limit 6')).toBeInTheDocument();
    expect(within(rowOf('Ben Away')).getByText('Unavailable')).toBeInTheDocument();
    expect(within(rowOf('Ben Away')).getByRole('img', { name: '1 open tickets' })).toBeInTheDocument();
    expect(within(rowOf('Cara Capped')).getByText('At their limit')).toBeInTheDocument();
  });

  it('puts the busiest desk first, and can sort by any column', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Olivia Officer');

    expect(rowNames()).toEqual(['Olivia Officer', 'Cara Capped', 'Ben Away']);

    await user.click(screen.getByRole('button', { name: 'Sort by Officer' }));
    expect(rowNames()).toEqual(['Ben Away', 'Cara Capped', 'Olivia Officer']);
    expect(screen.getByRole('columnheader', { name: /Officer/ })).toHaveAttribute('aria-sort', 'ascending');

    await user.click(screen.getByRole('button', { name: 'Sort by Officer' }));
    expect(rowNames()).toEqual(['Olivia Officer', 'Cara Capped', 'Ben Away']);

    await user.click(screen.getByRole('button', { name: 'Sort by Completed' }));
    expect(rowNames()[0]).toBe('Olivia Officer');
    // An officer with nothing completed in the period is last.
    expect(rowNames()[2]).toBe('Cara Capped');
  });

  it('can show only incidents, or only service requests', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Olivia Officer');

    await user.selectOptions(screen.getByLabelText('Tickets shown'), 'incidents');

    const olivia = within(rowOf('Olivia Officer'));
    expect(olivia.queryByText(/incidents ·/)).not.toBeInTheDocument();
    expect(olivia.getByText('3')).toBeInTheDocument(); // open incidents
    expect(olivia.getByText('4')).toBeInTheDocument(); // completed incidents
    expect(olivia.getByText('24 h')).toBeInTheDocument(); // incidents only
    const cards = within(screen.getByRole('list', { name: 'Summary' }));
    expect(within(cards.getByText(/^Open tickets$/).closest('li') as HTMLElement).getByText('7')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Tickets shown'), 'service_requests');
    expect(within(rowOf('Olivia Officer')).getByText('35 h')).toBeInTheDocument();
  });

  it('explains what the numbers mean and that it is not a ranking', async () => {
    renderPage();
    await screen.findByText('Olivia Officer');

    expect(screen.getByText(/not a ranking of people/i)).toBeInTheDocument();
  });
});

describe('Team workload — filters', () => {
  it('asks the server for what each filter narrows to', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Olivia Officer');
    expect(workloadCalls()[0]).toEqual({ period: '30' });

    await user.selectOptions(screen.getByLabelText('Availability'), 'false');
    await waitFor(() => expect(workloadCalls().at(-1)).toEqual({ period: '30', available: 'false' }));

    await user.selectOptions(screen.getByLabelText('Completed in'), '7');
    await waitFor(() => expect(workloadCalls().at(-1)).toEqual({ period: '7', available: 'false' }));

    await user.selectOptions(screen.getByLabelText('Campus'), '2');
    await waitFor(() => expect(workloadCalls().at(-1)).toMatchObject({ campus: '2' }));

    await user.selectOptions(screen.getByLabelText('Department'), '1');
    await waitFor(() => expect(workloadCalls().at(-1)).toMatchObject({ department: '1' }));
  });

  it('waits for a pause in typing before it searches', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Olivia Officer');
    const before = workloadCalls().length;

    await user.type(screen.getByLabelText('Search officers'), 'oli');

    await waitFor(() => expect(workloadCalls().at(-1)).toMatchObject({ search: 'oli' }));
    // One request for the whole word, not one for each key.
    expect(workloadCalls().length).toBe(before + 1);
  });

  it('says so when nobody matches', async () => {
    current = dataset([]);
    renderPage();

    expect(await screen.findByText('No officers match these filters.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /export csv/i })).toBeDisabled();
  });
});

describe('Team workload — who it is for', () => {
  it('lets an administrator filter by department', async () => {
    renderPage('Administrator');
    await screen.findByText('Olivia Officer');

    expect(screen.getByLabelText('Department')).toBeInTheDocument();
    expect(screen.getByText(/on every campus and department/i)).toBeInTheDocument();
  });

  it('shows a department head only their department, with no department filter', async () => {
    current = dataset([OLIVIA], {
      scope: { role: 'Department Head', department_id: 1, department: 'ICT' },
    });
    renderPage('Department Head');

    expect(await screen.findByText('Olivia Officer')).toBeInTheDocument();
    expect(screen.getByText(/the officers of ICT, on every campus/i)).toBeInTheDocument();
    expect(screen.queryByLabelText('Department')).not.toBeInTheDocument();
  });

  it('takes an administrator back to the admin dashboard, and a head to the dashboard', async () => {
    const user = userEvent.setup();
    const { unmount } = renderPage('Administrator');
    await screen.findByText('Olivia Officer');
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(await screen.findByText('Admin dashboard page')).toBeInTheDocument();
    unmount();

    renderPage('Department Head');
    await screen.findByText('Olivia Officer');
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(await screen.findByText('Department dashboard page')).toBeInTheDocument();
  });

  it('keeps the Back button below the banner and compact', async () => {
    const { container } = renderPage('Administrator');
    await screen.findByText('Olivia Officer');

    const banner = container.querySelector('header') as HTMLElement;
    expect(within(banner).queryByRole('button', { name: /back/i })).not.toBeInTheDocument();
    expect(banner.nextElementSibling).toBe(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('button', { name: 'Back' })).toHaveClass('page-back');
  });
});

describe('Team workload — loading and failing', () => {
  it('says it is loading, then shows the page', async () => {
    renderPage();

    expect(screen.getByText('Loading team workload…')).toBeInTheDocument();
    expect(await screen.findByText('Olivia Officer')).toBeInTheDocument();
  });

  it('offers another try when it cannot load', async () => {
    failWorkload = true;
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(/couldn't load the team workload/i);

    failWorkload = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Olivia Officer')).toBeInTheDocument();
  });

  it('refreshes on request', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Olivia Officer');
    const before = workloadCalls().length;

    await user.click(screen.getByRole('button', { name: /refresh/i }));

    await waitFor(() => expect(workloadCalls().length).toBe(before + 1));
  });
});

describe('Team workload — an officer\'s tickets', () => {
  async function openOlivia(user: ReturnType<typeof userEvent.setup>) {
    await screen.findByText('Olivia Officer');
    await user.click(screen.getByRole('button', { name: 'View the tickets of Olivia Officer' }));
    return screen.findByRole('dialog');
  }

  const ticketCalls = () =>
    vi.mocked(apiClient.get).mock.calls.filter(([url]) => /\/tickets\/$/.test(String(url)));

  it('lists what is on their desk, each with a link to its page', async () => {
    const user = userEvent.setup();
    renderPage();
    const dialog = await openOlivia(user);

    expect(within(dialog).getByRole('heading', { name: 'Olivia Officer' })).toBeInTheDocument();
    expect(within(dialog).getByText('Kibuli · ICT')).toBeInTheDocument();
    expect(await within(dialog).findByRole('link', { name: 'INC-1' })).toHaveAttribute(
      'href',
      '/officer/tickets/INC-1'
    );
    expect(within(dialog).getByRole('link', { name: 'REQ-1' })).toBeInTheDocument();
    expect(within(dialog).getByText('Overdue')).toBeInTheDocument();
    expect(within(dialog).getByText('Not accepted yet')).toBeInTheDocument();
    expect(within(dialog).getByText('1 incident · 1 service request')).toBeInTheDocument();
    expect(ticketCalls().at(-1)![0]).toBe('/team-workload/officers/11/tickets/');
    expect(ticketCalls().at(-1)![1]).toMatchObject({ params: { state: 'open', kind: 'all', period: '30' } });
  });

  it('can switch to what they completed, and to one kind of ticket', async () => {
    const user = userEvent.setup();
    renderPage();
    const dialog = await openOlivia(user);
    await within(dialog).findByRole('link', { name: 'INC-1' });

    await user.click(within(dialog).getByRole('tab', { name: /completed · last 30 days/i }));
    await waitFor(() =>
      expect(ticketCalls().at(-1)![1]).toMatchObject({ params: { state: 'completed' } })
    );

    await user.selectOptions(within(dialog).getByLabelText('Kind of ticket'), 'service');
    await waitFor(() =>
      expect(ticketCalls().at(-1)![1]).toMatchObject({ params: { state: 'completed', kind: 'service' } })
    );
  });

  it('opens on the kind the page was looking at', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Olivia Officer');
    await user.selectOptions(screen.getByLabelText('Tickets shown'), 'incidents');
    await user.click(screen.getByRole('button', { name: 'View the tickets of Olivia Officer' }));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).getByLabelText('Kind of ticket')).toHaveValue('incident');
  });

  it('follows the period chosen on the page', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Olivia Officer');
    await user.selectOptions(screen.getByLabelText('Completed in'), '90');
    await user.click(screen.getByRole('button', { name: 'View the tickets of Olivia Officer' }));
    const dialog = await screen.findByRole('dialog');

    expect(
      within(dialog).getByRole('tab', { name: /completed · last 90 days/i })
    ).toBeInTheDocument();
  });

  it('says when nothing is on the desk, and when the list was cut', async () => {
    tickets = () => ({
      officer: { id: 11, name: 'Olivia Officer', campus: 'Kibuli', department: 'ICT' },
      state: 'open',
      counts: counts(0, 0),
      truncated: false,
      results: [],
    });
    const user = userEvent.setup();
    const { unmount } = renderPage();
    const dialog = await openOlivia(user);
    expect(await within(dialog).findByText('Nothing is on this desk right now.')).toBeInTheDocument();
    unmount();

    tickets = () => ({
      officer: { id: 11, name: 'Olivia Officer', campus: 'Kibuli', department: 'ICT' },
      state: 'open',
      counts: counts(300, 0),
      truncated: true,
      results: [ticket('INC-1', 'incident')],
    });
    renderPage();
    const longDialog = await openOlivia(user);
    expect(await within(longDialog).findByText(/only the first 1 are shown/i)).toBeInTheDocument();
  });

  it('can be closed', async () => {
    const user = userEvent.setup();
    renderPage();
    const dialog = await openOlivia(user);

    // The dialog has an X and a Close button; both put it away.
    const closers = within(dialog).getAllByRole('button', { name: 'Close' });
    expect(closers).toHaveLength(2);
    await user.click(closers[closers.length - 1]);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('Team workload — export', () => {
  it('saves what is on screen as a CSV file, safe to open in a spreadsheet', async () => {
    current = dataset([OLIVIA, officer(14, '=HYPERLINK("x")', { open: counts(1, 0) })]);
    const user = userEvent.setup();
    let blob: Blob | undefined;
    const create = vi.fn((made: Blob) => {
      blob = made;
      return 'blob:team';
    });
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    renderPage();
    await screen.findByText('Olivia Officer');
    await user.click(screen.getByRole('button', { name: /export csv/i }));

    expect(click).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledTimes(1);
    const text = await blob!.text();
    const lines = text.split('\r\n');
    expect(lines[0]).toBe('Team workload,Last 30 days');
    expect(lines[1]).toContain('Open incidents');
    // The same order as the screen: the busiest first.
    expect(lines[2].startsWith('Olivia Officer,olivia@greenhill.test,Kibuli,ICT,Yes,6,3,2,5')).toBe(true);
    // A name a spreadsheet would run as a formula is kept as plain text.
    expect(lines[3].startsWith('"\'=HYPERLINK(""x"")"')).toBe(true);
  });
});

