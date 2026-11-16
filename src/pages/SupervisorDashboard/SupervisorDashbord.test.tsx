import { render, screen, fireEvent, within, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { apiClient } from '../../api/client';
import { SupervisorDashboard } from './supervisorDashboard';
import { clearTicketMovements } from '../../utils/ticketMovements';
import { TicketMovements } from '../TicketMovements/TicketMovements';
import { SlaEscalations } from '../SlaEscalations/SlaEscalations';
import {
  DEFAULT_CAMPUS,
  INITIAL_INCIDENTS,
  RECENT_TICKETS,
} from '../../data/mockData';
import { RoleProvider } from '../../test/RoleProvider';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

beforeEach(() => {
  vi.spyOn(apiClient, 'get').mockRejectedValue(new Error('not mocked in this test'));
});

const renderDashboard = (path = '/dashboard') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <RoleProvider role="Department Supervisor">
        <Routes>
          <Route path="/dashboard" element={<SupervisorDashboard />} />
          <Route path="/incidents/:incidentId" element={<SupervisorDashboard />} />
          <Route path="/dashboard/tickets/:ticketId" element={<SupervisorDashboard />} />
          <Route path="/sla-escalations" element={<SlaEscalations />} />
        </Routes>
      </RoleProvider>
    </MemoryRouter>,
  );

