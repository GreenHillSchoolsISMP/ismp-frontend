import { cleanup, configure, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../api/client';
import type { IssuanceDto, IssueRow } from '../../api/issuance';
import { UserContext, type UserContextValue } from '../../context/UserContext';
import { installApiMock } from '../../test/apiMock';
import IssuanceReturns from './IssuanceReturns';
import { buildIssuanceCsv } from './issuanceFormat';

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 20_000 });

const row = (id: number, extra: Partial<IssueRow> = {}): IssueRow => ({
  id,
  issue_code: `ISS-${String(id).padStart(4, '0')}`,
  resource_id: 3,
  resource: 'Projector',
  code: 'AST-003',
  quantity: 2,
  holder: 'Grace Nakato',
  holder_department: 'Science',
  campus_id: 1,
  campus: 'Kibuli',
  department_id: 1,
  department: 'ICT',
  issued_at: '2026-12-01T08:00:00Z',
  starts_at: '2026-12-01T08:00:00Z',
  due_at: '2026-12-05T08:00:00Z',
  status: 'in_use',
  source: 'direct',
  ticket_number: '',
  request_title: '',
  request_ready: false,
  returned_at: null,
  condition: '',
  over_capacity: false,
  override_reason: '',
  notes: '',
  ...extra,
});

let current: IssuanceDto;

function install() {
  installApiMock();
  const base = vi.mocked(apiClient.get).getMockImplementation()!;
  vi.mocked(apiClient.get).mockImplementation((async (url: string, config?: unknown) => {
    if (url === '/issuance/') return { data: JSON.parse(JSON.stringify(current)) };
    if (url === '/resources/') {
      return {
        data: {
          summary: {},
          scope: { role: 'Campus Action Officer', can_create: true },
          results: [
            { id: 3, code: 'AST-003', name: 'Projector', campus: 'Kibuli', available: 4, is_bookable: false, is_active: true },
            { id: 9, code: 'AST-009', name: 'Hall', campus: 'Kibuli', available: 1, is_bookable: true, is_active: true },
          ],
        },
      };
    }
    return base(url, config as never);
  }) as never);
}

function renderPage(role = 'Campus Action Officer') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <UserContext.Provider value={{ profile: { role } } as unknown as UserContextValue}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/issuance']}>
          <Routes>
            <Route path="/issuance" element={<IssuanceReturns />} />
            <Route path="/officer" element={<p>Queue page</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </UserContext.Provider>
  );
}

const issuanceCalls = () =>
  vi
    .mocked(apiClient.get)
    .mock.calls.filter(([url]) => url === '/issuance/')
    .map(([, config]) => (config as { params?: Record<string, string> }).params ?? {});

