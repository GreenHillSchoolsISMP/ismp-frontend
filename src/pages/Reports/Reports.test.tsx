import { cleanup, configure, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../api/client';
import type { OperationsReportDto } from '../../api/operationsReport';
import { UserContext, type UserContextValue } from '../../context/UserContext';
import { installApiMock } from '../../test/apiMock';
import Reports from './Reports';

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 20_000 });

const FULL: OperationsReportDto = {
  scope: {
    role: 'Department Supervisor',
    department_id: 1,
    department: 'ICT',
    campus_id: 2,
    campus: 'Kibuli',
    can_pick_department: false,
    can_pick_campus: false,
  },
  period: {
    month: '2026-11',
    label: 'November 2026',
    is_current: true,
    options: [
      { value: '2026-11', label: 'November 2026' },
      { value: '2026-10', label: 'October 2026' },
    ],
  },
  cards: {
    received: 86,
    fulfilment: { rate: 91, on_time: 20, due: 22 },
    response: { average_hours: 4.2, answered: 80 },
    utilisation: { percent: 68 },
  },
  volume: {
    year: 2026,
    months: [
      { month: '2026-09', label: 'Sep', count: 64, selected: false },
      { month: '2026-10', label: 'Oct', count: 72, selected: false },
      { month: '2026-11', label: 'Nov', count: 86, selected: true },
    ],
  },
  campuses: [
    { campus: 'Kibuli', count: 58, percent: 67 },
    { campus: 'Buwaate', count: 1, percent: 33 },
  ],
  categories: [
    { category: 'Furniture & fittings', requests: 26, fulfilled: 24, rate: 92 },
    { category: 'Other services', requests: 5, fulfilled: 4, rate: 80 },
  ],
  controls: [
    { key: 'overdue_work_orders', label: 'Overdue work orders', count: 2, tone: 'red', link: '/work-orders' },
    { key: 'awaiting_approval', label: 'Requests awaiting approval', count: 12, tone: 'amber', link: '/officer/service-requests' },
  ],
};

const EMPTY: OperationsReportDto = {
  ...FULL,
  cards: {
    received: 0,
    fulfilment: { rate: null, on_time: 0, due: 0 },
    response: { average_hours: null, answered: 0 },
    utilisation: { percent: null },
  },
  campuses: [],
  categories: [],
  controls: FULL.controls.map((row) => ({ ...row, count: 0 })),
};

let current: OperationsReportDto;
let failing = false;

