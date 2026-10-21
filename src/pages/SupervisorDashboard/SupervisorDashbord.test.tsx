import { render, screen, fireEvent, within, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, afterEach } from 'vitest';
import { SupervisorDashboard } from './supervisorDashboard';
import { INITIAL_INCIDENTS, RECENT_TICKETS } from '../../data/mockData';

afterEach(cleanup);

const renderDashboard = () =>
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <SupervisorDashboard />
    </MemoryRouter>,
  );

describe('Supervisor Dashboard - Tier 2 Functionality', () => {
  
  // Test 1: Reassigning a technician
  it('allows the supervisor to reassign a ticket', () => {
    renderDashboard();
    const firstId = INITIAL_INCIDENTS[0].id;
    const assigneeCell = () =>
      within(screen.getByTestId(`incident-row-${firstId}`)).getAllByRole('cell')[6];

    expect(assigneeCell()).toHaveTextContent('Daniel O.');
    
    // Reassign lives in the row actions menu
    fireEvent.click(screen.getByTestId(`actions-${firstId}`));
    fireEvent.click(screen.getByTestId(`reassign-${firstId}`));
    fireEvent.click(screen.getByTestId(`reassign-${firstId}-t3`));

    // Verify the state updated
    expect(assigneeCell()).toHaveTextContent('Sharon M.');
    
    // Verify toast appeared
    expect(screen.getByText(/reassigned to Sharon M./i)).toBeInTheDocument();
  });

  // Test 2: Changing Priority
  it('allows the supervisor to change priority levels', () => {
    renderDashboard();
    const firstId = INITIAL_INCIDENTS[0].id;
    
    // Open menu and click "Set High"
    fireEvent.click(screen.getByTestId(`actions-${firstId}`));
    fireEvent.click(screen.getByTestId(`change-priority-${firstId}-High`));

    // Verify the priority badge updated
    const row = screen.getByTestId(`incident-row-${firstId}`);
    expect(within(row).getByText('High')).toBeInTheDocument();
  });

  // Test 3: Approving Expenditure
  it('allows the supervisor to approve minor expenditures', () => {
    renderDashboard();
    const firstId = INITIAL_INCIDENTS[0].id;
    
    fireEvent.click(screen.getByTestId(`actions-${firstId}`));
    fireEvent.click(screen.getByTestId(`approve-expenditure-${firstId}`));

    expect(screen.getByText(/Expenditure approved for/i)).toBeInTheDocument();
  });

  // Test 4: Escalating SLA Breach
  it('allows the supervisor to escalate an SLA breach', () => {
    renderDashboard();
    const firstId = INITIAL_INCIDENTS[0].id;
    
    fireEvent.click(screen.getByTestId(`actions-${firstId}`));
    fireEvent.click(screen.getByTestId(`escalate-ticket-${firstId}`));

    // Verify SLA badge changed to Breached
    const row = screen.getByTestId(`incident-row-${firstId}`);
    expect(within(row).getByText('Breached')).toBeInTheDocument();
    expect(screen.getByText(/escalated to Tier 3/i)).toBeInTheDocument();
  });
  // Test 5: Viewing incident details
  it('opens the incident detail view from the actions menu', () => {
    renderDashboard();
    const firstId = INITIAL_INCIDENTS[0].id;

    fireEvent.click(screen.getByTestId(`actions-${firstId}`));
    fireEvent.click(screen.getByTestId(`view-incident-${firstId}`));

    const modal = screen.getByTestId('incident-modal');
    expect(within(modal).getByRole('heading', { name: firstId })).toBeInTheDocument();
    expect(within(modal).getByText(INITIAL_INCIDENTS[0].title)).toBeInTheDocument();

    fireEvent.click(within(modal).getByLabelText('Close'));
    expect(screen.queryByTestId('incident-modal')).not.toBeInTheDocument();
  });

  it('opens incident details from the ticket and supports review from the detail actions', () => {
    renderDashboard();
    const incident = INITIAL_INCIDENTS.find((item) => item.sla === 'Needs Review')!;

    fireEvent.click(screen.getByTestId(`view-incident-title-${incident.id}`));

    const modal = screen.getByTestId('incident-modal');
    expect(within(modal).getByRole('heading', { name: incident.id })).toBeInTheDocument();
    expect(within(modal).getByText('Needs Review')).toBeInTheDocument();

    fireEvent.click(within(modal).getByTestId(`incident-detail-actions-${incident.id}`));
    fireEvent.click(within(modal).getByTestId(`detail-review-${incident.id}`));

    expect(within(screen.getByTestId(`incident-row-${incident.id}`)).getByText('On Track')).toBeInTheDocument();
    expect(screen.getByText(`${incident.id} marked as reviewed`, { exact: false })).toBeInTheDocument();
  });

  it('allows a supervisor to reassign an incident from its detail actions', () => {
    renderDashboard();
    const incident = INITIAL_INCIDENTS[0];
    const modal = () => screen.getByTestId('incident-modal');

    fireEvent.click(screen.getByTestId(`view-incident-id-${incident.id}`));
    fireEvent.click(within(modal()).getByTestId(`incident-detail-actions-${incident.id}`));
    fireEvent.click(within(modal()).getByTestId(`detail-reassign-${incident.id}`));
    fireEvent.click(within(modal()).getByTestId(`detail-reassign-${incident.id}-t3`));

    expect(within(modal()).getByText('Sharon M.')).toBeInTheDocument();
    expect(screen.getByText(`${incident.id} reassigned to Sharon M.`, { exact: false })).toBeInTheDocument();
  });

  // Test 6: Assigning a recent ticket
  it('assigns a recent ticket from the row actions menu', () => {
    renderDashboard();
    const ticketId = RECENT_TICKETS[0].id;

    fireEvent.click(screen.getByTestId(`ticket-actions-${ticketId}`));
    fireEvent.click(screen.getByTestId(`assign-ticket-${ticketId}`));
    fireEvent.click(screen.getByTestId(`assign-ticket-${ticketId}-t2`));

    expect(screen.getByText(`${ticketId} assigned to Grace K.`, { exact: false })).toBeInTheDocument();
  });

  // Test 7: Changing a recent ticket priority level
  it('changes a recent ticket priority level from the row actions menu', () => {
    renderDashboard();
    const ticketId = RECENT_TICKETS[0].id;

    fireEvent.click(screen.getByTestId(`ticket-actions-${ticketId}`));
    fireEvent.click(screen.getByTestId(`ticket-change-priority-${ticketId}`));
    fireEvent.click(screen.getByTestId(`ticket-priority-${ticketId}-Critical`));

    expect(screen.getByTestId(`recent-priority-${ticketId}`)).toHaveTextContent('Critical');
    expect(screen.getByText(`${ticketId} priority set to Critical`, { exact: false })).toBeInTheDocument();
  });

  // Test 8: Escalating a recent ticket
  it('escalates a recent ticket from the row actions menu', () => {
    renderDashboard();
    const ticketId = RECENT_TICKETS[0].id;

    fireEvent.click(screen.getByTestId(`ticket-actions-${ticketId}`));
    fireEvent.click(screen.getByTestId(`ticket-escalate-${ticketId}`));

    const row = screen.getByTestId(`recent-row-${ticketId}`);
    expect(within(row).getByText('Escalated')).toBeInTheDocument();
    expect(screen.getByText(`${ticketId} escalated to Tier 3`, { exact: false })).toBeInTheDocument();
  });

  // Test 9: Viewing recent ticket details
  it('opens the recent ticket detail view from the row actions menu', () => {
    renderDashboard();
    const ticketId = RECENT_TICKETS[0].id;

    fireEvent.click(screen.getByTestId(`ticket-actions-${ticketId}`));
    fireEvent.click(screen.getByTestId(`view-ticket-${ticketId}`));

    const modal = screen.getByTestId('ticket-modal');
    expect(within(modal).getByRole('heading', { name: ticketId })).toBeInTheDocument();
    expect(within(modal).getByText(RECENT_TICKETS[0].reportedBy)).toBeInTheDocument();

    fireEvent.click(within(modal).getByLabelText('Close'));
    expect(screen.queryByTestId('ticket-modal')).not.toBeInTheDocument();
  });


  // Sidebar navigation: every item points at its own route
  it('navigates to the page linked from a sidebar item', async () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route path="/dashboard" element={<SupervisorDashboard />} />
          <Route path="/incidents" element={<h1>Incident Queue page</h1>} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByTestId('nav-incidents'));

    expect(await screen.findByRole('heading', { name: 'Incident Queue page' })).toBeInTheDocument();
  });

  it('marks the sidebar item matching the current route as active', () => {
    renderDashboard();

    expect(screen.getByTestId('nav-dashboard')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('nav-incidents')).not.toHaveAttribute('aria-current');
    expect(screen.getByTestId('nav-incidents')).toHaveAttribute('href', '/incidents');
  });

});
