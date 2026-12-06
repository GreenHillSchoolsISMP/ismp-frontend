import { cleanup, configure, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../api/client';
import type { WorkOrder, WorkOrderBoard } from '../../api/workOrders';
import { UserContext, type UserContextValue } from '../../context/UserContext';
import { installApiMock } from '../../test/apiMock';
import WorkOrders from './WorkOrders';
import { buildWorkOrdersCsv } from './workOrderFormat';

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 20_000 });

const order = (id: number, title: string, extra: Partial<WorkOrder> = {}): WorkOrder => ({
  id,
  code: `WO-${String(id).padStart(4, '0')}`,
  title,
  description: '',
  department_id: 1,
  department: 'Facilities Management',
  campus_id: 1,
  campus: 'Kibuli',
  location: 'Primary Block',
  priority: 'NORMAL',
  priority_label: 'Normal',
  status: 'OPEN',
  status_label: 'Open',
  assignee_id: null,
  assignee: '',
  due_date: '2026-12-20',
  overdue: false,
  ticket_number: '',
  created_at: '2026-12-01T08:00:00Z',
  created_by: 'Olive Officer',
  started_at: null,
  completed_at: null,
  completed_by: '',
  completion_note: '',
  ...extra,
});

let current: WorkOrderBoard;

function install() {
  installApiMock();
  const base = vi.mocked(apiClient.get).getMockImplementation()!;
  vi.mocked(apiClient.get).mockImplementation((async (url: string, config?: unknown) => {
    if (url === '/work-orders/') return { data: JSON.parse(JSON.stringify(current)) };
    if (url === '/work-orders/assignees/') {
      return {
        data: {
          results: [
            { id: 11, name: 'James Mugisha', role: 'Campus Action Officer' },
            { id: 12, name: 'Peter Kato', role: 'Campus Action Officer' },
          ],
        },
      };
    }
    const detail = /^\/work-orders\/(\d+)\/$/.exec(url);
    if (detail) {
      if (failHistory) throw Object.assign(new Error('boom'), { isAxiosError: true, response: { status: 500, data: {} } });
      const found = current.results.find((item) => item.id === Number(detail[1]))!;
      return { data: { ...found, history } };
    }
    return base(url, config as never);
  }) as never);
}

let failHistory = false;
let history: unknown[] = [];

function renderPage(role = 'Campus Action Officer') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <UserContext.Provider
      value={{ profile: { role, department: 'Facilities Management', campus: 'Kibuli' } } as unknown as UserContextValue}
    >
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/work-orders']}>
          <Routes>
            <Route path="/work-orders" element={<WorkOrders />} />
            <Route path="/officer" element={<p>Queue page</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </UserContext.Provider>
  );
}

/** Pick the first real choice of a select once the catalogue has loaded. */
async function chooseFirst(dialog: HTMLElement, label: string) {
  const select = within(dialog).getByLabelText(label) as HTMLSelectElement;
  await waitFor(() => expect(select.options.length).toBeGreaterThan(1));
  await userEvent.selectOptions(select, select.options[1].value);
}

const boardCalls = () =>
  vi
    .mocked(apiClient.get)
    .mock.calls.filter(([url]) => url === '/work-orders/')
    .map(([, config]) => (config as { params?: Record<string, string> }).params ?? {});

