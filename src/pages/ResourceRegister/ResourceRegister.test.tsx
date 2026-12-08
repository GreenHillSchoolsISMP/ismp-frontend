import { cleanup, configure, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../api/client';
import type { ResourceDetail as ResourceDetailDto, ResourceListDto, ResourceRow } from '../../api/resources';
import { UserContext, type UserContextValue } from '../../context/UserContext';
import { installApiMock } from '../../test/apiMock';
import ResourceRegister from './ResourceRegister';
import ResourceDetail from './ResourceDetail';
import { buildRegisterCsv, resourceStatus, utilisationText } from './resourceFormat';

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 20_000 });

const row = (id: number, name: string, extra: Partial<ResourceRow> = {}): ResourceRow => ({
  id,
  code: `AST-${String(id).padStart(3, '0')}`,
  name,
  resource_type: 'FURNITURE',
  type_label: 'Furniture',
  department_id: 1,
  department: 'Facilities Management',
  campus_id: 1,
  campus: 'Kibuli',
  is_bookable: false,
  custodian_id: null,
  custodian: '',
  storage_location: 'Main store',
  notes: '',
  buffer_before_minutes: null,
  buffer_after_minutes: null,
  effective_buffer_before: 0,
  effective_buffer_after: 0,
  total: 420,
  under_repair: 0,
  allocated: 286,
  pending: 24,
  available: 134,
  net_available: 110,
  utilisation_percent: 68,
  utilisation_label: 'Good',
  is_active: true,
  retired_at: null,
  retired_reason: '',
  created_at: '2026-11-01T08:00:00Z',
  updated_at: '2026-11-02T08:00:00Z',
  can_edit: true,
  can_retire: true,
  adjust_kinds: ['add', 'remove', 'repair_started', 'repair_done', 'lost', 'disposed', 'correct'],
  ...extra,
});

const CHAIRS = row(1, 'Classroom chairs');
const PROJECTORS = row(4, 'Projectors', {
  resource_type: 'AV_EQUIPMENT',
  type_label: 'AV equipment',
  total: 14,
  allocated: 9,
  pending: 1,
  available: 5,
  net_available: 4,
  under_repair: 1,
  utilisation_percent: 64,
});
const HALL = row(7, 'Assembly hall', {
  resource_type: 'VENUE',
  type_label: 'Venue',
  is_bookable: true,
  total: 1,
  allocated: 1,
  pending: 0,
  available: 0,
  net_available: 0,
  utilisation_percent: 100,
  utilisation_label: 'Full',
});

const list = (rows: ResourceRow[], canCreate = true): ResourceListDto => ({
  summary: {
    resources: rows.length,
    total: rows.reduce((n, r) => n + r.total, 0),
    allocated: rows.reduce((n, r) => n + r.allocated, 0),
    available: rows.reduce((n, r) => n + r.available, 0),
    pending: rows.reduce((n, r) => n + r.pending, 0),
  },
  scope: { role: 'Department Head', can_create: canCreate },
  results: rows,
});

let current: ResourceListDto;
let detail: ResourceDetailDto;
let failList = false;

function install() {
  installApiMock();
  const base = vi.mocked(apiClient.get).getMockImplementation()!;
  vi.mocked(apiClient.get).mockImplementation((async (url: string, config?: unknown) => {
    if (url === '/resources/') {
      if (failList) {
        throw Object.assign(new Error('boom'), {
          isAxiosError: true,
          response: { status: 500, data: { detail: 'boom' } },
        });
      }
      return { data: JSON.parse(JSON.stringify(current)) };
    }
    if (/^\/resources\/\d+\/$/.test(url)) {
      if (detail.id === 0) {
        throw Object.assign(new Error('nope'), {
          isAxiosError: true,
          response: { status: 404, data: { detail: 'Not found.' } },
        });
      }
      return { data: JSON.parse(JSON.stringify(detail)) };
    }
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
    return base(url, config as never);
  }) as never);
}

function userWith(role: string): UserContextValue {
  return { profile: { role, campus: 'Greenhill Kibuli', department: 'Facilities Management' } } as unknown as UserContextValue;
}