beforeEach(() => {
  current = {
    summary: { out: 2, units_out: 5, due_today: 1, overdue: 1, reserved: 1 },
    scope: { role: 'Campus Action Officer', can_issue: true, can_override: false },
    results: [
      row(1),
      row(2, { status: 'overdue', quantity: 3, holder: 'Peter Kato', resource: 'Extension cable', code: 'AST-004' }),
      row(3, {
        status: 'reserved',
        source: 'request',
        ticket_number: 'REQ-20261205-0001',
        request_ready: true,
        issued_at: null,
        resource: 'Speaker',
      }),
      row(4, { status: 'reserved', source: 'request', ticket_number: 'REQ-20261205-0002', request_ready: false, resource: 'Mic' }),
    ],
  };
  install();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Issuance & returns', () => {
  it('shows the numbers the server worked out', async () => {
    renderPage();
    await screen.findByTestId('issue-1');

    expect(screen.getByTestId('iss-stat-out')).toHaveTextContent('5');
    expect(screen.getByTestId('iss-stat-today')).toHaveTextContent('1');
    expect(screen.getByTestId('iss-stat-overdue')).toHaveTextContent('1');
    expect(screen.getByTestId('iss-stat-reserved')).toHaveTextContent('1');
  });

  it('lists each line with who has it and its state', async () => {
    renderPage();
    const first = await screen.findByTestId('issue-1');

    expect(first).toHaveTextContent('ISS-0001');
    expect(first).toHaveTextContent('Projector');
    expect(first).toHaveTextContent('Grace Nakato');
    expect(first).toHaveTextContent('In use');
    expect(screen.getByTestId('issue-2')).toHaveTextContent('Overdue');
  });

  it('asks the server for the filters chosen', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByTestId('issue-1');

    await user.selectOptions(screen.getByLabelText('Status'), 'overdue');
    await waitFor(() => expect(issuanceCalls().at(-1)).toMatchObject({ status: 'overdue' }));
    await user.click(screen.getByLabelText('Show returned'));
    await waitFor(() => expect(issuanceCalls().at(-1)).toMatchObject({ include_returned: 'true' }));
  });

  it('confirms the return of a direct issue only after the checks and a condition', async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: row(1, { status: 'returned' }) } as never);
    renderPage();
    await user.click(await screen.findByTestId('return-1'));
    const dialog = await screen.findByRole('dialog');

    await user.click(within(dialog).getByRole('button', { name: /confirm return/i }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/condition/i);
    expect(post).not.toHaveBeenCalled();

    await user.click(within(dialog).getByLabelText('Good'));
    await user.click(within(dialog).getByRole('button', { name: /confirm return/i }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/tick every check/i);

    for (const box of within(dialog).getAllByRole('checkbox')) await user.click(box);
    await user.click(within(dialog).getByRole('button', { name: /confirm return/i }));

    await waitFor(() => expect(post).toHaveBeenCalledWith('/issuance/1/return/', { condition: 'good', note: '' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Return confirmed for ISS-0001: 2 × Projector back in good condition.');
  });

  it('needs a note for a damaged item, and no checklist for a lost one', async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: row(1, { status: 'returned' }) } as never);
    renderPage();
    await user.click(await screen.findByTestId('return-1'));
    const dialog = await screen.findByRole('dialog');

    await user.click(within(dialog).getByLabelText('Lost'));
    for (const box of within(dialog).getAllByRole('checkbox')) expect(box).toBeDisabled();
    await user.click(within(dialog).getByRole('button', { name: /confirm return/i }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/what is wrong/i);

    await user.type(within(dialog).getByLabelText(/what happened/i), 'Left on the bus');
    await user.click(within(dialog).getByRole('button', { name: /confirm return/i }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/issuance/1/return/', { condition: 'lost', note: 'Left on the bus' })
    );
  });

  it('takes a request line back with the request\'s own completion', async () => {
    const user = userEvent.setup();
    current.results = [row(5, { source: 'request', ticket_number: 'REQ-20261205-0003', request_ready: true })];
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: {} } as never);
    renderPage();
    await user.click(await screen.findByTestId('return-5'));
    const dialog = await screen.findByRole('dialog');

    await user.click(within(dialog).getByLabelText('Lost'));
    await user.type(within(dialog).getByLabelText(/what happened/i), 'Never came back');
    await user.click(within(dialog).getByRole('button', { name: /confirm return/i }));

    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(String(post.mock.calls[0][0])).toContain('REQ-20261205-0003');
    expect(post.mock.calls[0][1]).toMatchObject({ action: 'complete', condition: 'lost', summary: 'Never came back' });
  });

  it('hands over a reserved request line, and says to accept one nobody has', async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: {} } as never);
    renderPage();
    await user.click(await screen.findByTestId('handover-3'));

    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0][1]).toEqual({ action: 'provide' });
    expect(await screen.findByRole('status')).toHaveTextContent('Handed over 2 × Speaker for REQ-20261205-0001.');
    expect(screen.getByTestId('issue-4')).toHaveTextContent('Accept REQ-20261205-0002 first');
    expect(screen.queryByTestId('handover-4')).not.toBeInTheDocument();
  });

  it('records an issue of stock, offering only what is lent by the piece', async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: row(8) } as never);
    renderPage();
    await user.click(await screen.findByRole('button', { name: /record issue/i }));
    const dialog = await screen.findByRole('dialog');

    const select = await within(dialog).findByLabelText('Item');
    await waitFor(() => expect((select as HTMLSelectElement).options.length).toBeGreaterThan(1));
    expect(within(dialog).queryByRole('option', { name: /Hall/ })).not.toBeInTheDocument();
    await user.selectOptions(select, '3');
    await user.clear(within(dialog).getByLabelText('Quantity'));
    await user.type(within(dialog).getByLabelText('Quantity'), '2');
    await user.type(within(dialog).getByLabelText('Issued to'), 'Grace Nakato');
    await user.click(within(dialog).getByRole('button', { name: /^record issue/i }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe('/issuance/');
    expect(post.mock.calls[0][1]).toMatchObject({ resource: 3, quantity: 2, holder_name: 'Grace Nakato', due_at: null });
    expect(await screen.findByRole('status')).toHaveTextContent('Issued 2 × Projector to Grace Nakato.');
  });

  it('says how many are free when there is not enough, and lets a head go ahead with a reason', async () => {
    const user = userEvent.setup();
    const post = vi
      .spyOn(apiClient, 'post')
      .mockRejectedValueOnce(
        Object.assign(new Error('short'), {
          isAxiosError: true,
          response: {
            status: 409,
            data: {
              detail: 'Only 1 of 4 Projector are free for that time, and 2 are being issued.',
              capacity: { resource: 'Projector', asked: 2, free: 1, usable: 4, held: 3, can_override: true },
            },
          },
        })
      )
      .mockResolvedValue({ data: row(8) } as never);
    renderPage('Department Head');
    await user.click(await screen.findByRole('button', { name: /record issue/i }));
    const dialog = await screen.findByRole('dialog');
    const select = await within(dialog).findByLabelText('Item');
    await waitFor(() => expect((select as HTMLSelectElement).options.length).toBeGreaterThan(1));
    await user.selectOptions(select, '3');
    await user.clear(within(dialog).getByLabelText('Quantity'));
    await user.type(within(dialog).getByLabelText('Quantity'), '2');
    await user.type(within(dialog).getByLabelText('Issued to'), 'Grace Nakato');
    await user.click(within(dialog).getByRole('button', { name: /^record issue/i }));

    expect(await within(dialog).findByTestId('issue-short')).toHaveTextContent(/Only 1 of 4/);
    await user.type(within(dialog).getByLabelText(/why more than is free/i), 'The head asked.');
    await user.click(within(dialog).getByRole('button', { name: /issue over the stock/i }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][1]).toMatchObject({ override_reason: 'The head asked.' });
  });

  it('blocks an officer from issuing more than is free', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'post').mockRejectedValue(
      Object.assign(new Error('short'), {
        isAxiosError: true,
        response: {
          status: 409,
          data: { detail: 'Only 1 free.', capacity: { resource: 'Projector', asked: 2, free: 1, usable: 4, held: 3, can_override: false } },
        },
      })
    );
    renderPage();
    await user.click(await screen.findByRole('button', { name: /record issue/i }));
    const dialog = await screen.findByRole('dialog');
    const select = await within(dialog).findByLabelText('Item');
    await waitFor(() => expect((select as HTMLSelectElement).options.length).toBeGreaterThan(1));
    await user.selectOptions(select, '3');
    await user.type(within(dialog).getByLabelText('Issued to'), 'Grace');
    await user.click(within(dialog).getByRole('button', { name: /^record issue/i }));

    expect(await within(dialog).findByTestId('issue-short')).toHaveTextContent(/ask a department head/i);
    expect(within(dialog).getByRole('button', { name: /issue over the stock/i })).toBeDisabled();
  });

  it('hides the record button from someone who cannot issue', async () => {
    current.scope.can_issue = false;
    renderPage();
    await screen.findByTestId('issue-1');

    expect(screen.queryByRole('button', { name: /record issue/i })).not.toBeInTheDocument();
  });

  it('says so when nothing is out, and when the register will not load', async () => {
    current.results = [];
    renderPage();
    expect(await screen.findByText('Nothing is out on loan.')).toBeInTheDocument();
    cleanup();

    vi.mocked(apiClient.get).mockImplementation((async (url: string) => {
      if (url === '/issuance/') throw Object.assign(new Error('boom'), { isAxiosError: true, response: { status: 500, data: {} } });
      return { data: {} };
    }) as never);
    renderPage();
    expect(await screen.findByText(/couldn.t load the register/i)).toBeInTheDocument();
  });

  it('writes the register as a CSV', () => {
    const csv = buildIssuanceCsv([row(1), row(2, { status: 'returned', returned_at: '2026-12-04T08:00:00Z', condition: 'damaged' })]);
    const lines = csv.split('\r\n');

    expect(lines[0]).toContain('Issue');
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain('ISS-0001');
    expect(lines[2]).toContain('Damaged');
  });
});

describe('Issuance & returns — the summary cards', () => {
  it('keeps its four numbers in the shared two-per-row grid', async () => {
    renderPage();
    await screen.findByTestId('iss-stat-out');

    const grids = document.querySelectorAll('.stat-grid');
    expect(grids).toHaveLength(1);
    expect(
      Array.from(grids[0].querySelectorAll('.stat-tile')).map((tile) =>
        tile.getAttribute('data-testid')
      )
    ).toEqual(['iss-stat-out', 'iss-stat-today', 'iss-stat-overdue', 'iss-stat-reserved']);
  });
});
