import { render, screen, fireEvent, within, cleanup, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { apiClient } from '../../api/client';
import { SupervisorDashboard } from './supervisorDashboard';
import { clearTicketMovements } from '../../utils/ticketMovements';
import { TicketMovements } from '../TicketMovements/TicketMovements';
import { SlaEscalations } from '../SlaEscalations/SlaEscalations';
import {
  INITIAL_INCIDENTS,
  RECENT_TICKETS,
  TECHNICIANS,
} from '../../test/sampleTickets';
import { queueAnswer, queueItem } from './queueFixtures';
import { NO_CAMPUS } from '../../utils/campus';
import { RoleProvider } from '../../test/RoleProvider';

const OFFICERS = [
  { technician_id: 3, name: 'Sharon M.', active_ticket_count: 2 },
  { technician_id: 4, name: 'Brian K.', active_ticket_count: 0 },
];

/**
 * The people tickets can be assigned to are the ones the server reports as
 * holding tickets, so the queue answer carries one ticket for each of them.
 */
const queueWithTechnicians = queueAnswer(
  TECHNICIANS.map((technician) =>
    queueItem({
      ticket_number: `INC-HELD-${technician.id}`,
      assigned_to_id: technician.id as unknown as number,
      assigned_to_name: technician.name,
    })
  )
);

/** The departments the server has: the transfer dialog offers exactly these. */
const SERVER_DEPARTMENTS = ['ICT', 'Security', 'Administration'].map((name, index) => ({
  id: index + 1,
  name,
  short_name: name,
}));

const UNASSIGNED_ID = 'INC-FREE-1';
const unassignedQueue = queueAnswer([
  queueItem({
    ticket_number: UNASSIGNED_ID,
    title: 'Projector not working',
    assigned_to_id: null as never,
    assigned_to_name: '',
  }),
  // The server should not send this one, and the dialog hides it if it does.
  queueItem({
    ticket_number: 'INC-HELD-3',
    assigned_to_id: 3 as never,
    assigned_to_name: 'Sharon M.',
  }),
]);

const SERVER_CATEGORIES = [
  { id: 21, name: 'Access Control', description: '', department: 2, department_name: 'Security' },
];
const SERVER_SUBCATEGORIES = [
  { id: 31, name: 'Door access', priority: 'P3', sla: '1 day', description: '', category: 21 },
];

interface GetOptions {
  /** `empty` answers no unassigned incidents. */
  unassigned?: 'items' | 'empty';
  /** How many unassigned-queue calls fail before one succeeds. */
  unassignedFailures?: number;
  exportFails?: boolean;
}

/** Only the calls the dashboard and the incident page make are answered. */
const mockGets = (notes: unknown[] = [], options: GetOptions = {}) => {
  let failuresLeft = options.unassignedFailures ?? 0;
  return vi.spyOn(apiClient, 'get').mockImplementation((async (
    url: string,
    config?: { params?: Record<string, unknown> }
  ) => {
    if (url === '/technician/queue/') {
      if (config?.params?.assigned === 'unassigned') {
        if (failuresLeft > 0) {
          failuresLeft -= 1;
          throw new Error('queue down');
        }
        return { data: options.unassigned === 'empty' ? queueAnswer([]) : unassignedQueue };
      }
      return { data: queueWithTechnicians };
    }
    if (url === '/technician/tickets/export/') {
      if (options.exportFails) throw new Error('export down');
      return { data: new Blob(['ticket_number\n']) };
    }
    if (url === '/departments/') return { data: SERVER_DEPARTMENTS };
    if (/subcategories/.test(url)) return { data: SERVER_SUBCATEGORIES };
    if (/categories/.test(url)) return { data: SERVER_CATEGORIES };
    if (url.endsWith('/eligible-technicians/')) {
      return { data: { ticket_number: '', technicians: OFFICERS } };
    }
    if (url.endsWith('/notes/')) return { data: notes };
    throw new Error('not mocked in this test');
  }) as never);
};

const reassignAnswer = (ticketNumber: string) => ({
  data: {
    ticket_number: ticketNumber,
    kind: 'incident',
    status: 'IN_PROGRESS',
    assigned_to_id: 3,
    assigned_to_name: 'Sharon M.',
    accepted_at: null,
    last_updated: '2026-11-17T10:00:00Z',
  },
});

const ticketUrl = (id: string, tail: string) =>
  `/technician/tickets/${encodeURIComponent(id)}/${tail}/`;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

beforeEach(() => {
  mockGets();
});

const renderDashboardNow = (path = '/dashboard', role = 'Department Supervisor') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter
      initialEntries={[
        {
          pathname: path,
          state: {
            incidents: INITIAL_INCIDENTS.map((incident) => ({ ...incident, campusId: 1 })),
            tickets: RECENT_TICKETS,
          },
        },
      ]}
    >
      <RoleProvider role={role}>
        <Routes>
          <Route path="/dashboard" element={<SupervisorDashboard />} />
          <Route path="/incidents/:incidentId" element={<SupervisorDashboard />} />
          <Route path="/dashboard/tickets/:ticketId" element={<SupervisorDashboard />} />
          <Route path="/sla-escalations" element={<SlaEscalations />} />
        </Routes>
      </RoleProvider>
    </MemoryRouter>
    </QueryClientProvider>,
  );