function renderAt(path: string, role = 'Department Head') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <UserContext.Provider value={userWith(role)}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/resources" element={<ResourceRegister />} />
            <Route path="/resources/:id" element={<ResourceDetail />} />
            <Route path="/dashboard" element={<p>Department dashboard page</p>} />
            <Route path="/admin" element={<p>Admin dashboard page</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </UserContext.Provider>
  );
}

const listCalls = () =>
  vi
    .mocked(apiClient.get)
    .mock.calls.filter(([url]) => url === '/resources/')
    .map(([, config]) => (config as { params?: Record<string, string> }).params ?? {});

beforeEach(() => {
  failList = false;
  current = list([CHAIRS, PROJECTORS, HALL]);
  detail = {
    ...CHAIRS,
    allocations: [
      {
        id: 7,
        ticket_number: 'REQ-20261205-0001',
        title: 'Chairs for a lesson',
        requested_by: 'Sarah N.',
        quantity: 24,
        status: 'ISSUED',
        status_label: 'Issued',
        starts_at: '2026-12-02T08:00:00Z',
        ends_at: '2026-12-02T17:00:00Z',
        issued_at: '2026-12-02T08:05:00Z',
        returned_at: null,
        condition: '',
        condition_label: '',
        over_capacity: true,
        override_reason: 'Prize-giving needs them all.',
        override_by: 'Hana Head',
      },
      {
        id: 6,
        ticket_number: 'REQ-20261130-0004',
        title: 'Chairs for a meeting',
        requested_by: 'Peter O.',
        quantity: 10,
        status: 'RETURNED',
        status_label: 'Returned',
        starts_at: '2026-11-30T08:00:00Z',
        ends_at: '2026-11-30T12:00:00Z',
        issued_at: null,
        returned_at: '2026-11-30T12:30:00Z',
        condition: 'DAMAGED',
        condition_label: 'Damaged, needs repair',
        over_capacity: false,
        override_reason: '',
        override_by: '',
      },
    ],
    history: [
      {
        id: 2,
        kind: 'ADDED',
        label: 'Stock added',
        quantity: 20,
        total_after: 420,
        under_repair_after: 0,
        reason: 'Purchased 20',
        actor: 'Hana Head',
        role: 'Department Head',
        created_at: '2026-11-05T09:00:00Z',
      },
      {
        id: 1,
        kind: 'REGISTERED',
        label: 'Registered',
        quantity: 400,
        total_after: 400,
        under_repair_after: 0,
        reason: 'Registered',
        actor: 'Ada Admin',
        role: 'Administrator',
        created_at: '2026-11-01T08:00:00Z',
      },
    ],
  };
  install();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Resource register — the page', () => {
  it('shows the four numbers across the top', async () => {
    renderAt('/resources');
    await screen.findByText('Classroom chairs');

    expect(within(screen.getByTestId('rr-stat-resources')).getByText('3')).toBeInTheDocument();
    expect(within(screen.getByTestId('rr-stat-total')).getByText('435')).toBeInTheDocument();
    expect(within(screen.getByTestId('rr-stat-allocated')).getByText('296')).toBeInTheDocument();
    expect(within(screen.getByTestId('rr-stat-available')).getByText('139')).toBeInTheDocument();
  });

  it('shows a card for each resource with its four numbers and how full it is', async () => {
    renderAt('/resources');
    const card = within(await screen.findByTestId('resource-card-1'));

    expect(card.getByText('Classroom chairs')).toBeInTheDocument();
    expect(card.getByText(/AST-001 · Furniture · Kibuli/)).toBeInTheDocument();
    for (const [label, value] of [['Total', '420'], ['Allocated', '286'], ['Available', '134'], ['Pending', '24']]) {
      expect(card.getByText(label, { selector: 'dt' }).previousElementSibling).toHaveTextContent(value);
    }
    expect(card.getByText('68% utilised · Good')).toBeInTheDocument();
    expect(card.getByText('Net available 110')).toBeInTheDocument();
    expect(card.getByRole('img', { name: '68% utilised' })).toBeInTheDocument();
  });

  it('says how many units are under repair, and when a resource is full', async () => {
    renderAt('/resources');
    await screen.findByTestId('resource-card-4');

    expect(within(screen.getByTestId('resource-card-4')).getByText(/1 under repair/)).toBeInTheDocument();
    expect(within(screen.getByTestId('resource-card-7')).getByText('Fully allocated')).toBeInTheDocument();
    expect(within(screen.getByTestId('resource-card-7')).getByText(/Booked by time/)).toBeInTheDocument();
  });

  it('links each card to its resource', async () => {
    renderAt('/resources');

    const link = await screen.findByRole('link', { name: 'View resource Projectors' });
    expect(link).toHaveAttribute('href', '/resources/4');
  });

  it('asks the server for what each filter narrows to', async () => {
    const user = userEvent.setup();
    renderAt('/resources', 'Administrator');
    await screen.findByText('Classroom chairs');

    await user.selectOptions(screen.getByLabelText('Type'), 'AV_EQUIPMENT');
    await waitFor(() => expect(listCalls().at(-1)).toMatchObject({ type: 'AV_EQUIPMENT' }));

    await user.click(screen.getByLabelText('Show retired'));
    await waitFor(() => expect(listCalls().at(-1)).toMatchObject({ include_retired: 'true' }));

    await user.type(screen.getByLabelText('Search resources'), 'proj');
    await waitFor(() => expect(listCalls().at(-1)).toMatchObject({ search: 'proj' }));
  });

  it('offers a department filter only to the administrator', async () => {
    renderAt('/resources', 'Administrator');
    await screen.findByText('Classroom chairs');
    expect(screen.getByLabelText('Department')).toBeInTheDocument();
    cleanup();

    renderAt('/resources', 'Department Head');
    await screen.findByText('Classroom chairs');
    expect(screen.queryByLabelText('Department')).not.toBeInTheDocument();
  });

  it('says so when nothing matches, and when nothing is registered', async () => {
    current = list([]);
    renderAt('/resources');
    expect(await screen.findByText('Nothing is registered yet.')).toBeInTheDocument();

    const user = userEvent.setup();
    await user.selectOptions(screen.getByLabelText('Type'), 'VENUE');
    expect(await screen.findByText('No resources match these filters.')).toBeInTheDocument();
  });

  it('offers another try when it cannot load', async () => {
    failList = true;
    const user = userEvent.setup();
    renderAt('/resources');
    expect(await screen.findByRole('alert')).toHaveTextContent(/couldn.t load the register/i);

    failList = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Classroom chairs')).toBeInTheDocument();
  });

  it('takes a department head back to the dashboard', async () => {
    const user = userEvent.setup();
    renderAt('/resources');
    await screen.findByText('Classroom chairs');

    await user.click(screen.getByRole('button', { name: /^back$/i }));

    expect(await screen.findByText('Department dashboard page')).toBeInTheDocument();
  });
});

