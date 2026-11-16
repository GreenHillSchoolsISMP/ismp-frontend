import { render, screen, fireEvent, within, cleanup, act } from '@testing-library/react';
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

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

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

beforeEach(() => {
  vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
    if (url === '/technician/queue/') return { data: queueWithTechnicians };
    if (url === '/departments/') return { data: SERVER_DEPARTMENTS };
    throw new Error('not mocked in this test');
  });
});

const renderDashboard = async (path = '/dashboard') => {
  const view = renderDashboardNow(path);
  // Let the queue answer arrive, so the real technicians are known.
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return view;
};

const renderDashboardNow = (path = '/dashboard') =>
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
      <RoleProvider role="Department Supervisor">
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

  it('allows the supervisor to reassign a ticket', async () => {
    await renderDashboard();
    const firstId = INITIAL_INCIDENTS[0].id;

    expect(within(screen.getByTestId(`incident-row-${firstId}`)).getAllByRole('cell')[6])
      .toHaveTextContent('Daniel O.');

    fireEvent.click(screen.getByTestId(`actions-${firstId}`));
    fireEvent.change(screen.getByTestId(`incident-action-comment-${firstId}`), {
      target: { value: 'Assigning to cover the ICT shift.' },
    });
    fireEvent.click(screen.getByTestId(`detail-reassign-${firstId}-t3`));

    fireEvent.click(screen.getByRole('button', { name: 'Back to incidents' }));
    expect(within(screen.getByTestId(`incident-row-${firstId}`)).getAllByRole('cell')[6])
      .toHaveTextContent('Sharon M.');
    expect(document.querySelector('.gh-toast-container')).toHaveTextContent(/reassigned to Sharon M./i);
  });

  it('allows the supervisor to change priority levels', async () => {
    await renderDashboard();
    const firstId = INITIAL_INCIDENTS[0].id;

    fireEvent.click(screen.getByTestId(`actions-${firstId}`));
    fireEvent.change(screen.getByTestId(`incident-action-comment-${firstId}`), {
      target: { value: 'Priority raised due to widespread impact.' },
    });
    fireEvent.change(screen.getByTestId(`detail-priority-${firstId}`), {
      target: { value: 'High' },
    });

    expect(within(screen.getByTestId('incident-page')).getByTestId(`detail-priority-${firstId}`))
      .toHaveValue('High');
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

  it('allows the supervisor to escalate an SLA breach', async () => {
    await renderDashboard();
    const firstId = INITIAL_INCIDENTS[0].id;

    fireEvent.click(screen.getByTestId(`actions-${firstId}`));
    fireEvent.change(screen.getByTestId(`incident-action-comment-${firstId}`), {
      target: { value: 'The incident is at risk of breaching its SLA.' },
    });
    fireEvent.click(screen.getByTestId(`detail-escalate-${firstId}`));

    expect(within(screen.getByTestId('incident-page')).getByText('Breached')).toBeInTheDocument();
    expect(screen.getByText(/escalated to Tier 3/i)).toBeInTheDocument();
  });

  it('opens the incident detail page and shows its available actions from the table Open button', async () => {
    await renderDashboard();
    const firstId = INITIAL_INCIDENTS[0].id;

    fireEvent.click(screen.getByTestId(`actions-${firstId}`));

    const page = screen.getByTestId('incident-page');
    expect(within(page).getByRole('heading', { name: firstId })).toBeInTheDocument();
    expect(within(page).getByText(INITIAL_INCIDENTS[0].title)).toBeInTheDocument();
    expect(within(page).getByTestId(`detail-escalate-${firstId}`)).toBeInTheDocument();
    expect(within(page).getByTestId(`detail-reassign-${firstId}-t3`)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Back to incidents' }));
    expect(screen.getByTestId(`incident-row-${firstId}`)).toBeInTheDocument();
  });

  it('opens incident details from the ticket and supports review from the detail actions', async () => {
    await renderDashboard();
    const incident = INITIAL_INCIDENTS.find((item) => item.sla === 'Needs Review')!;

    fireEvent.click(screen.getByTestId(`view-incident-title-${incident.id}`));

    const page = screen.getByTestId('incident-page');
    expect(within(page).getByRole('heading', { name: incident.id })).toBeInTheDocument();
    expect(within(page).getByText('Needs Review')).toBeInTheDocument();

    fireEvent.change(within(page).getByTestId(`incident-action-comment-${incident.id}`), {
      target: { value: 'Checking the reporter details before proceeding.' },
    });
    fireEvent.click(within(page).getByTestId(`detail-review-${incident.id}`));

    expect(within(page).getByText('On Track')).toBeInTheDocument();
    expect(screen.getByText(`${incident.id} marked as reviewed`, { exact: false })).toBeInTheDocument();
    expect(within(page).getByText('Checking the reporter details before proceeding.')).toBeInTheDocument();
  });

  it('allows a supervisor to reassign an incident from its detail actions', async () => {
    await renderDashboard();
    const incident = INITIAL_INCIDENTS[0];
    const page = () => screen.getByTestId('incident-page');

    fireEvent.click(screen.getByTestId(`view-incident-id-${incident.id}`));
    fireEvent.change(within(page()).getByTestId(`incident-action-comment-${incident.id}`), {
      target: { value: 'Assigning this to the next available technician.' },
    });
    fireEvent.click(within(page()).getByTestId(`detail-reassign-${incident.id}-t3`));

    expect(within(page()).getByTestId(`detail-reassign-${incident.id}-t3`)).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(`${incident.id} reassigned to Sharon M.`, { exact: false })).toBeInTheDocument();
    expect(within(page()).getByText('Assigning this to the next available technician.')).toBeInTheDocument();
  });

  it('allows reassignment, escalation, and priority changes without requiring a comment', async () => {
    await renderDashboard();
    const incident = INITIAL_INCIDENTS[0];
    const page = () => screen.getByTestId('incident-page');

    fireEvent.click(screen.getByTestId(`view-incident-id-${incident.id}`));

    fireEvent.click(within(page()).getByTestId(`detail-reassign-${incident.id}-t3`));
    expect(within(page()).getByTestId(`detail-reassign-${incident.id}-t3`))
      .toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(within(page()).getByTestId(`detail-escalate-${incident.id}`));
    expect(within(page()).getByText('Breached')).toBeInTheDocument();

    fireEvent.change(within(page()).getByTestId(`detail-priority-${incident.id}`), {
      target: { value: 'High' },
    });
    expect(within(page()).getByTestId(`detail-priority-${incident.id}`)).toHaveValue('High');
    expect(within(page()).getAllByText('No additional comment provided.')).toHaveLength(3);
  });

  it('opens recent ticket details and assigns it to a technician from the summary', async () => {
    const ticketId = RECENT_TICKETS[0].id;
    await renderDashboard(`/dashboard/tickets/${ticketId}`);
    const page = () => screen.getByTestId('recent-ticket-page');

    expect(within(page()).getByRole('heading', { name: ticketId })).toBeInTheDocument();
    expect(within(page()).getByText(RECENT_TICKETS[0].reportedBy)).toBeInTheDocument();
    expect(within(page()).getByText(RECENT_TICKETS[0].description)).toBeInTheDocument();
    expect(within(page()).getByRole('heading', { name: 'Actions' })).toBeInTheDocument();
    expect(within(page()).getByTestId(`detail-escalate-ticket-${ticketId}`)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.change(within(page()).getByTestId(`ticket-action-comment-${ticketId}`), {
      target: { value: 'Assigning this to the technician covering the library.' },
    });
    fireEvent.click(within(page()).getByTestId(`detail-assign-ticket-${ticketId}-t2`));

    expect(screen.getByText(`${ticketId} assigned to Grace K.`, { exact: false })).toBeInTheDocument();
    expect(within(page()).getByTestId(`detail-assign-ticket-${ticketId}-t2`)).toHaveAttribute('aria-pressed', 'true');
    expect(within(page()).getByText('Assigning this to the technician covering the library.')).toBeInTheDocument();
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

    const page = screen.getByTestId('recent-ticket-page');
    expect(within(page).getByRole('heading', { name: ticketId })).toBeInTheDocument();
    expect(within(page).getByText(RECENT_TICKETS[0].reportedBy)).toBeInTheDocument();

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

    it('records a transfer and a reassignment in the ticket history', async () => {
      await renderDashboard();
      const incident = INITIAL_INCIDENTS[0];
      fireEvent.click(screen.getByTestId(`actions-${incident.id}`));

      fireEvent.change(screen.getByTestId(`incident-action-comment-${incident.id}`), {
        target: { value: 'Covering the evening shift.' },
      });
      fireEvent.click(screen.getByTestId(`detail-reassign-${incident.id}-t3`));

      fireEvent.click(screen.getByTestId(`detail-transfer-${incident.id}`));
      const dialog = screen.getByRole('dialog');
      await within(dialog).findByRole('option', { name: 'Security' });
      fireEvent.change(within(dialog).getByTestId('transfer-department'), { target: { value: 'Security' } });
      fireEvent.change(within(dialog).getByTestId('transfer-reason'), {
        target: { value: 'This is a physical access issue.' },
      });
      fireEvent.click(within(dialog).getByTestId('transfer-confirm'));

      expect(screen.getByTestId('transfer-notice')).toHaveTextContent(
        `From ICT, ${NO_CAMPUS} to Security, ${NO_CAMPUS}`
      );
      expect(screen.getByTestId('transfer-notice')).toHaveTextContent(
        'Reason: This is a physical access issue.'
      );
      const history = screen.getByTestId('movement-history');
      expect(history).toHaveTextContent('Reassigned · Daniel O. → Sharon M.');
      expect(history).toHaveTextContent('Reason: This is a physical access issue.');
      expect(history).toHaveTextContent(`Transferred · ICT, ${NO_CAMPUS} → Security, ${NO_CAMPUS}`);
      expect(JSON.parse(window.localStorage.getItem('ismp.ticket-movements')!)).toHaveLength(2);
    });

    it('lists every movement on the Ticket Movements page and filters by type', async () => {
      await renderDashboard();
      const incident = INITIAL_INCIDENTS[0];
      fireEvent.click(screen.getByTestId(`actions-${incident.id}`));
      fireEvent.click(screen.getByTestId(`detail-reassign-${incident.id}-t3`));
      cleanup();

      render(
        <MemoryRouter>
          <TicketMovements />
        </MemoryRouter>,
      );
      expect(screen.getByTestId(`movement-row-${incident.id}`)).toHaveTextContent('Sharon M.');

      fireEvent.change(screen.getByTestId('movement-filter'), { target: { value: 'transfer' } });
      expect(screen.getByText('No tickets have been transferred or reassigned yet.')).toBeInTheDocument();
    });
  });

});