describe('Supervisor Dashboard - Tier 2 Functionality', () => {

  it('does not offer fake officers when no real officer list is configured', () => {
    renderDashboard();

    fireEvent.click(screen.getByRole('button', { name: 'Assign Technician' }));

    const dialog = screen.getByRole('dialog', { name: 'Assign an unassigned incident' });
    expect(dialog).toHaveTextContent('No campus action officers are configured yet.');
    expect(within(dialog).queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('navigates to the escalation page and displays escalated incidents in a card', () => {
    renderDashboard();

    fireEvent.click(screen.getByRole('button', { name: 'SLA Escalation Queue' }));

    const incident = INITIAL_INCIDENTS.find((item) => item.escalated)!;
    const row = screen.getByTestId(`escalation-row-${incident.id}`);

    expect(screen.getByRole('heading', { name: 'SLA Escalation Queue' })).toBeInTheDocument();
    expect(within(row).getByText(incident.id)).toBeInTheDocument();
    expect(within(row).getByText(incident.description!)).toBeInTheDocument();
    expect(within(row).getByText(incident.resolutionTarget!)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('does not offer assignment controls until real officers are available', () => {
    renderDashboard();

    fireEvent.click(screen.getByRole('button', { name: 'Assign Technician' }));

    const dialog = screen.getByRole('dialog', { name: 'Assign an unassigned incident' });
    expect(dialog).toHaveTextContent('No campus action officers are configured yet.');
    expect(within(dialog).queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('shows incidents as unassigned when no real officers are configured', () => {
    renderDashboard();
    const firstId = INITIAL_INCIDENTS[0].id;

    expect(within(screen.getByTestId(`incident-row-${firstId}`)).getAllByRole('cell')[6])
      .toHaveTextContent('Unassigned');

    fireEvent.click(screen.getByTestId(`actions-${firstId}`));
    const page = screen.getByTestId('incident-page');
    expect(page).toHaveTextContent('No campus action officers are configured yet.');
    expect(within(page).queryByTestId(new RegExp(`detail-reassign-${firstId}-`)))
      .not.toBeInTheDocument();
  });

  it('allows the supervisor to change priority levels', () => {
 renderDashboard();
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

  it('allows the supervisor to approve minor expenditures', () => {
 renderDashboard();
 const firstId = INITIAL_INCIDENTS[0].id;

 fireEvent.click(screen.getByTestId(`actions-${firstId}`));
 fireEvent.change(screen.getByTestId(`incident-action-comment-${firstId}`), {
   target: { value: 'The requested replacement is approved.' },
 });
 fireEvent.click(screen.getByTestId(`detail-approve-expenditure-${firstId}`));
 expect(screen.getByText(/Expenditure approved for/i)).toBeInTheDocument();
  });

  it('allows the supervisor to escalate an SLA breach', () => {
 renderDashboard();
 const firstId = INITIAL_INCIDENTS[0].id;

 fireEvent.click(screen.getByTestId(`actions-${firstId}`));
 fireEvent.change(screen.getByTestId(`incident-action-comment-${firstId}`), {
   target: { value: 'The incident is at risk of breaching its SLA.' },
 });
 fireEvent.click(screen.getByTestId(`detail-escalate-${firstId}`));

 expect(within(screen.getByTestId('incident-page')).getByText('Breached')).toBeInTheDocument();
 expect(screen.getByText(/escalated to Tier 3/i)).toBeInTheDocument();
  });

  it('opens the incident detail page and shows its available actions from the table Open button', () => {
 renderDashboard();
 const firstId = INITIAL_INCIDENTS[0].id;

 fireEvent.click(screen.getByTestId(`actions-${firstId}`));

 const page = screen.getByTestId('incident-page');
 expect(within(page).getByRole('heading', { name: firstId })).toBeInTheDocument();
 expect(within(page).getByText(INITIAL_INCIDENTS[0].title)).toBeInTheDocument();
 expect(within(page).getByTestId(`detail-escalate-${firstId}`)).toBeInTheDocument();
 expect(page).toHaveTextContent('No campus action officers are configured yet.');
 expect(within(page).queryByTestId(new RegExp(`detail-reassign-${firstId}-`)))
   .not.toBeInTheDocument();
 expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

 fireEvent.click(screen.getByRole('button', { name: 'Back to incidents' }));
 expect(screen.getByTestId(`incident-row-${firstId}`)).toBeInTheDocument();
  });

  it('opens incident details from the ticket and supports review from the detail actions', () => {
    renderDashboard();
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

  it('keeps other incident detail actions available without officer data', () => {
    renderDashboard();
    const incident = INITIAL_INCIDENTS[0];
    const page = () => screen.getByTestId('incident-page');

    fireEvent.click(screen.getByTestId(`view-incident-id-${incident.id}`));

    expect(within(page()).getByTestId(`detail-priority-${incident.id}`)).toBeInTheDocument();
    expect(within(page()).getByTestId(`detail-transfer-${incident.id}`)).toBeInTheDocument();
    expect(page()).toHaveTextContent('No campus action officers are configured yet.');
  });

  it('allows escalation and priority changes without requiring a comment', () => {
    renderDashboard();
    const incident = INITIAL_INCIDENTS[0];
    const page = () => screen.getByTestId('incident-page');

    fireEvent.click(screen.getByTestId(`view-incident-id-${incident.id}`));

    fireEvent.click(within(page()).getByTestId(`detail-escalate-${incident.id}`));
    expect(within(page()).getByText('Breached')).toBeInTheDocument();

    fireEvent.change(within(page()).getByTestId(`detail-priority-${incident.id}`), {
      target: { value: 'High' },
    });
    expect(within(page()).getByTestId(`detail-priority-${incident.id}`)).toHaveValue('High');
    expect(within(page()).getAllByText('No additional comment provided.')).toHaveLength(2);
  });

  it('opens recent ticket details and shows the no-officer assignment state', () => {
    renderDashboard();
    const ticketId = RECENT_TICKETS[0].id;
    const page = () => screen.getByTestId('recent-ticket-page');

    fireEvent.click(screen.getByTestId(`ticket-actions-${ticketId}`));
    expect(within(page()).getByRole('heading', { name: ticketId })).toBeInTheDocument();
    expect(within(page()).getByText(RECENT_TICKETS[0].reportedBy)).toBeInTheDocument();
    expect(within(page()).getByText(RECENT_TICKETS[0].description)).toBeInTheDocument();
    expect(within(page()).getByRole('heading', { name: 'Actions' })).toBeInTheDocument();
    expect(within(page()).getByTestId(`detail-escalate-ticket-${ticketId}`)).toBeInTheDocument();
    expect(page()).toHaveTextContent('No campus action officers are configured yet.');
    expect(within(page()).queryByTestId(new RegExp(`detail-assign-ticket-${ticketId}-`)))
      .not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('changes a recent ticket priority from its summary', () => {
    renderDashboard();
    const ticketId = RECENT_TICKETS[0].id;

    fireEvent.click(screen.getByTestId(`ticket-actions-${ticketId}`));
    fireEvent.change(screen.getByTestId(`ticket-action-comment-${ticketId}`), {
      target: { value: 'Raised because multiple classes are affected.' },
    });
    fireEvent.change(screen.getByTestId(`detail-ticket-priority-${ticketId}`), {
      target: { value: 'Critical' },
    });

    expect(within(screen.getByTestId('recent-ticket-page')).getByTestId(`detail-ticket-priority-${ticketId}`)).toHaveValue('Critical');
    expect(screen.getByText(`${ticketId} priority set to Critical`, { exact: false })).toBeInTheDocument();
  });

  it('escalates a recent ticket from its summary', () => {
    renderDashboard();
    const ticketId = RECENT_TICKETS[0].id;

    fireEvent.click(screen.getByTestId(`ticket-actions-${ticketId}`));
    fireEvent.change(screen.getByTestId(`ticket-action-comment-${ticketId}`), {
      target: { value: 'Escalating because the outage is ongoing.' },
    });
    fireEvent.click(screen.getByTestId(`detail-escalate-ticket-${ticketId}`));

    expect(within(screen.getByTestId('recent-ticket-page')).getByTestId(`ticket-escalation-tier-${ticketId}`))
      .toHaveTextContent('Tier 3');
    expect(screen.getByText(`${ticketId} escalated to Tier 3`, { exact: false })).toBeInTheDocument();
    expect(within(screen.getByTestId('recent-ticket-page')).getByText('Escalating because the outage is ongoing.')).toBeInTheDocument();
  });

  it('returns to the dashboard from the recent ticket detail page', () => {
    renderDashboard();
    const ticketId = RECENT_TICKETS[0].id;

    fireEvent.click(screen.getByTestId(`ticket-actions-${ticketId}`));

    const page = screen.getByTestId('recent-ticket-page');
    expect(within(page).getByRole('heading', { name: ticketId })).toBeInTheDocument();
    expect(within(page).getByText(RECENT_TICKETS[0].reportedBy)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Back to dashboard' }));
    expect(screen.getByTestId(`recent-row-${ticketId}`)).toBeInTheDocument();
  });


  describe('transferring a ticket', () => {
    const openTransfer = () => {
      renderDashboard();
      const incident = INITIAL_INCIDENTS[0];
      fireEvent.click(screen.getByTestId(`actions-${incident.id}`));
      fireEvent.click(screen.getByTestId(`detail-transfer-${incident.id}`));
      return { incident, dialog: screen.getByRole('dialog', { name: `Transfer ${incident.id}` }) };
    };

    it('blocks a transfer to the same place or without a reason', () => {
      const { dialog } = openTransfer();

      fireEvent.click(within(dialog).getByTestId('transfer-confirm'));
      expect(within(dialog).getByText('Pick a different department.')).toBeInTheDocument();
      expect(within(dialog).getByText(/at least 10 characters/i)).toBeInTheDocument();
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('moves the incident, clears the assignee and logs the reason', () => {
      const { incident, dialog } = openTransfer();

      fireEvent.change(within(dialog).getByTestId('transfer-department'), { target: { value: 'Security' } });
      fireEvent.change(within(dialog).getByTestId('transfer-reason'), {
        target: { value: 'This is a physical access issue.' },
      });
      fireEvent.click(within(dialog).getByTestId('transfer-confirm'));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByTestId('incident-page')).toHaveTextContent('Security');
      expect(screen.getByTestId('incident-page')).toHaveTextContent(DEFAULT_CAMPUS);
      expect(screen.getByTestId('incident-page')).toHaveTextContent('This is a physical access issue.');
      expect(document.querySelector('.gh-toast-container')).toHaveTextContent(
        `${incident.id} transferred to Security, ${DEFAULT_CAMPUS}`
      );
    });

    it('closes without changes on Escape', () => {
      openTransfer();
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  describe('tracking moved tickets', () => {
    beforeEach(clearTicketMovements);

    it('records a transfer in the ticket history without an officer assignment', () => {
      renderDashboard();
      const incident = INITIAL_INCIDENTS[0];
      fireEvent.click(screen.getByTestId(`actions-${incident.id}`));

      fireEvent.click(screen.getByTestId(`detail-transfer-${incident.id}`));
      const dialog = screen.getByRole('dialog');
      fireEvent.change(within(dialog).getByTestId('transfer-department'), { target: { value: 'Security' } });
      fireEvent.change(within(dialog).getByTestId('transfer-reason'), {
        target: { value: 'This is a physical access issue.' },
      });
      fireEvent.click(within(dialog).getByTestId('transfer-confirm'));

      expect(screen.getByTestId('transfer-notice')).toHaveTextContent(
        `From ICT, ${DEFAULT_CAMPUS} to Security, ${DEFAULT_CAMPUS}`
      );
      expect(screen.getByTestId('transfer-notice')).toHaveTextContent(
        'Reason: This is a physical access issue.'
      );
      const history = screen.getByTestId('movement-history');
      expect(history).not.toHaveTextContent('Reassigned');
      expect(history).toHaveTextContent('Reason: This is a physical access issue.');
      expect(history).toHaveTextContent(`Transferred · ICT, ${DEFAULT_CAMPUS} → Security, ${DEFAULT_CAMPUS}`);
      expect(JSON.parse(window.localStorage.getItem('ismp.ticket-movements')!)).toHaveLength(1);
    });

    it('lists every movement on the Ticket Movements page and filters by type', () => {
      renderDashboard();
      const incident = INITIAL_INCIDENTS[0];
      fireEvent.click(screen.getByTestId(`actions-${incident.id}`));
      fireEvent.click(screen.getByTestId(`detail-transfer-${incident.id}`));
      const dialog = screen.getByRole('dialog');
      fireEvent.change(within(dialog).getByTestId('transfer-department'), { target: { value: 'Security' } });
      fireEvent.change(within(dialog).getByTestId('transfer-reason'), {
        target: { value: 'This is a physical access issue.' },
      });
      fireEvent.click(within(dialog).getByTestId('transfer-confirm'));
      cleanup();

      render(
        <MemoryRouter>
          <TicketMovements />
        </MemoryRouter>,
      );
      expect(screen.getByTestId(`movement-row-${incident.id}`)).toHaveTextContent('Transferred');

      fireEvent.change(screen.getByTestId('movement-filter'), { target: { value: 'transfer' } });
      expect(screen.getByTestId(`movement-row-${incident.id}`)).toBeInTheDocument();

      fireEvent.change(screen.getByTestId('movement-filter'), { target: { value: 'reassign' } });
      expect(screen.getByText('No tickets have been transferred or reassigned yet.')).toBeInTheDocument();
    });
  });

});