const renderDashboard = async (path = '/dashboard', role = 'Department Supervisor') => {
  const view = renderDashboardNow(path, role);
  // Let the queue answer arrive, so the real technicians are known.
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return view;
};

const page = () => screen.getByTestId('incident-page');

describe('Supervisor Dashboard - Tier 2 Functionality', () => {

  it('loads active incidents newest first', async () => {
    await renderDashboard();

    expect(apiClient.get).toHaveBeenCalledWith(
      '/technician/queue/',
      expect.objectContaining({
        params: {
          kind: 'incident',
          state: 'OPEN,IN_PROGRESS',
          ordering: '-created_at',
          page: 1,
          page_size: 10,
        },
      })
    );
  });

  it('navigates to the escalation page and displays escalated incidents in a card', async () => {
    await renderDashboard();

    fireEvent.click(screen.getByRole('button', { name: 'SLA Escalation Queue' }));

    const incident = INITIAL_INCIDENTS.find((item) => item.escalated)!;
    const row = screen.getByTestId(`escalation-row-${incident.id}`);

    expect(screen.getByRole('heading', { name: 'SLA Escalation Queue' })).toBeInTheDocument();
    expect(within(row).getByText(incident.id)).toBeInTheDocument();
    expect(within(row).getByText(incident.description!)).toBeInTheDocument();
    expect(within(row).getByText(incident.resolutionTarget!)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  describe('assigning from the Assign dialog', () => {
    const openDialog = () => {
      fireEvent.click(screen.getByRole('button', { name: 'Assign Technician' }));
      return screen.getByRole('dialog', { name: 'Assign an unassigned incident' });
    };

    it('lists the unassigned incidents and assigns one through the server', async () => {
      const post = vi.spyOn(apiClient, 'post').mockResolvedValue(reassignAnswer(UNASSIGNED_ID) as never);
      await renderDashboard();
      const dialog = openDialog();

      const row = await within(dialog).findByTestId(`unassigned-incident-${UNASSIGNED_ID}`);
      expect(within(dialog).queryByTestId('unassigned-incident-INC-HELD-3')).not.toBeInTheDocument();
      await within(row).findByRole('option', { name: /Sharon M\. \(2 active\)/ });

      fireEvent.change(within(row).getByLabelText(`Technician for ${UNASSIGNED_ID}`), {
        target: { value: '3' },
      });
      fireEvent.click(within(dialog).getByTestId(`assign-incident-${UNASSIGNED_ID}`));

      await waitFor(() =>
        expect(post).toHaveBeenCalledWith(ticketUrl(UNASSIGNED_ID, 'reassign'), {
          technician_id: 3,
          reason: 'Assigned from the unassigned queue',
        })
      );
      await waitFor(() =>
        expect(within(dialog).queryByTestId(`unassigned-incident-${UNASSIGNED_ID}`)).not.toBeInTheDocument()
      );
      expect(screen.getByText(`${UNASSIGNED_ID} assigned to Sharon M.`, { exact: false })).toBeInTheDocument();
    });

    it('keeps the row and says so when the server refuses', async () => {
      vi.spyOn(apiClient, 'post').mockRejectedValue(new Error('refused'));
      await renderDashboard();
      const dialog = openDialog();

      const row = await within(dialog).findByTestId(`unassigned-incident-${UNASSIGNED_ID}`);
      await within(row).findByRole('option', { name: /Sharon M\./ });
      fireEvent.change(within(row).getByLabelText(`Technician for ${UNASSIGNED_ID}`), {
        target: { value: '3' },
      });
      fireEvent.click(within(dialog).getByTestId(`assign-incident-${UNASSIGNED_ID}`));

      await waitFor(() =>
        expect(document.querySelector('.gh-toast-container')).not.toBeEmptyDOMElement()
      );
      expect(within(dialog).getByTestId(`unassigned-incident-${UNASSIGNED_ID}`)).toBeInTheDocument();
    });

    it('shows a loading state, then the empty state', async () => {
      mockGets([], { unassigned: 'empty' });
      await renderDashboard();
      const dialog = openDialog();

      expect(within(dialog).getByRole('status')).toHaveTextContent(/Loading unassigned incidents/i);
      expect(await within(dialog).findByText('There are no unassigned incidents right now.')).toBeInTheDocument();
    });

    it('shows an error with Retry, and Retry loads the list', async () => {
      mockGets([], { unassignedFailures: 1 });
      await renderDashboard();
      const dialog = openDialog();

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(/Could not load unassigned incidents/i);
      fireEvent.click(within(dialog).getByRole('button', { name: 'Retry' }));
      expect(await within(dialog).findByTestId(`unassigned-incident-${UNASSIGNED_ID}`)).toBeInTheDocument();
    });
  });

  describe('exporting the report', () => {
    const stubDownload = () => {
      const createUrl = vi.fn(() => 'blob:report');
      const revokeUrl = vi.fn();
      Object.assign(URL, { createObjectURL: createUrl, revokeObjectURL: revokeUrl });
      const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
      return { createUrl, revokeUrl, click };
    };

    it.each([
      ['csv', 'export-csv', 'CSV'],
      ['xlsx', 'export-xlsx', 'XLSX'],
    ])('downloads %s from the server and says so', async (format, testId, label) => {
      const { createUrl, click } = stubDownload();
      const get = mockGets();
      await renderDashboard();

      fireEvent.click(screen.getByRole('button', { name: /Export Report/ }));
      fireEvent.click(screen.getByTestId(testId));

      await waitFor(() => expect(click).toHaveBeenCalled());
      expect(createUrl).toHaveBeenCalledWith(expect.any(Blob));
      expect(get).toHaveBeenCalledWith(
        '/technician/tickets/export/',
        expect.objectContaining({ params: { export_format: format }, responseType: 'blob' })
      );
      expect(await screen.findByText(`Report exported as ${label}`)).toBeInTheDocument();
    });

    it('says so when the export fails and downloads nothing', async () => {
      const { click } = stubDownload();
      mockGets([], { exportFails: true });
      await renderDashboard();

      fireEvent.click(screen.getByRole('button', { name: /Export Report/ }));
      fireEvent.click(screen.getByTestId('export-csv'));

      expect(await screen.findByText(/Export failed/)).toBeInTheDocument();
      expect(click).not.toHaveBeenCalled();
    });
  });

  describe('reassigning through the server', () => {
    it('sends the chosen officer and the reason, then shows the new assignee', async () => {
      const firstId = INITIAL_INCIDENTS[0].id;
      const post = vi.spyOn(apiClient, 'post').mockResolvedValue(reassignAnswer(firstId) as never);
      await renderDashboard();

      expect(within(screen.getByTestId(`incident-row-${firstId}`)).getAllByRole('cell')[6])
        .toHaveTextContent('Daniel O.');

      fireEvent.click(screen.getByTestId(`actions-${firstId}`));
      await within(page()).findByRole('option', { name: /Sharon M\. \(2 active\)/ });

      fireEvent.change(within(page()).getByTestId(`detail-assignee-${firstId}`), {
        target: { value: '3' },
      });
      fireEvent.change(within(page()).getByTestId(`incident-action-comment-${firstId}`), {
        target: { value: 'Covering the ICT shift.' },
      });
      fireEvent.click(within(page()).getByTestId(`detail-assign-confirm-${firstId}`));

      await waitFor(() =>
        expect(post).toHaveBeenCalledWith(ticketUrl(firstId, 'reassign'), {
          technician_id: 3,
          reason: 'Covering the ICT shift.',
        })
      );
      expect(await screen.findByText(`${firstId} assigned to Sharon M.`, { exact: false }))
        .toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Back to incidents' }));
      expect(within(screen.getByTestId(`incident-row-${firstId}`)).getAllByRole('cell')[6])
        .toHaveTextContent('Sharon M.');
    });

    it('asks for a reason and sends nothing without one', async () => {
      const firstId = INITIAL_INCIDENTS[0].id;
      const post = vi.spyOn(apiClient, 'post').mockResolvedValue(reassignAnswer(firstId) as never);
      await renderDashboard();

      fireEvent.click(screen.getByTestId(`actions-${firstId}`));
      await within(page()).findByRole('option', { name: /Sharon M\./ });
      fireEvent.change(within(page()).getByTestId(`detail-assignee-${firstId}`), {
        target: { value: '3' },
      });
      fireEvent.click(within(page()).getByTestId(`detail-assign-confirm-${firstId}`));

      expect(await within(page()).findByText(/Enter a reason first/i)).toBeInTheDocument();
      expect(post).not.toHaveBeenCalled();
    });

    it('keeps the current assignee when the server refuses', async () => {
      const firstId = INITIAL_INCIDENTS[0].id;
      const post = vi.spyOn(apiClient, 'post').mockRejectedValue(new Error('refused'));
      await renderDashboard();

      fireEvent.click(screen.getByTestId(`actions-${firstId}`));
      await within(page()).findByRole('option', { name: /Sharon M\./ });
      fireEvent.change(within(page()).getByTestId(`detail-assignee-${firstId}`), {
        target: { value: '3' },
      });
      fireEvent.change(within(page()).getByTestId(`incident-action-comment-${firstId}`), {
        target: { value: 'Covering the ICT shift.' },
      });
      fireEvent.click(within(page()).getByTestId(`detail-assign-confirm-${firstId}`));

      await waitFor(() => expect(post).toHaveBeenCalled());
      await waitFor(() =>
        expect(document.querySelector('.gh-toast-container')).not.toBeEmptyDOMElement()
      );
      fireEvent.click(screen.getByRole('button', { name: 'Back to incidents' }));
      expect(within(screen.getByTestId(`incident-row-${firstId}`)).getAllByRole('cell')[6])
        .toHaveTextContent('Daniel O.');
    });
  });

  describe('changing priority through the server', () => {
    it('sends the P-code and the reason, then shows the new priority', async () => {
      const firstId = INITIAL_INCIDENTS[0].id;
      const patch = vi.spyOn(apiClient, 'patch').mockResolvedValue({ data: {} } as never);
      await renderDashboard();

      fireEvent.click(screen.getByTestId(`actions-${firstId}`));
      fireEvent.change(screen.getByTestId(`incident-action-comment-${firstId}`), {
        target: { value: 'Priority raised due to widespread impact.' },
      });
      fireEvent.change(screen.getByTestId(`detail-priority-${firstId}`), {
        target: { value: 'High' },
      });

      await waitFor(() =>
        expect(patch).toHaveBeenCalledWith(ticketUrl(firstId, 'priority'), {
          value: 'P2',
          reason: 'Priority raised due to widespread impact.',
        })
      );
      await waitFor(() =>
        expect(within(page()).getByTestId(`detail-priority-${firstId}`)).toHaveValue('High')
      );
    });

    it('asks for a reason and sends nothing without one', async () => {
      const firstId = INITIAL_INCIDENTS[0].id;
      const patch = vi.spyOn(apiClient, 'patch').mockResolvedValue({ data: {} } as never);
      await renderDashboard();

      fireEvent.click(screen.getByTestId(`actions-${firstId}`));
      fireEvent.change(screen.getByTestId(`detail-priority-${firstId}`), {
        target: { value: 'High' },
      });

      expect(await within(page()).findByText(/Enter a reason first/i)).toBeInTheDocument();
      expect(patch).not.toHaveBeenCalled();
      expect(within(page()).getByTestId(`detail-priority-${firstId}`)).toHaveValue(
        INITIAL_INCIDENTS[0].priority
      );
    });

    it('keeps the old priority when the server refuses', async () => {
      const firstId = INITIAL_INCIDENTS[0].id;
      const patch = vi.spyOn(apiClient, 'patch').mockRejectedValue(new Error('refused'));
      await renderDashboard();

      fireEvent.click(screen.getByTestId(`actions-${firstId}`));
      fireEvent.change(screen.getByTestId(`incident-action-comment-${firstId}`), {
        target: { value: 'Raised because many classes are affected.' },
      });
      fireEvent.change(screen.getByTestId(`detail-priority-${firstId}`), {
        target: { value: 'Low' },
      });

      await waitFor(() => expect(patch).toHaveBeenCalled());
      await waitFor(() =>
        expect(document.querySelector('.gh-toast-container')).not.toBeEmptyDOMElement()
      );
      expect(within(page()).getByTestId(`detail-priority-${firstId}`)).toHaveValue(
        INITIAL_INCIDENTS[0].priority
      );
    });
  });

  it.each([
    'Staff',
    'Teacher',
    'Student',
    'Parent',
    'Campus Action Officer',
    'Department Supervisor',
    'Department Head',
    'Administrator',
  ])('does not offer Approve Expenditure to a %s', async (role) => {
    const firstId = INITIAL_INCIDENTS[0].id;
    await renderDashboard(`/incidents/${firstId}`, role);

    const actions = within(page()).getByRole('region', { name: 'Incident actions' });
    expect(
      within(actions).queryByRole('button', { name: /Approve Expenditure/i })
    ).not.toBeInTheDocument();
    expect(
      within(actions).queryByTestId(`detail-approve-expenditure-${firstId}`)
    ).not.toBeInTheDocument();
  });

  describe('escalating through the server', () => {
    it('escalates with the reason and hides the button afterwards', async () => {
      const firstId = INITIAL_INCIDENTS[0].id;
      const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: {} } as never);
      await renderDashboard();

      fireEvent.click(screen.getByTestId(`actions-${firstId}`));
      fireEvent.change(screen.getByTestId(`incident-action-comment-${firstId}`), {
        target: { value: 'The incident is at risk of breaching its SLA.' },
      });
      fireEvent.click(screen.getByTestId(`detail-escalate-${firstId}`));

      await waitFor(() =>
        expect(post).toHaveBeenCalledWith(
          ticketUrl(firstId, 'escalate'),
          { reason: 'The incident is at risk of breaching its SLA.' },
          expect.anything()
        )
      );
      expect(await screen.findByText(`${firstId} escalated`, { exact: false })).toBeInTheDocument();
      expect(screen.queryByTestId(`detail-escalate-${firstId}`)).not.toBeInTheDocument();
    });

    it('asks for a reason and sends nothing without one', async () => {
      const firstId = INITIAL_INCIDENTS[0].id;
      const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: {} } as never);
      await renderDashboard();

      fireEvent.click(screen.getByTestId(`actions-${firstId}`));
      fireEvent.click(screen.getByTestId(`detail-escalate-${firstId}`));

      expect(await within(page()).findByText(/Enter a reason first/i)).toBeInTheDocument();
      expect(post).not.toHaveBeenCalled();
    });
  });

  it('opens the incident detail page and shows its available actions from the table Open button', async () => {
    await renderDashboard();
    const firstId = INITIAL_INCIDENTS[0].id;

    fireEvent.click(screen.getByTestId(`actions-${firstId}`));

    expect(within(page()).getByRole('heading', { name: firstId })).toBeInTheDocument();
    expect(within(page()).getByText(INITIAL_INCIDENTS[0].title)).toBeInTheDocument();
    // The title row reads like the officer's page: a label that is bigger than its words.
    expect(within(page()).getByText('Incident title')).toHaveClass('co-ticket-title-label');
    expect(within(page()).getByText(INITIAL_INCIDENTS[0].title)).toHaveClass('co-ticket-title-text');
    expect(within(page()).getByText('Ticket')).toBeInTheDocument();
    expect(within(page()).getByTestId(`detail-escalate-${firstId}`)).toBeInTheDocument();
    expect(within(page()).getByTestId(`detail-assignee-${firstId}`)).toBeInTheDocument();
    expect(within(page()).getByTestId(`detail-priority-${firstId}`)).toBeInTheDocument();
    expect(within(page()).getByRole('heading', { name: 'Work notes' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Back to incidents' }));
    expect(screen.getByTestId(`incident-row-${firstId}`)).toBeInTheDocument();
  });

  it('opens incident details from the ticket and supports review from the detail actions', async () => {
    await renderDashboard();
    const incident = INITIAL_INCIDENTS.find((item) => item.sla === 'Needs Review')!;

    fireEvent.click(screen.getByTestId(`view-incident-title-${incident.id}`));

    expect(within(page()).getByRole('heading', { name: incident.id })).toBeInTheDocument();
    expect(within(page()).getByText('Needs Review')).toBeInTheDocument();

    fireEvent.change(within(page()).getByTestId(`incident-action-comment-${incident.id}`), {
      target: { value: 'Checking the reporter details before proceeding.' },
    });
    fireEvent.click(within(page()).getByTestId(`detail-review-${incident.id}`));

    expect(within(page()).getByText('On Track')).toBeInTheDocument();
    expect(screen.getByText(`${incident.id} marked as reviewed`, { exact: false })).toBeInTheDocument();
    expect(within(page()).getByText('Checking the reporter details before proceeding.')).toBeInTheDocument();
  });

  describe('work notes', () => {
    it('shows the notes the server holds and adds a new one', async () => {
      const firstId = INITIAL_INCIDENTS[0].id;
      mockGets([
        {
          id: 1,
          body: 'Spoke to the teacher.',
          author_id: 9,
          author_name: 'Grace K.',
          created_at: '2026-11-17T08:00:00Z',
        },
      ]);
      const post = vi.spyOn(apiClient, 'post').mockResolvedValue({
        data: {
          id: 2,
          body: 'Technician is on the way.',
          author_id: 7,
          author_name: 'Supervisor',
          created_at: '2026-11-17T09:00:00Z',
        },
      } as never);
      await renderDashboard();

      fireEvent.click(screen.getByTestId(`actions-${firstId}`));
      expect(await within(page()).findByText('Spoke to the teacher.')).toBeInTheDocument();

      fireEvent.change(within(page()).getByTestId(`incident-note-${firstId}`), {
        target: { value: 'Technician is on the way.' },
      });
      fireEvent.click(within(page()).getByTestId(`incident-note-save-${firstId}`));

      expect(await within(page()).findByText('Technician is on the way.')).toBeInTheDocument();
      expect(post).toHaveBeenCalledWith(ticketUrl(firstId, 'notes'), {
        body: 'Technician is on the way.',
      });
    });
  });

  describe('what each role can do on an incident', () => {
    const assigned = INITIAL_INCIDENTS[0];

    it('lets a department head assign and change priority, but not escalate', async () => {
      await renderDashboard('/dashboard', 'Department Head');
      fireEvent.click(screen.getByTestId(`actions-${assigned.id}`));

      expect(within(page()).getByTestId(`detail-assignee-${assigned.id}`)).toBeInTheDocument();
      expect(within(page()).getByTestId(`detail-priority-${assigned.id}`)).toBeInTheDocument();
      expect(within(page()).queryByTestId(`detail-escalate-${assigned.id}`)).not.toBeInTheDocument();
    });

    it('lets an administrator assign a ticket nobody holds', async () => {
      const unassigned = INITIAL_INCIDENTS.find((item) => !item.assigneeId)!;
      await renderDashboard('/dashboard', 'Administrator');
      fireEvent.click(screen.getByTestId(`actions-${unassigned.id}`));

      expect(within(page()).getByTestId(`detail-assignee-${unassigned.id}`)).toBeInTheDocument();
      expect(within(page()).getByLabelText(/^Assign to/)).toBeInTheDocument();
      expect(within(page()).queryByTestId(`detail-priority-${unassigned.id}`)).not.toBeInTheDocument();
      expect(within(page()).queryByTestId(`detail-escalate-${unassigned.id}`)).not.toBeInTheDocument();
    });

    it('keeps an administrator from reassigning a ticket that already has an assignee', async () => {
      await renderDashboard('/dashboard', 'Administrator');
      fireEvent.click(screen.getByTestId(`actions-${assigned.id}`));

      expect(within(page()).queryByTestId(`detail-assignee-${assigned.id}`)).not.toBeInTheDocument();
      expect(within(page()).getByTestId(`detail-transfer-${assigned.id}`)).toBeInTheDocument();
    });
  });

  it('opens recent ticket details and assigns it to a technician from the summary', async () => {
    const ticketId = RECENT_TICKETS[0].id;
    await renderDashboard(`/dashboard/tickets/${ticketId}`);
    const ticketPage = () => screen.getByTestId('recent-ticket-page');

    expect(within(ticketPage()).getByRole('heading', { name: ticketId })).toBeInTheDocument();
    expect(within(ticketPage()).getByText(RECENT_TICKETS[0].reportedBy)).toBeInTheDocument();
    expect(within(ticketPage()).getByText(RECENT_TICKETS[0].description)).toBeInTheDocument();
    expect(within(ticketPage()).getByRole('heading', { name: 'Actions' })).toBeInTheDocument();
    expect(within(ticketPage()).getByTestId(`detail-escalate-ticket-${ticketId}`)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.change(within(ticketPage()).getByTestId(`ticket-action-comment-${ticketId}`), {
      target: { value: 'Assigning this to the technician covering the library.' },
    });
    fireEvent.click(within(ticketPage()).getByTestId(`detail-assign-ticket-${ticketId}-t2`));

    expect(screen.getByText(`${ticketId} assigned to Grace K.`, { exact: false })).toBeInTheDocument();
    expect(within(ticketPage()).getByTestId(`detail-assign-ticket-${ticketId}-t2`)).toHaveAttribute('aria-pressed', 'true');
    expect(within(ticketPage()).getByText('Assigning this to the technician covering the library.')).toBeInTheDocument();
  });

  it('changes a recent ticket priority from its summary', async () => {
    const ticketId = RECENT_TICKETS[0].id;
    await renderDashboard(`/dashboard/tickets/${ticketId}`);

    fireEvent.change(screen.getByTestId(`ticket-action-comment-${ticketId}`), {
      target: { value: 'Raised because multiple classes are affected.' },
    });
    fireEvent.change(screen.getByTestId(`detail-ticket-priority-${ticketId}`), {
      target: { value: 'Critical' },
    });

    expect(within(screen.getByTestId('recent-ticket-page')).getByTestId(`detail-ticket-priority-${ticketId}`)).toHaveValue('Critical');
    expect(screen.getByText(`${ticketId} priority set to Critical`, { exact: false })).toBeInTheDocument();
  });

  it('escalates a recent ticket from its summary', async () => {
    const ticketId = RECENT_TICKETS[0].id;
    await renderDashboard(`/dashboard/tickets/${ticketId}`);

    fireEvent.change(screen.getByTestId(`ticket-action-comment-${ticketId}`), {
      target: { value: 'Escalating because the outage is ongoing.' },
    });
    fireEvent.click(screen.getByTestId(`detail-escalate-ticket-${ticketId}`));

    expect(within(screen.getByTestId('recent-ticket-page')).getByTestId(`ticket-escalation-tier-${ticketId}`))
      .toHaveTextContent('Tier 3');
    expect(screen.getByText(`${ticketId} escalated to Tier 3`, { exact: false })).toBeInTheDocument();
    expect(within(screen.getByTestId('recent-ticket-page')).getByText('Escalating because the outage is ongoing.')).toBeInTheDocument();
  });

  it('returns to the dashboard from the recent ticket detail page', async () => {
    const ticketId = RECENT_TICKETS[0].id;
    await renderDashboard(`/dashboard/tickets/${ticketId}`);

    const ticketPage = screen.getByTestId('recent-ticket-page');
    expect(within(ticketPage).getByRole('heading', { name: ticketId })).toBeInTheDocument();
    expect(within(ticketPage).getByText(RECENT_TICKETS[0].reportedBy)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Back to dashboard' }));
    expect(screen.getByRole('heading', { name: 'Active Incidents' })).toBeInTheDocument();
  });

  /** Pick Security, then the category and subcategory the server offers for it. */
  const fillTransferForm = async (dialog: HTMLElement) => {
    fireEvent.change(within(dialog).getByTestId('transfer-department'), { target: { value: 'Security' } });
    await within(dialog).findByRole('option', { name: 'Access Control' });
    fireEvent.change(within(dialog).getByTestId('transfer-category'), { target: { value: '21' } });
    await within(dialog).findByRole('option', { name: 'Door access' });
    fireEvent.change(within(dialog).getByTestId('transfer-subcategory'), { target: { value: '31' } });
    fireEvent.change(within(dialog).getByTestId('transfer-reason'), {
      target: { value: 'This is a physical access issue.' },
    });
  };

  describe('transferring a ticket', () => {
    const openTransfer = async () => {
      await renderDashboard();
      const incident = INITIAL_INCIDENTS[0];
      fireEvent.click(screen.getByTestId(`actions-${incident.id}`));
      fireEvent.click(screen.getByTestId(`detail-transfer-${incident.id}`));
      const dialog = screen.getByRole('dialog', { name: `Transfer ${incident.id}` });
      // The destinations are the departments the server has, so wait for them.
      await within(dialog).findByRole('option', { name: 'Security' });
      return { incident, dialog };
    };

    it('blocks a transfer to the same place or without a reason', async () => {
      const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: {} } as never);
      const { dialog } = await openTransfer();

      fireEvent.click(within(dialog).getByTestId('transfer-confirm'));
      expect(within(dialog).getByText('Pick a different department.')).toBeInTheDocument();
      expect(within(dialog).getByText(/at least 10 characters/i)).toBeInTheDocument();
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(post).not.toHaveBeenCalled();
    });

    it('asks for a category and subcategory once the department changes', async () => {
      const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: {} } as never);
      const { dialog } = await openTransfer();

      expect(within(dialog).queryByTestId('transfer-category')).not.toBeInTheDocument();
      fireEvent.change(within(dialog).getByTestId('transfer-department'), { target: { value: 'Security' } });
      expect(within(dialog).getByTestId('transfer-category')).toBeInTheDocument();
      fireEvent.change(within(dialog).getByTestId('transfer-reason'), {
        target: { value: 'This is a physical access issue.' },
      });
      fireEvent.click(within(dialog).getByTestId('transfer-confirm'));

      expect(within(dialog).getByText('Pick a category.')).toBeInTheDocument();
      expect(within(dialog).getByText('Pick a subcategory.')).toBeInTheDocument();
      expect(post).not.toHaveBeenCalled();
    });

    it('sends the server ids, then moves the incident, clears the assignee and logs the reason', async () => {
      const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: {} } as never);
      const { incident, dialog } = await openTransfer();

      await fillTransferForm(dialog);
      fireEvent.click(within(dialog).getByTestId('transfer-confirm'));

      await waitFor(() =>
        expect(post).toHaveBeenCalledWith(ticketUrl(incident.id, 'transfer'), {
          department_id: 2,
          campus_id: 1,
          reason: 'This is a physical access issue.',
          category_id: 21,
          subcategory_id: 31,
        })
      );
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(screen.getByTestId('incident-page')).toHaveTextContent('Security');
      expect(screen.getByTestId('incident-page')).toHaveTextContent(NO_CAMPUS);
      expect(screen.getByTestId('incident-page')).toHaveTextContent('This is a physical access issue.');
      expect(document.querySelector('.gh-toast-container')).toHaveTextContent(
        `${incident.id} transferred to Security, ${NO_CAMPUS}`
      );
    });

    it('keeps the dialog open and the incident where it was when the server refuses', async () => {
      const post = vi.spyOn(apiClient, 'post').mockRejectedValue(new Error('refused'));
      const { dialog } = await openTransfer();

      await fillTransferForm(dialog);
      fireEvent.click(within(dialog).getByTestId('transfer-confirm'));

      await waitFor(() => expect(post).toHaveBeenCalled());
      await waitFor(() =>
        expect(document.querySelector('.gh-toast-container')).not.toBeEmptyDOMElement()
      );
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByTestId('incident-page')).toHaveTextContent(INITIAL_INCIDENTS[0].department);
      expect(document.querySelector('.gh-toast-container')).not.toHaveTextContent('transferred to');
    });

    it('closes without changes on Escape', async () => {
      await openTransfer();
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  describe('tracking moved tickets', () => {
    beforeEach(clearTicketMovements);

    const transferFirstIncident = async () => {
      vi.spyOn(apiClient, 'post').mockResolvedValue({ data: {} } as never);
      const incident = INITIAL_INCIDENTS[0];
      fireEvent.click(screen.getByTestId(`actions-${incident.id}`));
      fireEvent.click(screen.getByTestId(`detail-transfer-${incident.id}`));
      const dialog = screen.getByRole('dialog');
      await within(dialog).findByRole('option', { name: 'Security' });
      await fillTransferForm(dialog);
      fireEvent.click(within(dialog).getByTestId('transfer-confirm'));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      return incident;
    };

    it('records a transfer in the ticket history', async () => {
      await renderDashboard();
      await transferFirstIncident();

      expect(screen.getByTestId('transfer-notice')).toHaveTextContent(
        `From ICT, ${NO_CAMPUS} to Security, ${NO_CAMPUS}`
      );
      expect(screen.getByTestId('transfer-notice')).toHaveTextContent(
        'Reason: This is a physical access issue.'
      );
      const history = screen.getByTestId('movement-history');
      expect(history).toHaveTextContent('Reason: This is a physical access issue.');
      expect(history).toHaveTextContent(`Transferred · ICT, ${NO_CAMPUS} → Security, ${NO_CAMPUS}`);
      expect(history).not.toHaveTextContent('Reassigned');
      expect(JSON.parse(window.localStorage.getItem('ismp.ticket-movements')!)).toHaveLength(1);
    });

    it('lists every movement on the Ticket Movements page and filters by type', async () => {
      await renderDashboard();
      const incident = await transferFirstIncident();
      cleanup();

      render(
        <MemoryRouter>
          <TicketMovements />
        </MemoryRouter>,
      );
      expect(screen.getByTestId(`movement-row-${incident.id}`)).toHaveTextContent('Security');

      fireEvent.change(screen.getByTestId('movement-filter'), { target: { value: 'reassign' } });
      expect(screen.getByText('No tickets have been transferred or reassigned yet.')).toBeInTheDocument();
    });
  });

});