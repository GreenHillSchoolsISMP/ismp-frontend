import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppProviders } from '../context/AppProviders';
import type { Ticket } from '../context/AppDataContext';
import {
  seedTickets,
  SUBMITTED_SERVICE_TICKET,
  SUBMITTED_TICKET,
} from '../test/ticketFixtures';
import { addTicketCommunication } from '../utils/ticketCommunications';
import TicketDetailPage from './incidentreportticket';

function renderTicket(ticketId = 'INC-1001') {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[`/tickets/${ticketId}`]}>
        <Routes>
          <Route path="/tickets/:ticketId" element={<TicketDetailPage />} />
          <Route path="/requests" element={<p>My requests list</p>} />
        </Routes>
      </MemoryRouter>
    </AppProviders>
  );
}

describe('TicketDetailPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    seedTickets();
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  test('shows the ticket title, status and progress', () => {
    renderTicket();

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /projector will not power on/i,
      })
    ).toBeInTheDocument();
    expect(screen.getByText('INC-1001')).toBeInTheDocument();
    expect(screen.getByText('In Progress')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Progress' })
    ).toBeInTheDocument();
    expect(screen.getByText('In progress')).toBeInTheDocument();
    expect(screen.getByText('Resolved')).toBeInTheDocument();
  });

  test('renders the four public tracking stages and announces the current one', () => {
    renderTicket();

    expect(screen.getByText('Reported')).toBeInTheDocument();
    expect(screen.getByText('In progress')).toBeInTheDocument();
    expect(screen.getByText('On hold')).toBeInTheDocument();
    expect(screen.getByText('Resolved')).toBeInTheDocument();
    expect(screen.getByText('Current stage: In progress')).toBeInTheDocument();
    expect(
      screen.getByText('In progress').closest('li')
    ).toHaveAttribute('aria-current', 'step');
  });

  test('styles the in-progress status pill with the brand blue', () => {
    renderTicket();

    expect(
      screen.getByText('In Progress', { selector: '.ticket-status-pill' })
    ).toHaveClass('ticket-status-pill--in-progress');
  });

  test('shows an on-hold ticket as gold with a pause marker', () => {
    const onHoldTicket: Ticket = { ...SUBMITTED_TICKET, status: 'On Hold' };
    seedTickets([onHoldTicket]);

    renderTicket(onHoldTicket.id);

    const pill = screen.getByText('On hold', {
      selector: '.ticket-status-pill',
    });
    expect(pill).toHaveClass('ticket-status-pill--on-hold');
    expect(screen.getByText('Current stage: On hold')).toBeInTheDocument();
    expect(
      screen.getByText('On hold', { selector: '.ticket-step__label' }).closest('li')
    ).toHaveAttribute('aria-current', 'step');
  });

  test('styles a resolved ticket pill with a check mark', () => {
    const resolvedTicket: Ticket = { ...SUBMITTED_TICKET, status: 'Resolved' };
    seedTickets([resolvedTicket]);

    renderTicket(resolvedTicket.id);

    const pill = screen.getByText('Resolved', {
      selector: '.ticket-status-pill',
    });
    expect(pill).toHaveClass('ticket-status-pill--resolved');
    expect(pill.querySelector('svg')).not.toBeNull();
    expect(screen.getByText('Current stage: Resolved')).toBeInTheDocument();
  });

  test('shows every detail that was submitted on the form', () => {
    renderTicket();

    expect(screen.getAllByText('ICT / Technology').length).toBeGreaterThan(0);
    expect(screen.getByText('Classroom Tech / A/V')).toBeInTheDocument();
    expect(screen.getByText('GreenHill Main Campus')).toBeInTheDocument();
    expect(screen.getByText('Classroom 2A')).toBeInTheDocument();
    expect(
      screen.getByText(
        'The ceiling-mounted projector in Classroom 2A does not switch on at all.'
      )
    ).toBeInTheDocument();
  });

  test('shows service category name and required-by date in submitted details', () => {
    seedTickets([SUBMITTED_SERVICE_TICKET]);
    renderTicket(SUBMITTED_SERVICE_TICKET.id);

    const details = screen.getByRole('heading', {
      name: 'Submitted details',
    }).parentElement;
    expect(details).toHaveTextContent('Access Control');
    expect(details).not.toHaveTextContent('35');
    expect(details).toHaveTextContent('Required by');
    expect(details).toHaveTextContent(
      new Date(SUBMITTED_SERVICE_TICKET.requiredBy!).toLocaleDateString(
        undefined,
        { day: 'numeric', month: 'short', year: 'numeric' }
      )
    );
  });

  test('lists the attachments submitted with the report', () => {
    renderTicket();

    expect(
      screen.getByRole('heading', { name: /attachments/i })
    ).toBeInTheDocument();
    expect(screen.getByText('projector-light.jpg')).toBeInTheDocument();
    expect(screen.getByText('180 KB · image/jpeg')).toBeInTheDocument();
  });

  test('shows the officer assigned to work on the ticket', () => {
    renderTicket();

    expect(
      screen.getByRole('heading', { name: 'Assigned to' })
    ).toBeInTheDocument();
    expect(screen.getByText('Daniel Mensah')).toBeInTheDocument();
    expect(screen.getByText('IT Support Officer')).toBeInTheDocument();
    expect(screen.getByText('ICT')).toBeInTheDocument();
  });

  test('shows supervisor action reasons and lets the submitter send feedback', () => {
    addTicketCommunication({
      ticketId: 'INC-1001',
      author: 'Supervisor',
      type: 'action',
      action: 'Escalated',
      message: 'Escalated because the repair is taking longer than expected.',
    });

    renderTicket();

    expect(
      screen.getByText('Escalated because the repair is taking longer than expected.')
    ).toBeInTheDocument();

    fireEvent.change(screen.getByTestId('ticket-feedback-message'), {
      target: { value: 'Thank you for the update. Please share an ETA.' },
    });
    fireEvent.click(screen.getByTestId('ticket-feedback-submit'));

    expect(
      screen.getByText('Thank you for the update. Please share an ETA.')
    ).toBeInTheDocument();
    expect(screen.getByTestId('ticket-feedback-message')).toHaveValue('');
  });

  test('uses the shared GreenHill branded header', () => {
    renderTicket();

    expect(
      screen.queryByRole('link', { name: 'GreenHill ISMP home' })
    ).not.toBeInTheDocument();
    expect(screen.getByText('GreenHill Schools')).toBeInTheDocument();
  });

  test('shows an empty state when the ticket cannot be found', () => {
    renderTicket('INC-9999');

    expect(
      screen.getByRole('heading', { name: 'Ticket not found' })
    ).toBeInTheDocument();
    expect(screen.getByText(/INC-9999/)).toBeInTheDocument();
  });
});
