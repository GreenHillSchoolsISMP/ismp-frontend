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

/** Only the calls the dashboard and the incident page make are answered. */
const mockGets = (notes: unknown[] = []) =>
  vi.spyOn(apiClient, 'get').mockImplementation((async (url: string) => {
    if (url === '/technician/queue/') return { data: queueWithTechnicians };
    if (url === '/departments/') return { data: SERVER_DEPARTMENTS };
    if (url.endsWith('/eligible-technicians/')) {
      return { data: { ticket_number: '', technicians: OFFICERS } };
    }
    if (url.endsWith('/notes/')) return { data: notes };
    throw new Error('not mocked in this test');
  }) as never);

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
          state: { incidents: INITIAL_INCIDENTS, tickets: RECENT_TICKETS },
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

  it('opens the unassigned incidents and assigns one to a selected technician', async () => {
    await renderDashboard();

    fireEvent.click(screen.getByRole('button', { name: 'Assign Technician' }));

    const dialog = screen.getByRole('dialog', { name: 'Assign an unassigned incident' });
    const incident = INITIAL_INCIDENTS.find((item) => !item.assigneeId)!;
    expect(within(dialog).getByTestId(`unassigned-incident-${incident.id}`)).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText(`Technician for ${incident.id}`), {
      target: { value: 't3' },
    });
    fireEvent.click(within(dialog).getByTestId(`assign-incident-${incident.id}`));

    expect(within(screen.getByTestId(`incident-row-${incident.id}`)).getByText('Sharon M.')).toBeInTheDocument();
    expect(within(dialog).queryByTestId(`unassigned-incident-${incident.id}`)).not.toBeInTheDocument();
    expect(screen.getByText(`${incident.id} assigned to Sharon M.`, { exact: false })).toBeInTheDocument();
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

  it('allows the supervisor to approve minor expenditures', async () => {
    await renderDashboard();
    const firstId = INITIAL_INCIDENTS[0].id;

    fireEvent.click(screen.getByTestId(`actions-${firstId}`));
    fireEvent.change(screen.getByTestId(`incident-action-comment-${firstId}`), {
      target: { value: 'The requested replacement is approved.' },
    });
    fireEvent.click(screen.getByTestId(`detail-approve-expenditure-${firstId}`));
    expect(screen.getByText(/Expenditure approved for/i)).toBeInTheDocument();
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
      const { dialog } = await openTransfer();

      fireEvent.click(within(dialog).getByTestId('transfer-confirm'));
      expect(within(dialog).getByText('Pick a different department.')).toBeInTheDocument();
      expect(within(dialog).getByText(/at least 10 characters/i)).toBeInTheDocument();
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('moves the incident, clears the assignee and logs the reason', async () => {
      const { incident, dialog } = await openTransfer();

      fireEvent.change(within(dialog).getByTestId('transfer-department'), { target: { value: 'Security' } });
      fireEvent.change(within(dialog).getByTestId('transfer-reason'), {
        target: { value: 'This is a physical access issue.' },
      });
      fireEvent.click(within(dialog).getByTestId('transfer-confirm'));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByTestId('incident-page')).toHaveTextContent('Security');
      expect(screen.getByTestId('incident-page')).toHaveTextContent(NO_CAMPUS);
      expect(screen.getByTestId('incident-page')).toHaveTextContent('This is a physical access issue.');
      expect(document.querySelector('.gh-toast-container')).toHaveTextContent(
        `${incident.id} transferred to Security, ${NO_CAMPUS}`
      );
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
      const incident = INITIAL_INCIDENTS[0];
      fireEvent.click(screen.getByTestId(`actions-${incident.id}`));
      fireEvent.click(screen.getByTestId(`detail-transfer-${incident.id}`));
      const dialog = screen.getByRole('dialog');
      await within(dialog).findByRole('option', { name: 'Security' });
      fireEvent.change(within(dialog).getByTestId('transfer-department'), { target: { value: 'Security' } });
      fireEvent.change(within(dialog).getByTestId('transfer-reason'), {
        target: { value: 'This is a physical access issue.' },
      });
      fireEvent.click(within(dialog).getByTestId('transfer-confirm'));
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