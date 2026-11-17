import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../api/client';
import { addTicketCommunication } from '../../utils/ticketCommunications';
import { addTicketMovement } from '../../utils/ticketMovements';
import { saveTicketProgress } from '../../utils/ticketProgress';
import { addWorkNote } from '../../utils/workNotes';
import { AuditLog } from './AuditLog';

const MOVEMENT_TICKET = 'INC-20261104-0014';
const COMMENT_TICKET = 'INC-20261104-0019';
const NOTE_TICKET = 'INC-20261103-0006';
const STATUS_TICKET = 'INC-20261102-0005';

const renderPage = () =>
  render(
    <MemoryRouter>
      <AuditLog />
    </MemoryRouter>
  );

const auditRows = () => screen.getAllByTestId('audit-entry');

beforeAll(() => {
  window.localStorage.clear();
  addTicketMovement({
    ticketId: MOVEMENT_TICKET,
    ticketTitle: 'Projector down',
    kind: 'transfer',
    from: 'ICT',
    to: 'Facilities',
    reason: 'Wrong department',
    movedBy: 'Supervisor A',
  });
  addTicketCommunication({
    ticketId: COMMENT_TICKET,
    author: 'Supervisor',
    type: 'action',
    action: 'Follow-up',
    message: 'Technician dispatched',
  });
  addWorkNote({
    ticketId: NOTE_TICKET,
    author: 'Officer B',
    body: 'Replaced the power supply',
  });
  saveTicketProgress({ id: STATUS_TICKET, status: 'Pending' }, { status: 'In Progress' });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('audit log when the server endpoint is unavailable', () => {
  beforeEach(() => {
    vi.spyOn(apiClient, 'get').mockRejectedValue(new Error('Not found.'));
  });

  it('shows a loading state while the audit request is pending', () => {
    vi.spyOn(apiClient, 'get').mockReturnValue(new Promise(() => {}));

    renderPage();

    expect(screen.getByRole('status')).toHaveTextContent(
      'Loading audit entries…'
    );
    expect(screen.queryByTestId('audit-entry')).not.toBeInTheDocument();
  });

  it('lists the recorded changes with ticket reference and action type', async () => {
    renderPage();

    await screen.findByTestId('audit-source-note');

    expect(auditRows()).toHaveLength(4);

    const trail = auditRows()
      .map((row) => row.textContent)
      .join(' | ');

    expect(trail).toContain(MOVEMENT_TICKET);
    expect(trail).toContain('Ticket transferred');
    expect(trail).toContain('Comment added');
    expect(trail).toContain('Work note added');
    expect(trail).toContain('Status changed');
    expect(screen.getByTestId('audit-count')).toHaveTextContent('4 of 4 entries');
  });

  it('stamps every recorded change with when it happened', async () => {
    renderPage();

    await screen.findByTestId('audit-source-note');

    expect(
      screen.getByRole('columnheader', { name: 'Timestamp' })
    ).toBeInTheDocument();

    for (const row of auditRows()) {
      const stamp = within(row).getByTestId('audit-timestamp');
      expect(stamp).not.toHaveTextContent('—');
      expect(stamp.querySelector('time')).not.toBeNull();
      expect(
        stamp.querySelector('.audit-when__time')?.textContent
      ).toMatch(/^\d{2}:\d{2}:\d{2}/);
    }
  });

  it('searches by ticket reference', async () => {
    renderPage();

    await screen.findByTestId('audit-source-note');
    fireEvent.change(screen.getByTestId('audit-search'), {
      target: { value: COMMENT_TICKET },
    });

    expect(auditRows()).toHaveLength(1);
    expect(auditRows()[0]).toHaveTextContent(COMMENT_TICKET);
    expect(auditRows()[0]).toHaveTextContent('Comment added');
    expect(screen.getByTestId('audit-count')).toHaveTextContent('1 of 4 entries');
  });

  it('searches by the person who made the change', async () => {
    renderPage();

    await screen.findByTestId('audit-source-note');
    fireEvent.change(screen.getByTestId('audit-search'), {
      target: { value: 'officer b' },
    });

    expect(auditRows()).toHaveLength(1);
    expect(auditRows()[0]).toHaveTextContent('Work note added');
  });

  it('filters by action type', async () => {
    renderPage();

    await screen.findByTestId('audit-source-note');
    fireEvent.change(screen.getByTestId('audit-action-filter'), {
      target: { value: 'status_changed' },
    });

    expect(auditRows()).toHaveLength(1);
    expect(auditRows()[0]).toHaveTextContent('Status changed');
    expect(auditRows()[0]).toHaveTextContent(STATUS_TICKET);
  });

  it('shows the changed field with its before and after values', async () => {
    renderPage();

    await screen.findByTestId('audit-source-note');

    const cells = (testId: string) =>
      screen.getAllByTestId(testId).map((cell) => cell.textContent);

    expect(
      cells('audit-changed-field').filter((text) => text !== '—').sort()
    ).toEqual(['Assignment', 'Status']);

    expect(cells('audit-value-before')).toContain('ICT');
    expect(cells('audit-value-before')).toContain('Pending');
    expect(cells('audit-value-after')).toContain('Facilities');
    expect(cells('audit-value-after')).toContain('In Progress');

    // A comment and a work note modify no ticket field, so nothing changed.
    expect(
      cells('audit-value-before').filter((text) => text === '—')
    ).toHaveLength(2);
    expect(
      cells('audit-value-after').filter((text) => text === '—')
    ).toHaveLength(2);
  });

  it('says when a search matches nothing', async () => {
    renderPage();

    await screen.findByTestId('audit-source-note');
    fireEvent.change(screen.getByTestId('audit-search'), {
      target: { value: 'SRV-20269999-0001' },
    });

    expect(screen.queryAllByTestId('audit-entry')).toHaveLength(0);
    expect(screen.getByTestId('audit-empty')).toHaveTextContent(
      'No audit entries match this search.'
    );
  });

  it('shows an explicit error when falling back to device entries', async () => {
    renderPage();

    expect(await screen.findByTestId('audit-source-note')).toHaveTextContent(
      'Unable to load the server audit log'
    );
    expect(screen.getByTestId('audit-source-note')).toHaveTextContent(
      'Showing changes recorded on this device instead.'
    );
    expect(auditRows()).toHaveLength(4);
  });

  it.each([
    [401, 'Sign in again to view the server audit log.'],
    [403, 'does not have permission to view this audit-log resource.'],
  ])('explains an authentication or permission failure (%i)', async (status, message) => {
    const unauthorized = Object.assign(new Error('Request denied.'), {
      isAxiosError: true,
      response: { status, data: { detail: 'Request denied.' } },
    });
    vi.spyOn(apiClient, 'get').mockRejectedValue(unauthorized);

    renderPage();

    expect(await screen.findByTestId('audit-source-note')).toHaveTextContent(
      message
    );
  });

  it('offers a details view without allowing entries to be changed', async () => {
    renderPage();

    await screen.findByTestId('audit-source-note');

    expect(screen.getByTestId('audit-readonly')).toHaveTextContent('Read-only');
    for (const row of auditRows()) {
      expect(within(row).getByRole('button', { name: /view details/i })).toBeInTheDocument();
      expect(within(row).queryByRole('button', { name: /edit|delete/i })).not.toBeInTheDocument();
    }
  });
});

describe('audit log served by the backend', () => {
  beforeEach(() => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        count: 4,
        results: [
          {
            id: 1,
            ticket_number: 'INC-20261104-0011',
            action: 'TICKET_CREATED',
            actor_id: null,
            actor_name: null,
            reason: 'Reported via the incident form.',
            created_at: '2026-11-04T08:00:00Z',
          },
          {
            id: 2,
            ticket_reference: 'INC-20261104-0011',
            action: 'status_change',
            actor_name: 'Officer B',
            summary: 'Moved to In Progress',
            field_name: 'status',
            old_value: 'Pending',
            new_value: 'In Progress',
            created_at: '2026-11-04T10:30:00Z',
          },
          {
            id: 3,
            ticket_reference: 'INC-20261104-0014',
            action: 'priority_changed',
            actor_name: 'Supervisor A',
            summary: 'P2 to P1',
            field_name: 'priority',
            old_value: 'P2',
            new_value: 'P1',
            created_at: '2026-11-04T09:15:00Z',
          },
          {
            id: 4,
            ticket_reference: 'INC-20261103-0006',
            action: 'STATUS_HISTORY_STARTED',
            actor_id: null,
            created_at: '2026-11-03T07:00:00Z',
          },
        ],
      },
    } as never);
  });

  it('shows the server trail newest first and keeps the device note away', async () => {
    renderPage();

    const rows = await screen.findAllByTestId('audit-entry');

    expect(rows).toHaveLength(4);
    expect(rows[0]).toHaveTextContent('Status changed');
    expect(rows[0]).toHaveTextContent('Officer B');
    expect(rows[1]).toHaveTextContent('Priority changed');
    expect(rows[2]).toHaveTextContent('Ticket created');
    expect(rows[2]).toHaveTextContent('INC-20261104-0011');
    expect(rows[2]).toHaveTextContent('Public report');
    expect(rows[2]).toHaveTextContent('Reported via the incident form.');
    expect(rows[3]).toHaveTextContent('Other change');
    expect(rows[3]).toHaveTextContent('System');
    expect(rows[3]).toHaveTextContent('Status history started');

    expect(screen.queryByTestId('audit-source-note')).not.toBeInTheDocument();
    expect(screen.getByTestId('audit-count')).toHaveTextContent('4 of 4 entries');
  });

  it('keeps the View all button interactive when the list fits on one page', async () => {
    renderPage();

    await screen.findAllByTestId('audit-entry');
    fireEvent.click(screen.getByTestId('audit-view-all'));
    expect(
      await screen.findByRole('button', { name: 'Show paginated' })
    ).toBeInTheDocument();
    expect(auditRows()).toHaveLength(4);

    fireEvent.click(screen.getByRole('button', { name: 'Show paginated' }));
    expect(
      await screen.findByRole('button', { name: 'View all' })
    ).toBeInTheDocument();
  });

  it('places Back above the page title and View all below the entry count', async () => {
    renderPage();

    await screen.findAllByTestId('audit-entry');
    const back = screen.getByRole('button', { name: 'Back to dashboard' });
    const title = screen.getByRole('heading', { name: 'Ticket audit log' });
    const count = screen.getByTestId('audit-count');
    const viewAll = screen.getByTestId('audit-view-all');

    expect(
    back.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
    count.compareDocumentPosition(viewAll) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('shows an empty state when the server has no audit records', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: { count: 0, results: [] },
    } as never);

    renderPage();

    expect(await screen.findByTestId('audit-empty')).toHaveTextContent(
      'No ticket changes have been recorded yet.'
    );
    expect(screen.queryByTestId('audit-entry')).not.toBeInTheDocument();
  });

  it('renders the changed field and the values it moved between', async () => {
    renderPage();

    const rows = await screen.findAllByTestId('audit-entry');

    const status = within(rows[0]);
    expect(status.getByTestId('audit-changed-field')).toHaveTextContent('Status');
    expect(status.getByTestId('audit-value-before')).toHaveTextContent('Pending');
    expect(status.getByTestId('audit-value-after')).toHaveTextContent('In Progress');

    const priority = within(rows[1]);
    expect(priority.getByTestId('audit-changed-field')).toHaveTextContent('Priority');
    expect(priority.getByTestId('audit-value-before')).toHaveTextContent('P2');
    expect(priority.getByTestId('audit-value-after')).toHaveTextContent('P1');

    // Rows with no field change still show the row.
    expect(within(rows[3]).getByTestId('audit-changed-field')).toHaveTextContent('—');
    expect(within(rows[3]).getByTestId('audit-value-before')).toHaveTextContent('—');
    expect(within(rows[3]).getByTestId('audit-value-after')).toHaveTextContent('—');
  });

  it('uses the preceding logged field value when the audit row omits its old value', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/audit-log/actions/') {
        return Promise.resolve({ data: { actions: [] } }) as never;
      }
      if (url === '/audit-log/actors/') {
        return Promise.resolve({ data: { actors: [] } }) as never;
      }
      if (url === '/audit-log/2/') {
        return Promise.resolve({
          data: {
            id: 2,
            ticket_number: 'INC-20261115-0036',
            action: 'SLA_ESCALATED',
            field: 'sla_escalation',
            old_value: '',
            new_value: 'Breached',
            created_at: '2026-11-16T12:30:38Z',
          },
        }) as never;
      }
      return Promise.resolve({
        data: {
          count: 2,
          results: [
            {
              id: 2,
              ticket_number: 'INC-20261115-0036',
              action: 'SLA_ESCALATED',
              field: 'sla_escalation',
              old_value: '',
              new_value: 'Breached',
              created_at: '2026-11-16T12:30:38Z',
            },
            {
              id: 1,
              ticket_number: 'INC-20261115-0036',
              action: 'SLA_ESCALATED',
              field: 'sla_escalation',
              old_value: '',
              new_value: 'At risk',
              created_at: '2026-11-16T11:30:10Z',
            },
          ],
        },
      }) as never;
    });

    renderPage();

    const rows = await screen.findAllByTestId('audit-entry');
    expect(within(rows[0]).getByTestId('audit-value-before')).toHaveTextContent(
      'At risk'
    );
    expect(within(rows[0]).getByTestId('audit-value-after')).toHaveTextContent(
      'Breached'
    );

    fireEvent.click(within(rows[0]).getByTestId('audit-view-details'));
    const dialog = await screen.findByRole('dialog', {
      name: 'Audit record details',
    });
    expect(within(dialog).getByText('At risk')).toBeInTheDocument();
  });

  it('keeps only the new value when a field is set for the first time', async () => {
    renderPage();

    // The server sends `"null"` as text for a field that had no value.
    fireEvent.change(await screen.findByTestId('audit-search'), {
      target: { value: 'INC-20261104-0014' },
    });

    const row = auditRows()[0];
    expect(within(row).getByTestId('audit-changed-field')).toHaveTextContent('Priority');
    expect(within(row).getByTestId('audit-value-before')).toHaveTextContent('P2');
    expect(within(row).getByTestId('audit-value-after')).toHaveTextContent('P1');
  });

  it('shows the exact moment the server recorded a change', async () => {
    renderPage();

    const rows = await screen.findAllByTestId('audit-entry');
    const stamp = within(rows[0]).getByTestId('audit-timestamp');
    const moment = stamp.querySelector('time');

    expect(moment).toHaveAttribute('datetime', '2026-11-04T10:30:00Z');
    expect(moment).toHaveAttribute('title');
    expect(stamp.querySelector('.audit-when__date')).toHaveTextContent(
      '04 Nov 2026'
    );
    expect(stamp.querySelector('.audit-when__time')?.textContent).toMatch(
      /^\d{2}:\d{2}:\d{2}/
    );
  });

  it('leaves the timestamp blank when the server sends none', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        count: 1,
        results: [
          { id: 9, ticket_reference: 'SRV-20261104-0001', action: 'created' },
        ],
      },
    } as never);

    renderPage();

    const rows = await screen.findAllByTestId('audit-entry');
    expect(within(rows[0]).getByTestId('audit-timestamp')).toHaveTextContent('—');
  });

  it('finds a change by the field it touched', async () => {
    renderPage();

    await screen.findAllByTestId('audit-entry');
    fireEvent.change(screen.getByTestId('audit-search'), {
      target: { value: 'priority' },
    });

    expect(auditRows()).toHaveLength(1);
    expect(auditRows()[0]).toHaveTextContent('P1');
  });

  it('still searches the server trail locally', async () => {
    renderPage();

    await screen.findAllByTestId('audit-entry');
    fireEvent.change(screen.getByTestId('audit-search'), {
      target: { value: 'INC-20261104-0011' },
    });

    expect(auditRows()).toHaveLength(2);
    expect(screen.getByTestId('audit-count')).toHaveTextContent('2 of 4 entries');
  });

  it('filters by actor and inclusive date range', async () => {
    renderPage();

    await screen.findAllByTestId('audit-entry');
    fireEvent.change(screen.getByTestId('audit-actor-filter'), {
      target: { value: 'Officer B' },
    });
    fireEvent.change(screen.getByTestId('audit-start-date'), {
      target: { value: '2026-11-04' },
    });
    fireEvent.change(screen.getByTestId('audit-end-date'), {
      target: { value: '2026-11-04' },
    });

    expect(auditRows()).toHaveLength(1);
    expect(auditRows()[0]).toHaveTextContent('Officer B');
    expect(auditRows()[0]).toHaveTextContent('Status changed');
  });

  it('fetches the next server page and disables navigation at the end', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        count: 51,
        results: [
          {
            id: 'page-row',
            ticket_reference: 'INC-20261104-0051',
            action: 'created',
            actor_name: 'Officer C',
            created_at: '2026-11-04T10:30:00Z',
          },
        ],
      },
    } as never);

    renderPage();

    await screen.findAllByTestId('audit-entry');
    expect(screen.getByTestId('audit-page-status')).toHaveTextContent(
      'Page 1 of 11'
    );
    expect(get.mock.calls).toContainEqual([
      '/audit-log/',
      expect.objectContaining({
        params: { page: 1, page_size: 5 },
        signal: expect.any(AbortSignal),
      }),
    ]);

    fireEvent.click(screen.getByTestId('audit-next-page'));

    await screen.findByTestId('audit-page-status');
    expect(screen.getByTestId('audit-page-status')).toHaveTextContent(
      'Page 2 of 11'
    );
    expect(get.mock.calls).toContainEqual([
      '/audit-log/',
      expect.objectContaining({
        params: { page: 2, page_size: 5 },
        signal: expect.any(AbortSignal),
      }),
    ]);
    expect(screen.getByTestId('audit-next-page')).not.toBeDisabled();

    fireEvent.click(screen.getByTestId('audit-previous-page'));
    expect(await screen.findByTestId('audit-page-status')).toHaveTextContent(
      'Page 1 of 11'
    );
  });

  it('loads every audit page with View all and restores pagination when toggled back', async () => {
    const row = (id: number) => ({
      id,
      ticket_number: `INC-20261104-${String(id).padStart(4, '0')}`,
      action: 'TICKET_CREATED',
      field: 'ticket',
      new_value: `INC-20261104-${String(id).padStart(4, '0')}`,
      created_at: `2026-11-04T10:${String(id % 60).padStart(2, '0')}:00Z`,
    });
    const get = vi.spyOn(apiClient, 'get').mockImplementation(
      (async (
        url: string,
        config?: { params?: { page?: number; page_size?: number } }
      ) => {
        if (url === '/audit-log/actions/') {
          return { data: { actions: [] } };
        }
        if (url === '/audit-log/actors/') {
          return { data: { actors: [] } };
        }

        const page = config?.params?.page ?? 1;
        const pageSize = config?.params?.page_size ?? 5;
        const start = (page - 1) * pageSize + 1;
        const end = Math.min(start + pageSize - 1, 101);
        return {
          data: {
            count: 101,
            results: Array.from({ length: end - start + 1 }, (_, index) =>
              row(start + index)
            ),
          },
        };
      }) as never
    );

    renderPage();

    await waitFor(() =>
      expect(screen.getAllByTestId('audit-entry')).toHaveLength(5)
    );
    fireEvent.click(screen.getByTestId('audit-view-all'));
    await waitFor(() =>
      expect(screen.getAllByTestId('audit-entry')).toHaveLength(101)
    );
    expect(screen.queryByTestId('audit-next-page')).not.toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      '/audit-log/',
      expect.objectContaining({
        params: { page: 2, page_size: 100 },
      })
    );

    fireEvent.click(screen.getByRole('button', { name: 'Show paginated' }));
    await waitFor(() =>
      expect(screen.getAllByTestId('audit-entry')).toHaveLength(5)
    );
    expect(screen.getByTestId('audit-next-page')).toBeInTheDocument();
    expect(await screen.findByTestId('audit-page-status')).toHaveTextContent(
      'Page 1 of 21'
    );
  });

  it('opens a read-only detail view for an audit record', async () => {
    renderPage();

    await screen.findAllByTestId('audit-entry');
    fireEvent.click(screen.getAllByTestId('audit-view-details')[0]);

    const dialog = screen.getByRole('dialog', { name: 'Audit record details' });
    expect(dialog).toHaveTextContent('server-2');
    expect(dialog).toHaveTextContent('Officer B');
    expect(dialog).toHaveTextContent('INC-20261104-0011');
    expect(dialog).toHaveTextContent('Status changed');
    expect(dialog).toHaveTextContent('Pending');
    expect(dialog).toHaveTextContent('In Progress');
    expect(dialog).toHaveTextContent('Moved to In Progress');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(
      screen.queryByRole('dialog', { name: 'Audit record details' })
    ).not.toBeInTheDocument();
  });

  it('loads the backend action, actor, and record-detail endpoints', async () => {
    const get = vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/audit-log/actions/') {
        return Promise.resolve({
          data: [{ value: 'custom_action', label: 'Custom action' }],
        }) as never;
      }
      if (url === '/audit-log/actors/') {
        return Promise.resolve({ data: ['Backend actor'] }) as never;
      }
      if (url === '/audit-log/2/') {
        return Promise.resolve({
          data: {
            id: 2,
            ticket_reference: 'INC-20261104-0011',
            action: 'status_change',
            actor_name: 'Officer B',
            summary: 'Full detail from the backend',
            created_at: '2026-11-04T10:30:00Z',
          },
        }) as never;
      }
      return Promise.resolve({
        data: {
          count: 4,
          results: [
            {
              id: 2,
              ticket_reference: 'INC-20261104-0011',
              action: 'status_change',
              actor_name: 'Officer B',
              summary: 'Moved to In Progress',
              created_at: '2026-11-04T10:30:00Z',
            },
          ],
        },
      }) as never;
    });

    renderPage();

    await screen.findAllByTestId('audit-entry');
    expect(
      within(screen.getByTestId('audit-action-filter')).getByRole('option', {
        name: 'Custom action',
      })
    ).toBeInTheDocument();
    expect(
      within(screen.getByTestId('audit-actor-filter')).getByRole('option', {
        name: 'Backend actor',
      })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('audit-view-details'));
    expect(
      await screen.findByText('Full detail from the backend')
    ).toBeInTheDocument();
    expect(get.mock.calls).toContainEqual([
      '/audit-log/2/',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    ]);
  });
});