describe('Resource register — adding a resource', () => {
  it('shows Add resource only to those who may register one', async () => {
    renderAt('/resources');
    expect(await screen.findByRole('button', { name: /add resource/i })).toBeInTheDocument();
    cleanup();

    current = list([CHAIRS], false);
    renderAt('/resources', 'Campus Action Officer');
    await screen.findByText('Classroom chairs');
    expect(screen.queryByRole('button', { name: /add resource/i })).not.toBeInTheDocument();
  });

  it('asks for the name, the department, the campus and the units', async () => {
    const user = userEvent.setup();
    renderAt('/resources', 'Administrator');
    await user.click(await screen.findByRole('button', { name: /add resource/i }));
    const dialog = await screen.findByRole('dialog');

    await user.click(within(dialog).getByRole('button', { name: /^add resource$/i }));
    expect(await within(dialog).findByText('Enter a name for this resource.')).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText('Name'), 'Tents');
    await user.click(within(dialog).getByRole('button', { name: /^add resource$/i }));
    expect(await within(dialog).findByText('Choose the department that owns it.')).toBeInTheDocument();
  });

  it('sends the new resource and says what it was registered as', async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: row(9, 'Tents', { code: 'AST-009' }) } as never);
    renderAt('/resources', 'Administrator');
    await user.click(await screen.findByRole('button', { name: /add resource/i }));
    const dialog = await screen.findByRole('dialog');

    await user.type(within(dialog).getByLabelText('Name'), 'Tents');
    await user.selectOptions(within(dialog).getByLabelText('Type'), 'FURNITURE');
    const department = within(dialog).getByLabelText('Department') as HTMLSelectElement;
    await waitFor(() => expect(department.options.length).toBeGreaterThan(1));
    await user.selectOptions(department, department.options[1].value);
    const campus = within(dialog).getByLabelText('Campus') as HTMLSelectElement;
    await waitFor(() => expect(campus.options.length).toBeGreaterThan(1));
    await user.selectOptions(campus, campus.options[1].value);
    await user.clear(within(dialog).getByLabelText('Units in stock'));
    await user.type(within(dialog).getByLabelText('Units in stock'), '6');
    await user.type(within(dialog).getByLabelText('Where it is kept'), 'Games store');
    await user.click(within(dialog).getByRole('button', { name: /^add resource$/i }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe('/resources/');
    expect(post.mock.calls[0][1]).toMatchObject({
      name: 'Tents',
      resource_type: 'FURNITURE',
      total_quantity: 6,
      storage_location: 'Games store',
      is_bookable: false,
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Added AST-009: Tents.');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('shows the reason the server gives', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'post').mockRejectedValue(
      Object.assign(new Error('bad'), {
        isAxiosError: true,
        response: { status: 400, data: { name: ['This department already has a resource with that name on this campus.'] } },
      })
    );
    renderAt('/resources', 'Administrator');
    await user.click(await screen.findByRole('button', { name: /add resource/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Name'), 'Tents');
    const department = within(dialog).getByLabelText('Department') as HTMLSelectElement;
    await waitFor(() => expect(department.options.length).toBeGreaterThan(1));
    await user.selectOptions(department, department.options[1].value);
    const campus = within(dialog).getByLabelText('Campus') as HTMLSelectElement;
    await waitFor(() => expect(campus.options.length).toBeGreaterThan(1));
    await user.selectOptions(campus, campus.options[1].value);

    await user.click(within(dialog).getByRole('button', { name: /^add resource$/i }));

    expect(await within(dialog).findByText(/already has a resource with that name/i)).toBeInTheDocument();
  });
});

describe('Resource register — exporting', () => {
  it('saves what is on screen as a CSV file, safe to open in a spreadsheet', async () => {
    const user = userEvent.setup();
    current = list([CHAIRS, row(2, '=HYPERLINK("x")', { total: 1 })]);
    let blob: Blob | undefined;
    Object.assign(URL, {
      createObjectURL: vi.fn((made: Blob) => {
        blob = made;
        return 'blob:register';
      }),
      revokeObjectURL: vi.fn(),
    });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    renderAt('/resources');
    await screen.findByText('Classroom chairs');

    await user.click(screen.getByRole('button', { name: /export register/i }));

    expect(click).toHaveBeenCalledTimes(1);
    const lines = (await blob!.text()).split('\r\n');
    expect(lines[0]).toContain('Resource');
    expect(lines[1].startsWith('AST-001,Classroom chairs,Furniture,Facilities Management,Kibuli,420')).toBe(true);
    expect(lines[2]).toContain("'=HYPERLINK");
  });

  it('writes one line per resource', () => {
    expect(buildRegisterCsv([CHAIRS, PROJECTORS]).split('\r\n')).toHaveLength(3);
  });
});

describe('Resource register — how a card reads', () => {
  it('names the state of a resource', () => {
    expect(resourceStatus(CHAIRS).label).toBe('Available');
    expect(resourceStatus(HALL).label).toBe('Fully allocated');
    expect(resourceStatus(row(1, 'x', { total: 0, allocated: 0, available: 0 })).label).toBe('No stock');
    expect(resourceStatus(row(1, 'x', { is_active: false })).label).toBe('Retired');
    expect(resourceStatus(row(1, 'x', { allocated: 500, total: 400 })).label).toBe('Over-allocated');
  });

  it('says a resource is under repair when nothing usable is left', () => {
    expect(resourceStatus({ ...HALL, total: 1, under_repair: 1, allocated: 0, available: 0 }).label).toBe(
      'Under repair'
    );
  });

  it('writes the utilisation line', () => {
    expect(utilisationText(CHAIRS)).toBe('68% utilised · Good');
    expect(utilisationText(PROJECTORS)).toBe('64% utilised · Good · 1 under repair');
  });
});

describe('Resource register — one resource', () => {
  it('shows its numbers, its details and its history', async () => {
    renderAt('/resources/1');

    expect(await screen.findByRole('heading', { name: 'Classroom chairs' })).toBeInTheDocument();
    expect(within(screen.getByTestId('rd-total')).getByText('420')).toBeInTheDocument();
    expect(within(screen.getByTestId('rd-allocated')).getByText('286')).toBeInTheDocument();
    expect(within(screen.getByTestId('rd-available')).getByText('134')).toBeInTheDocument();
    expect(screen.getByText('Main store')).toBeInTheDocument();

    const added = within(screen.getByTestId('history-2'));
    expect(added.getByText('Stock added')).toBeInTheDocument();
    expect(added.getByText('Purchased 20')).toBeInTheDocument();
    expect(added.getByText('Hana Head')).toBeInTheDocument();
    expect(within(screen.getByTestId('history-1')).getByText('Registered', { selector: 'th' })).toBeInTheDocument();
  });

  it('offers only what this person may do', async () => {
    detail = { ...detail, can_edit: false, can_retire: false, adjust_kinds: ['repair_started', 'repair_done'] };
    renderAt('/resources/1', 'Campus Action Officer');

    expect(await screen.findByRole('button', { name: /change the count/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /edit details/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /retire/i })).not.toBeInTheDocument();
  });

  it('offers nothing to someone with no right to change it', async () => {
    detail = { ...detail, can_edit: false, can_retire: false, adjust_kinds: [] };
    renderAt('/resources/1', 'Campus Action Officer');
    await screen.findByRole('heading', { name: 'Classroom chairs' });

    expect(screen.queryByRole('button', { name: /change the count/i })).not.toBeInTheDocument();
  });

  it('does not offer count changes when only hidden adjustment kinds are allowed', async () => {
    detail = { ...detail, adjust_kinds: ['add', 'correct'] };
    renderAt('/resources/1');
    await screen.findByRole('heading', { name: 'Classroom chairs' });

    expect(screen.queryByRole('button', { name: /change the count/i })).not.toBeInTheDocument();
  });

  it('only lets an officer pick a repair, and still asks for a reason', async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: row(1, 'Classroom chairs') } as never);
    detail = { ...detail, can_edit: false, can_retire: false, adjust_kinds: ['repair_started', 'repair_done'] };
    renderAt('/resources/1', 'Campus Action Officer');
    await user.click(await screen.findByRole('button', { name: /change the count/i }));
    const dialog = await screen.findByRole('dialog');

    const kinds = within(dialog).getAllByRole('option').map((o) => o.textContent);
    expect(kinds).toEqual(['Send for repair', 'Back from repair']);
    expect(within(dialog).queryByText(/optional/i)).not.toBeInTheDocument();

    await user.type(within(dialog).getByLabelText('Number of units'), '3');
    await user.click(within(dialog).getByRole('button', { name: /save the change/i }));
    expect(await within(dialog).findByText(/please enter a reason for this change/i)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();

    await user.type(within(dialog).getByLabelText('Reason'), 'Cracked screens');
    await user.click(within(dialog).getByRole('button', { name: /save the change/i }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/resources/1/adjust/', { kind: 'repair_started', quantity: 3, reason: 'Cracked screens' })
    );
  });

  it('hides Add stock and Correct the count and needs a reason before removal', async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: row(1, 'Classroom chairs') } as never);
    renderAt('/resources/1');
    await user.click(await screen.findByRole('button', { name: /change the count/i }));
    const dialog = await screen.findByRole('dialog');
    const happened = within(dialog).getByLabelText('What happened');

    expect(within(happened).queryByRole('option', { name: 'Add stock' })).not.toBeInTheDocument();
    expect(within(happened).queryByRole('option', { name: 'Correct the count' })).not.toBeInTheDocument();
    await user.selectOptions(happened, 'remove');

    await user.type(within(dialog).getByLabelText('Number of units'), '20');
    await user.click(within(dialog).getByRole('button', { name: /save the change/i }));
    expect(await within(dialog).findByText(/please enter a reason for this change/i)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();

    await user.type(within(dialog).getByLabelText('Reason'), 'Bought 20 chairs');
    await user.click(within(dialog).getByRole('button', { name: /save the change/i }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/resources/1/adjust/', { kind: 'remove', quantity: 20, reason: 'Bought 20 chairs' })
    );
    expect(await screen.findByRole('status')).toHaveTextContent('Count updated. The reason is saved in the history.');
  });

  it('shows the reason the server gives when a count cannot change', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'post').mockRejectedValue(
      Object.assign(new Error('bad'), {
        isAxiosError: true,
        response: { status: 400, data: { quantity: ['Only 6 units are free to remove.'] } },
      })
    );
    renderAt('/resources/1');
    await user.click(await screen.findByRole('button', { name: /change the count/i }));
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText('What happened'), 'remove');
    await user.type(within(dialog).getByLabelText('Number of units'), '9');
    await user.type(within(dialog).getByLabelText('Reason'), 'Moved');

    await user.click(within(dialog).getByRole('button', { name: /save the change/i }));

    expect(await within(dialog).findByText('Only 6 units are free to remove.')).toBeInTheDocument();
  });

  it('edits the details without touching the counts', async () => {
    const user = userEvent.setup();
    const patch = vi.spyOn(apiClient, 'patch').mockResolvedValue({ data: row(1, 'Classroom chairs') } as never);
    renderAt('/resources/1');
    await user.click(await screen.findByRole('button', { name: /edit details/i }));
    const dialog = await screen.findByRole('dialog');

    await user.clear(within(dialog).getByLabelText('Where it is kept'));
    await user.type(within(dialog).getByLabelText('Where it is kept'), 'Store 2');
    await user.click(within(dialog).getByRole('button', { name: /save changes/i }));

    await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
    expect(patch.mock.calls[0][0]).toBe('/resources/1/');
    expect(patch.mock.calls[0][1]).toMatchObject({ storage_location: 'Store 2', name: 'Classroom chairs' });
    expect(patch.mock.calls[0][1]).not.toHaveProperty('total_quantity');
  });

  it('edits a serial number for furniture and IT equipment', async () => {
    const user = userEvent.setup();
    const patch = vi.spyOn(apiClient, 'patch').mockResolvedValue({ data: row(1, 'Classroom chairs') } as never);
    renderAt('/resources/1');
    await user.click(await screen.findByRole('button', { name: /edit details/i }));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).getByLabelText('Serial number')).toBeInTheDocument();
    await user.selectOptions(within(dialog).getByLabelText('Type'), 'IT_EQUIPMENT');
    await user.type(within(dialog).getByLabelText('Serial number'), 'SN-IT-104');
    await user.click(within(dialog).getByRole('button', { name: /save changes/i }));

    await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
    expect(patch.mock.calls[0][1]).toMatchObject({
      resource_type: 'IT_EQUIPMENT',
      serial_number: 'SN-IT-104',
    });
  });

  it('edits a vehicle number plate', async () => {
    const user = userEvent.setup();
    detail = { ...detail, resource_type: 'VEHICLE', type_label: 'Vehicle' };
    const patch = vi.spyOn(apiClient, 'patch').mockResolvedValue({ data: row(1, 'School van') } as never);
    renderAt('/resources/1');
    await user.click(await screen.findByRole('button', { name: /edit details/i }));
    const dialog = await screen.findByRole('dialog');

    await user.type(within(dialog).getByLabelText('Number plate'), 'UAX 123A');
    await user.click(within(dialog).getByRole('button', { name: /save changes/i }));

    await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
    expect(patch.mock.calls[0][1]).toMatchObject({ number_plate: 'UAX 123A' });
  });

  it('sets and clears who looks after it', async () => {
    const user = userEvent.setup();
    const patch = vi.spyOn(apiClient, 'patch').mockResolvedValue({ data: row(1, 'Classroom chairs') } as never);
    renderAt('/resources/1');
    await user.click(await screen.findByRole('button', { name: /edit details/i }));
    const dialog = await screen.findByRole('dialog');

    const custodian = within(dialog).getByLabelText(/custodian/i);
    await waitFor(() => expect(within(dialog).getByRole('option', { name: 'James Mugisha' })).toBeInTheDocument());
    await user.selectOptions(custodian, '11');
    await user.click(within(dialog).getByRole('button', { name: /save changes/i }));
    await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
    expect(patch.mock.calls[0][1]).toMatchObject({ custodian: 11 });
  });

  it('sends no custodian when a new resource has none, and one when chosen', async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: row(9, 'Tents', { code: 'AST-009' }) } as never);
    renderAt('/resources', 'Administrator');
    await user.click(await screen.findByRole('button', { name: /add resource/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Name'), 'Tents');
    const department = within(dialog).getByLabelText('Department') as HTMLSelectElement;
    await waitFor(() => expect(department.options.length).toBeGreaterThan(1));
    await user.selectOptions(department, department.options[1].value);
    const campus = within(dialog).getByLabelText('Campus') as HTMLSelectElement;
    await waitFor(() => expect(campus.options.length).toBeGreaterThan(1));
    await user.selectOptions(campus, campus.options[1].value);

    await waitFor(() => expect(within(dialog).getByRole('option', { name: 'Peter Kato' })).toBeInTheDocument());
    await user.selectOptions(within(dialog).getByLabelText(/custodian/i), '12');
    await user.click(within(dialog).getByRole('button', { name: /^add resource$/i }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][1]).toMatchObject({ custodian: 12 });
  });

  it('needs a reason to retire, then says it is retired', async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: row(1, 'Classroom chairs', { is_active: false }) } as never);
    renderAt('/resources/1');
    await user.click(await screen.findByRole('button', { name: /^retire$/i }));
    const dialog = await screen.findByRole('dialog');

    await user.click(within(dialog).getByRole('button', { name: /^retire$/i }));
    expect(await within(dialog).findByText(/please enter a reason for retiring this resource/i)).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText('Reason'), 'Sold with the old block');
    await user.click(within(dialog).getByRole('button', { name: /^retire$/i }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/resources/1/retire/', { action: 'retire', reason: 'Sold with the old block' })
    );
  });

  it('restores a retired resource without asking why', async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: row(1, 'Classroom chairs') } as never);
    detail = { ...detail, is_active: false, retired_at: '2026-11-20T08:00:00Z', retired_reason: 'Sold with the old block' };
    renderAt('/resources/1');

    expect(await screen.findByTestId('retired-note')).toHaveTextContent('Sold with the old block');
    expect(screen.queryByRole('button', { name: /change the count/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /restore/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /^restore$/i }));

    await waitFor(() => expect(post).toHaveBeenCalledWith('/resources/1/retire/', { action: 'restore', reason: '' }));
  });

  it('says when a resource is not in the register', async () => {
    detail = { ...detail, id: 0 };
    renderAt('/resources/99');

    expect(await screen.findByRole('alert')).toHaveTextContent(/isn.t in your register/i);
  });
});