beforeEach(() => {
  failHistory = false;
  history = [
    { id: 2, kind: 'STARTED', label: 'Work started', note: 'Started by Peter Kato.', actor: 'Peter Kato', created_at: '2026-12-02T09:00:00Z' },
    { id: 1, kind: 'CREATED', label: 'Created', note: '', actor: 'Olive Officer', created_at: '2026-12-01T08:00:00Z' },
  ];
  current = {
    summary: { open: 2, in_progress: 1, completed: 1, urgent: 1, overdue: 1 },
    scope: { role: 'Campus Action Officer', can_create: true },
    results: [
      order(1, 'Replace corridor lighting', { priority: 'URGENT', priority_label: 'Urgent', overdue: true, due_date: '2026-11-20' }),
      order(2, 'Repair washroom drainage'),
      order(3, 'Service the projector', { status: 'IN_PROGRESS', status_label: 'In progress', assignee: 'Peter Kato', assignee_id: 12 }),
      order(4, 'Paint the fence', {
        status: 'COMPLETED',
        status_label: 'Completed',
        completed_at: '2026-12-02T08:00:00Z',
        completion_note: 'Two coats applied.',
      }),
    ],
  };
  install();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Work orders — the board', () => {
  it('puts each work order in the column for its status', async () => {
    renderPage();
    await screen.findByTestId('order-1');

    expect(within(screen.getByTestId('column-OPEN')).getByTestId('order-1')).toBeInTheDocument();
    expect(within(screen.getByTestId('column-OPEN')).getByTestId('order-2')).toBeInTheDocument();
    expect(within(screen.getByTestId('column-IN_PROGRESS')).getByTestId('order-3')).toBeInTheDocument();
    expect(within(screen.getByTestId('column-COMPLETED')).getByTestId('order-4')).toHaveTextContent('Two coats applied.');
  });

  it('shows the numbers the server worked out', async () => {
    renderPage();
    await screen.findByTestId('order-1');

    expect(screen.getByTestId('wo-stat-open')).toHaveTextContent('2');
    expect(screen.getByTestId('wo-stat-progress')).toHaveTextContent('1');
    expect(screen.getByTestId('wo-stat-urgent')).toHaveTextContent('1');
    expect(screen.getByTestId('wo-stat-done')).toHaveTextContent('1');
    expect(screen.getByText(/1 overdue/)).toBeInTheDocument();
  });

  it('marks an overdue card and names who has the work', async () => {
    renderPage();
    const late = await screen.findByTestId('order-1');

    expect(late).toHaveTextContent('Overdue');
    expect(late).toHaveTextContent('Not assigned yet');
    expect(screen.getByTestId('order-3')).toHaveTextContent('Assigned to Peter Kato');
  });

  it('offers Start on open work, Mark complete on work in progress, and nothing on finished work', async () => {
    renderPage();
    await screen.findByTestId('order-1');

    expect(screen.getByTestId('start-1')).toBeInTheDocument();
    expect(screen.getByTestId('complete-3')).toBeInTheDocument();
    expect(screen.queryByTestId('start-4')).not.toBeInTheDocument();
    expect(screen.queryByTestId('complete-4')).not.toBeInTheDocument();
  });

  it('asks the server for the filters chosen', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByTestId('order-1');

    await user.selectOptions(screen.getByLabelText('Priority'), 'HIGH');
    await waitFor(() => expect(boardCalls().at(-1)).toMatchObject({ priority: 'HIGH' }));
    await user.click(screen.getByLabelText('Assigned to me'));
    await waitFor(() => expect(boardCalls().at(-1)).toMatchObject({ mine: 'true' }));
  });

  it('starts work, taking it on when nobody has it', async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: order(1, 'Replace corridor lighting', { status: 'IN_PROGRESS' }) } as never);
    renderPage();
    await user.click(await screen.findByTestId('start-1'));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).getByText(/take the work on yourself/i)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Start work' }));

    await waitFor(() => expect(post).toHaveBeenCalledWith('/work-orders/1/start/', {}));
  });

  it('starts work for someone chosen from the department', async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: order(1, 'x', { status: 'IN_PROGRESS' }) } as never);
    renderPage();
    await user.click(await screen.findByTestId('start-1'));
    const dialog = await screen.findByRole('dialog');

    const select = within(dialog).getByLabelText('Assign to');
    await waitFor(() => expect(within(dialog).getByRole('option', { name: 'James Mugisha' })).toBeInTheDocument());
    await user.selectOptions(select, '11');
    await user.click(within(dialog).getByRole('button', { name: 'Start work' }));

    await waitFor(() => expect(post).toHaveBeenCalledWith('/work-orders/1/start/', { assigned_to: 11 }));
  });

  it('will not mark work complete without saying what was done', async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: order(3, 'x', { status: 'COMPLETED' }) } as never);
    renderPage();
    await user.click(await screen.findByTestId('complete-3'));
    const dialog = await screen.findByRole('dialog');

    await user.type(within(dialog).getByLabelText('What was done'), 'done');
    await user.click(within(dialog).getByRole('button', { name: 'Mark complete' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/at least 10 characters/i);
    expect(post).not.toHaveBeenCalled();

    await user.type(within(dialog).getByLabelText('What was done'), ' - replaced the lamp and tested it');
    await user.click(within(dialog).getByRole('button', { name: 'Mark complete' }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/work-orders/3/complete/', { note: 'done - replaced the lamp and tested it' })
    );
  });

  it('raises a work order for a department and campus', async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: order(9, 'Fix the gate') } as never);
    renderPage('Administrator');
    await user.click(await screen.findByRole('button', { name: /new work order/i }));
    const dialog = await screen.findByRole('dialog');

    await user.click(within(dialog).getByRole('button', { name: /create work order/i }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/say what the work is/i);

    await user.type(within(dialog).getByLabelText('Title'), 'Fix the gate');
    await user.selectOptions(within(dialog).getByLabelText('Priority'), 'HIGH');
    await chooseFirst(dialog, 'Department');
    await chooseFirst(dialog, 'Campus');
    await user.click(within(dialog).getByRole('button', { name: /create work order/i }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe('/work-orders/');
    expect(post.mock.calls[0][1]).toMatchObject({ title: 'Fix the gate', priority: 'HIGH', due_date: null });
  });

  it('shows what the server refused', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'post').mockRejectedValue(
      Object.assign(new Error('no'), {
        isAxiosError: true,
        response: { status: 400, data: { due_date: ['Choose a due date from today on.'] } },
      })
    );
    renderPage('Administrator');
    await user.click(await screen.findByRole('button', { name: /new work order/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Title'), 'Fix the gate');
    await chooseFirst(dialog, 'Department');
    await chooseFirst(dialog, 'Campus');
    await user.click(within(dialog).getByRole('button', { name: /create work order/i }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Choose a due date from today on.');
  });

  it('hides the new button from someone who cannot raise one', async () => {
    current.scope.can_create = false;
    renderPage();
    await screen.findByTestId('order-1');

    expect(screen.queryByRole('button', { name: /new work order/i })).not.toBeInTheDocument();
  });

  it('says so when a column is empty, and when the board will not load', async () => {
    current.results = [order(2, 'Repair washroom drainage')];
    renderPage();
    await screen.findByTestId('order-2');
    expect(within(screen.getByTestId('column-COMPLETED')).getByText('Nothing finished lately.')).toBeInTheDocument();
    cleanup();

    vi.mocked(apiClient.get).mockImplementation((async (url: string) => {
      if (url === '/work-orders/') throw Object.assign(new Error('boom'), { isAxiosError: true, response: { status: 500, data: {} } });
      return { data: {} };
    }) as never);
    renderPage();
    expect(await screen.findByText(/couldn.t load the work orders/i)).toBeInTheDocument();
  });

  it('writes the board as a CSV', () => {
    const csv = buildWorkOrdersCsv(current.results);
    const lines = csv.split('\r\n');

    expect(lines[0]).toContain('Work order');
    expect(lines).toHaveLength(5);
    expect(lines[1]).toContain('WO-0001');
    expect(lines[4]).toContain('Two coats applied.');
  });
});

describe('Work orders — details, history and editing', () => {
  it('opens a work order from its title, with what has happened to it', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByTestId('open-3'));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).getByText(/WO-0003 · Service the projector/)).toBeInTheDocument();
    expect(within(dialog).getByText('Peter Kato', { selector: 'dd' })).toBeInTheDocument();
    const entries = await within(dialog).findAllByRole('listitem');
    expect(entries[0]).toHaveTextContent('Work started');
    expect(entries[0]).toHaveTextContent('Started by Peter Kato.');
    expect(entries[1]).toHaveTextContent('Created');
  });

  it('says when the history cannot be loaded, and still shows the work order', async () => {
    const user = userEvent.setup();
    failHistory = true;
    renderPage();
    await user.click(await screen.findByTestId('open-3'));
    const dialog = await screen.findByRole('dialog');

    expect(await within(dialog).findByText(/couldn.t load the history/i)).toBeInTheDocument();
    expect(within(dialog).getByText('Peter Kato', { selector: 'dd' })).toBeInTheDocument();
  });

  it('offers Edit on unfinished work and not on finished work', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByTestId('open-4'));
    const finished = await screen.findByRole('dialog');
    expect(within(finished).queryByTestId('edit-order')).not.toBeInTheDocument();
    await user.click(within(finished).getAllByRole('button', { name: 'Close' }).at(-1)!);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await user.click(screen.getByTestId('open-2'));
    expect(within(await screen.findByRole('dialog')).getByTestId('edit-order')).toBeInTheDocument();
  });

  it('edits the details and sends only what the form holds', async () => {
    const user = userEvent.setup();
    const patch = vi.spyOn(apiClient, 'patch').mockResolvedValue({ data: order(2, 'Repair washroom drainage') } as never);
    renderPage();
    await user.click(await screen.findByTestId('open-2'));
    await user.click(await screen.findByTestId('edit-order'));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).getByLabelText('Title')).toHaveValue('Repair washroom drainage');
    await user.clear(within(dialog).getByLabelText('Location (optional)'));
    await user.type(within(dialog).getByLabelText('Location (optional)'), 'Boys dormitory');
    await user.selectOptions(within(dialog).getByLabelText('Priority'), 'URGENT');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
    expect(patch.mock.calls[0][0]).toBe('/work-orders/2/');
    expect(patch.mock.calls[0][1]).toMatchObject({
      title: 'Repair washroom drainage',
      location: 'Boys dormitory',
      priority: 'URGENT',
      due_date: '2026-12-20',
      assigned_to: null,
      assignee_name: '',
    });
    expect(await screen.findByRole('status')).toHaveTextContent('WO-0002 was updated.');
  });

  it('keeps the current assignee unless another is chosen, and clears the date when emptied', async () => {
    const user = userEvent.setup();
    const patch = vi.spyOn(apiClient, 'patch').mockResolvedValue({ data: order(3, 'x') } as never);
    renderPage();
    await user.click(await screen.findByTestId('open-3'));
    await user.click(await screen.findByTestId('edit-order'));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(within(dialog).getByRole('option', { name: 'James Mugisha' })).toBeInTheDocument());

    expect(within(dialog).getByLabelText('Assign to')).toHaveValue('12');
    await user.clear(within(dialog).getByLabelText('Due date (optional)'));
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
    expect(patch.mock.calls[0][1]).toMatchObject({ assigned_to: 12, due_date: null });
  });

  it('needs a title and a name for someone typed in, and shows what the server refuses', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'patch').mockRejectedValue(
      Object.assign(new Error('no'), {
        isAxiosError: true,
        response: { status: 400, data: { due_date: ['Choose a due date from today on.'] } },
      })
    );
    renderPage();
    await user.click(await screen.findByTestId('open-2'));
    await user.click(await screen.findByTestId('edit-order'));
    const dialog = await screen.findByRole('dialog');

    await user.clear(within(dialog).getByLabelText('Title'));
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Say what the work is.');

    await user.type(within(dialog).getByLabelText('Title'), 'Repair drains');
    await user.selectOptions(within(dialog).getByLabelText('Assign to'), 'other');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Type the name of who will do it.');

    await user.type(within(dialog).getByLabelText('Their name'), 'Contractor Joe');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    expect(await within(dialog).findByText('Choose a due date from today on.')).toBeInTheDocument();
  });
});

describe('Work orders — the summary cards', () => {
  it('keeps its four numbers in the shared two-per-row grid', async () => {
    renderPage();
    await screen.findByTestId('wo-stat-open');

    const grids = document.querySelectorAll('.stat-grid');
    expect(grids).toHaveLength(1);
    expect(grids[0]).toHaveClass('op-summary');
    expect(
      Array.from(grids[0].querySelectorAll('.stat-tile')).map((tile) =>
        tile.getAttribute('data-testid')
      )
    ).toEqual(['wo-stat-open', 'wo-stat-progress', 'wo-stat-urgent', 'wo-stat-done']);
  });
});