function install() {
  installApiMock();
  const base = vi.mocked(apiClient.get).getMockImplementation()!;
  vi.mocked(apiClient.get).mockImplementation((async (url: string, config?: unknown) => {
    if (url === '/reports/operations/') {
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

function renderPage(role = 'Department Supervisor') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <UserContext.Provider value={{ profile: { role } } as unknown as UserContextValue}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/facilities-reports']}>
          <Routes>
            <Route path="/facilities-reports" element={<Reports />} />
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
    .mock.calls.filter(([url]) => url === '/reports/operations/')
    .map(([, config]) => (config as { params?: Record<string, string> }).params ?? {});

let created: Blob[];

beforeEach(() => {
  failing = false;
  current = FULL;
  created = [];
  install();
  URL.createObjectURL = vi.fn((blob: Blob) => {
    created.push(blob);
    return 'blob:report';
  }) as never;
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Reports & analytics — the numbers', () => {
  it('shows the four headline numbers for the month', async () => {
    renderPage();

    const received = await screen.findByTestId('rp-stat-received');
    await waitFor(() => expect(received).toHaveTextContent('86'));
    expect(received).toHaveTextContent('November 2026 · all categories');
    expect(screen.getByTestId('rp-stat-fulfilment')).toHaveTextContent('91%');
    expect(screen.getByTestId('rp-stat-fulfilment')).toHaveTextContent('20 of 22 on time');
    expect(screen.getByTestId('rp-stat-response')).toHaveTextContent('4.2 hrs');
    expect(screen.getByTestId('rp-stat-utilisation')).toHaveTextContent('68%');
  });

  it('shows a dash, and says why, when there is nothing to judge', async () => {
    current = EMPTY;
    renderPage();

    const fulfilment = await screen.findByTestId('rp-stat-fulfilment');
    await waitFor(() => expect(fulfilment).toHaveTextContent('—'));
    expect(fulfilment).toHaveTextContent('Nothing has reached its needed-by date');
    expect(screen.getByTestId('rp-stat-response')).toHaveTextContent('—');
    expect(screen.getByTestId('rp-stat-utilisation')).toHaveTextContent('—');
  });

  it('draws a bar for each month with its count, and marks the one shown', async () => {
    renderPage();
    const bars = await screen.findByTestId('volume-bars');

    await waitFor(() => expect(within(bars).getAllByRole('listitem')).toHaveLength(3));
    const [sep, , nov] = within(bars).getAllByRole('listitem');
    expect(sep).toHaveTextContent('64');
    expect(sep).toHaveTextContent('Sep');
    expect(nov).toHaveTextContent('86');
    expect(nov).toHaveClass('is-selected');
    expect(sep).not.toHaveClass('is-selected');
  });

  it('splits the month by campus, with counts and shares', async () => {
    renderPage();

    expect(await screen.findByText('58 requests · 67%')).toBeInTheDocument();
    expect(screen.getByText('1 request · 33%')).toBeInTheDocument();
  });

  it('lists how each category did', async () => {
    renderPage();
    const row = await screen.findByTestId('category-Furniture & fittings');

    expect(row).toHaveTextContent('26');
    expect(row).toHaveTextContent('24');
    expect(row).toHaveTextContent('92%');
    expect(screen.getByTestId('category-Other services')).toHaveTextContent('80%');
  });

  it('says so when there were no requests', async () => {
    current = EMPTY;
    renderPage();

    expect(await screen.findAllByText('No requests were made this month.')).toHaveLength(2);
  });

  it('lists what needs attention, each linked to where it is handled', async () => {
    renderPage();

    const link = await screen.findByRole('link', { name: 'Overdue work orders' });
    expect(link).toHaveAttribute('href', '/work-orders');
    expect(screen.getByTestId('control-overdue_work_orders')).toHaveTextContent('2');
    expect(screen.getByRole('link', { name: 'Requests awaiting approval' })).toHaveAttribute(
      'href',
      '/officer/service-requests'
    );
    expect(screen.getByTestId('control-awaiting_approval')).toHaveTextContent('12');
  });

  it('prints what the words mean, so no number is left to guesswork', async () => {
    renderPage();
    const note = await screen.findByLabelText('What the numbers mean');

    expect(within(note).getByText('Fulfilment rate')).toBeInTheDocument();
    expect(within(note).getByText('Declined')).toBeInTheDocument();
    expect(within(note).getByText('Utilisation')).toBeInTheDocument();
  });
});

describe('Reports & analytics — choosing what to see', () => {
  it('offers the months the server allows, and asks for the one picked', async () => {
    const user = userEvent.setup();
    renderPage();
    const month = (await screen.findByLabelText('Report month')) as HTMLSelectElement;
    await waitFor(() => expect(month.options).toHaveLength(2));

    await user.selectOptions(month, '2026-10');

    await waitFor(() => expect(calls().at(-1)).toMatchObject({ month: '2026-10' }));
  });

  it('gives a supervisor no pickers: their campus and department are fixed', async () => {
    renderPage();
    await screen.findByTestId('rp-stat-received');

    expect(screen.queryByLabelText('Department')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Campus')).not.toBeInTheDocument();
  });

  it('lets a head pick a campus but not a department', async () => {
    current = { ...FULL, scope: { ...FULL.scope, role: 'Department Head', campus: null, can_pick_campus: true } };
    renderPage('Department Head');

    expect(await screen.findByLabelText('Campus')).toBeInTheDocument();
    expect(screen.queryByLabelText('Department')).not.toBeInTheDocument();
  });

  it('lets an administrator pick a department, and asks the server for it', async () => {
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
  });
});

describe('Reports & analytics — exporting', () => {
  it('offers a CSV and a PDF', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: /export report/i }));

    expect(screen.getByRole('menuitem', { name: /download csv/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /save as pdf/i })).toBeInTheDocument();
  });

  it('downloads the numbers on the page as a CSV file', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: /export report/i }));
    await user.click(screen.getByRole('menuitem', { name: /download csv/i }));

    expect(created).toHaveLength(1);
    const text = await created[0].text();
    expect(text).toContain('Requests received,86');
    expect(text).toContain('Kibuli,58,67');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('opens the print dialog for a PDF', async () => {
    const user = userEvent.setup();
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    renderPage();
    await user.click(await screen.findByRole('button', { name: /export report/i }));
    await user.click(screen.getByRole('menuitem', { name: /save as pdf/i }));

    expect(print).toHaveBeenCalledTimes(1);
  });

  it('closes the menu with Escape', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: /export report/i }));
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});

describe('Reports & analytics — when the server cannot answer', () => {
  it('says so, and offers to try again', async () => {
    failing = true;
    renderPage();

    expect(await screen.findByText(/couldn.t load the report/i)).toBeInTheDocument();
    failing = false;
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    await waitFor(() => expect(screen.getByTestId('rp-stat-received')).toHaveTextContent('86'));
  });
});

describe('Reports & analytics — the summary cards', () => {
  it('keeps its four numbers in the shared two-per-row grid', async () => {
    renderPage();
    await screen.findByTestId('rp-stat-received');

    const grids = document.querySelectorAll('.stat-grid');
    expect(grids).toHaveLength(1);
    expect(grids[0]).toHaveClass('op-summary');
    expect(
      Array.from(grids[0].querySelectorAll('.stat-tile')).map((tile) =>
        tile.getAttribute('data-testid')
      )
    ).toEqual([
      'rp-stat-received',
      'rp-stat-fulfilment',
      'rp-stat-response',
      'rp-stat-utilisation',
    ]);
  });
});