describe('Resource register — loans and reservations', () => {
  it('lists what is out and what came back, with a link to each request', async () => {
    renderAt('/resources/1');

    const out = within(await screen.findByTestId('loan-7'));
    expect(out.getByRole('link', { name: 'REQ-20261205-0001' })).toHaveAttribute(
      'href',
      '/officer/tickets/REQ-20261205-0001'
    );
    expect(out.getByText('Chairs for a lesson')).toBeInTheDocument();
    expect(out.getByText('24')).toBeInTheDocument();
    expect(out.getByText('Issued')).toBeInTheDocument();

    const back = within(screen.getByTestId('loan-6'));
    expect(back.getByText('Returned')).toBeInTheDocument();
    expect(back.getByText(/Came back: Damaged, needs repair/)).toBeInTheDocument();
  });

  it('says who approved a loan over capacity, and why', async () => {
    renderAt('/resources/1');

    expect(await screen.findByText(/Approved over capacity by Hana Head: Prize-giving needs them all\./)).toBeInTheDocument();
  });

  it('says so when nothing has been lent', async () => {
    detail = { ...detail, allocations: [] };
    renderAt('/resources/1');

    expect(await screen.findByText('Nothing has been reserved or lent out yet.')).toBeInTheDocument();
  });
});

describe('Resource register — setup time of a venue', () => {
  const HALL_ROW = row(7, 'Assembly hall', {
    resource_type: 'VENUE',
    type_label: 'Venue',
    is_bookable: true,
    total: 1,
    effective_buffer_before: 30,
    effective_buffer_after: 30,
  });

  it('shows the setup time kept clear, and says when it is the department rule', async () => {
    detail = { ...detail, ...HALL_ROW, history: detail.history, allocations: [] };
    renderAt('/resources/7');

    expect(await screen.findByTestId('setup-time')).toHaveTextContent('30 min before, 30 min after (department rule)');
  });

  it('shows the own setup time of a venue when it has one', async () => {
    detail = {
      ...detail,
      ...HALL_ROW,
      buffer_before_minutes: 0,
      buffer_after_minutes: 60,
      effective_buffer_before: 0,
      effective_buffer_after: 60,
      history: detail.history,
      allocations: [],
    };
    renderAt('/resources/7');

    expect(await screen.findByTestId('setup-time')).toHaveTextContent(/^0 min before, 60 min after$/);
  });

  it('shows nothing about setup time for stock lent by the piece', async () => {
    renderAt('/resources/1');
    await screen.findByRole('heading', { name: 'Classroom chairs' });

    expect(screen.queryByTestId('setup-time')).not.toBeInTheDocument();
  });

  it('lets a head set the own setup time of a venue, or clear it', async () => {
    const user = userEvent.setup();
    const patch = vi.spyOn(apiClient, 'patch').mockResolvedValue({ data: HALL_ROW } as never);
    detail = { ...detail, ...HALL_ROW, history: detail.history, allocations: [] };
    renderAt('/resources/7');
    await user.click(await screen.findByRole('button', { name: /edit details/i }));
    const dialog = await screen.findByRole('dialog');

    await user.type(within(dialog).getByLabelText('Setup before (minutes)'), '15');
    await user.click(within(dialog).getByRole('button', { name: /save changes/i }));

    await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
    expect(patch.mock.calls[0][1]).toMatchObject({ buffer_before_minutes: 15, buffer_after_minutes: null });
  });

  it('keeps the setup time off the form for someone who may not change it', async () => {
    const user = userEvent.setup();
    detail = { ...detail, ...HALL_ROW, can_retire: false, history: detail.history, allocations: [] };
    renderAt('/resources/7', 'Department Supervisor');
    await user.click(await screen.findByRole('button', { name: /edit details/i }));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).queryByLabelText('Setup before (minutes)')).not.toBeInTheDocument();
  });

  it('refuses a setup time that is not a whole number of minutes', async () => {
    const user = userEvent.setup();
    const patch = vi.spyOn(apiClient, 'patch').mockResolvedValue({ data: HALL_ROW } as never);
    detail = { ...detail, ...HALL_ROW, history: detail.history, allocations: [] };
    renderAt('/resources/7');
    await user.click(await screen.findByRole('button', { name: /edit details/i }));
    const dialog = await screen.findByRole('dialog');

    await user.type(within(dialog).getByLabelText('Setup after (minutes)'), '500');
    await user.click(within(dialog).getByRole('button', { name: /save changes/i }));

    expect(await within(dialog).findByText(/from 0 to 240/i)).toBeInTheDocument();
    expect(patch).not.toHaveBeenCalled();
  });
});

describe('Resource register — the summary cards', () => {
  it('keeps its four numbers in the shared two-per-row grid', async () => {
    renderAt('/resources');
    await screen.findByTestId('rr-stat-resources');

    const grids = document.querySelectorAll('.stat-grid');
    expect(grids).toHaveLength(1);
    expect(grids[0]).toHaveClass('rr-summary');
    expect(
      Array.from(grids[0].querySelectorAll('.stat-tile')).map((tile) =>
        tile.getAttribute('data-testid')
      )
    ).toEqual(['rr-stat-resources', 'rr-stat-total', 'rr-stat-allocated', 'rr-stat-available']);
  });

  it('keeps the detail page numbers in the same grid', async () => {
    renderAt('/resources/7');
    await screen.findByTestId('rd-total');

    const grids = document.querySelectorAll('.stat-grid');
    expect(grids).toHaveLength(1);
    expect(grids[0].querySelectorAll('.stat-tile')).toHaveLength(4);
  });
});
