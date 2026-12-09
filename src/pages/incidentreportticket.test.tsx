import {
  render,
  screen,
  cleanup,
  fireEvent,
  waitFor,
  within,
} from '@testing-library/react';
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

function renderTicket(ticketId = 'INC-20261102-0004') {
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

function renderTicketFrom(from: string, ticketId = 'INC-20261102-0004') {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[{ pathname: `/tickets/${ticketId}`, state: { from } }]}>
        <Routes>
          <Route path="/tickets/:ticketId" element={<TicketDetailPage />} />
          <Route path="/requests" element={<p>My requests list</p>} />
          <Route path="/notifications" element={<p>Notifications list</p>} />
        </Routes>
      </MemoryRouter>
    </AppProviders>
  );
}

function detailsCard() {
  const heading = screen.getByRole('heading', { name: 'Ticket details' });
  const card = heading.closest('section');
  if (!card) throw new Error('Ticket details card is missing');
  return card;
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

  test('closes with an X and goes back to where the person came from', () => {
    renderTicketFrom('/notifications');

    fireEvent.click(screen.getByRole('button', { name: 'Close ticket details' }));

    expect(screen.getByText('Notifications list')).toBeInTheDocument();
  });

  test('the X goes to my requests when there is nowhere else to go back to', () => {
    renderTicket();

    fireEvent.click(screen.getByRole('button', { name: 'Close ticket details' }));

    expect(screen.getByText('My requests list')).toBeInTheDocument();
  });

  test('shows the ticket number, title and status pill', () => {
    renderTicket();

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /projector will not power on/i,
      })
    ).toBeInTheDocument();
    expect(screen.getByText('Ticket #')).toBeInTheDocument();
    expect(screen.getByText('INC-20261102-0004')).toBeInTheDocument();
    expect(
      screen.getByText('In progress', { selector: '.tt-pill' })
    ).toHaveClass('tt-pill--progress');
  });

  test('renders the five tracking stages and announces the current one', () => {
    renderTicket();

    for (const label of [
      'Reported',
      'In progress',
      'On hold',
      'Resolved',
      'Closed',
    ]) {
      expect(
        screen.getByText(label, { selector: '.tt-step-label' })
      ).toBeInTheDocument();
    }

    expect(screen.getByText('Current stage: In progress')).toBeInTheDocument();
    expect(
      screen.getByText('In progress', { selector: '.tt-step-label' }).closest('li')
    ).toHaveAttribute('aria-current', 'step');
  });

  test('marks reached steps blue and the current step gold', () => {
    renderTicket();

    const steps = document.querySelectorAll('.tt-step');
    expect(steps).toHaveLength(5);
    expect(steps[0]).toHaveClass('tt-step--done');
    expect(steps[1]).toHaveClass('tt-step--current');
    expect(steps[1].querySelector('.tt-dot')).toHaveClass('tt-dot--current');
    expect(steps[2]).toHaveClass('tt-step--todo');
    expect(steps[3]).toHaveClass('tt-step--todo');
    expect(steps[4]).toHaveClass('tt-step--todo');

    const fill = document.querySelector<HTMLElement>('.tt-rail-fill');
    expect(Number.parseFloat(fill?.style.width ?? '')).toBeCloseTo(25, 1);
  });

  test('shows an on-hold ticket as held with a pause marker', () => {
    const onHoldTicket: Ticket = { ...SUBMITTED_TICKET, status: 'On Hold' };
    seedTickets([onHoldTicket]);

    renderTicket(onHoldTicket.id);

    expect(screen.getByText('Current stage: On hold')).toBeInTheDocument();
    expect(screen.getByText('On hold', { selector: '.tt-pill' })).toHaveClass(
      'tt-pill--hold'
    );
    const current = document.querySelector('.tt-dot--current');
    expect(current?.querySelector('path')).toHaveAttribute('d', 'M9 6v12M15 6v12');
  });

  test('shows a resolved ticket as complete with a check mark', () => {
    const resolvedTicket: Ticket = { ...SUBMITTED_TICKET, status: 'Resolved' };
    seedTickets([resolvedTicket]);

    renderTicket(resolvedTicket.id);

    expect(screen.getByText('Current stage: Resolved')).toBeInTheDocument();
    const pill = screen.getByText('Resolved', { selector: '.tt-pill' });
    expect(pill.querySelector('svg')).not.toBeNull();
    expect(document.querySelectorAll('.tt-dot--done')).toHaveLength(3);
  });

  test('shows a closed ticket with every step complete', () => {
    const closedTicket: Ticket = {
      ...SUBMITTED_TICKET,
      status: 'Resolved',
      rawStatus: 'CLOSED',
    };
    seedTickets([closedTicket]);

    renderTicket(closedTicket.id);

    expect(screen.getByText('Current stage: Closed')).toBeInTheDocument();
    expect(screen.getByText('Closed', { selector: '.tt-pill' })).toHaveClass(
      'tt-pill--progress'
    );
    expect(document.querySelectorAll('.tt-dot--done')).toHaveLength(4);
  });

  test('shows every detail that was submitted on the form', () => {
    renderTicket();

    const card = within(detailsCard());
    expect(card.getByText('ICT / Technology')).toBeInTheDocument();
    expect(card.getByText('Classroom Tech / A/V')).toBeInTheDocument();
    expect(card.getByText('GreenHill Main Campus')).toBeInTheDocument();
    expect(card.getByText('Classroom 2A')).toBeInTheDocument();
    expect(card.getByText('Incident')).toBeInTheDocument();
    expect(
      screen.getByText(
        'The ceiling-mounted projector in Classroom 2A does not switch on at all.'
      )
    ).toBeInTheDocument();
  });

  test('shows the service category name and required-by date', () => {
    seedTickets([SUBMITTED_SERVICE_TICKET]);
    renderTicket(SUBMITTED_SERVICE_TICKET.id);

    const card = detailsCard();
    expect(within(card).getByText('Access Control')).toBeInTheDocument();
    expect(within(card).getByText('Service request')).toBeInTheDocument();
    expect(card).toHaveTextContent('Required by');

    const categoryRow = within(card).getByText('Category').closest('.tt-row');
    expect(categoryRow).toHaveTextContent('Access Control');
    expect(categoryRow?.textContent).not.toContain('35');
  });

  test('lists the attachments submitted with the report', () => {
    renderTicket();

    expect(
      screen.getByRole('heading', { name: 'Attachments (1)' })
    ).toBeInTheDocument();
    expect(screen.getByText('projector-light.jpg')).toBeInTheDocument();
    expect(screen.getByText('180 KB · image/jpeg')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Attachments' }));
    expect(screen.getByRole('heading', { name: 'Attachments' })).toBeInTheDocument();
    expect(screen.getByText('projector-light.jpg')).toBeInTheDocument();
  });

  test('does not invent an assignee when the ticket records none', () => {
    renderTicket();

    const card = screen
      .getByRole('heading', { name: 'Assigned to' })
      .closest('section');
    expect(card).not.toBeNull();
    expect(within(card as HTMLElement).getByText('Not yet assigned')).toBeInTheDocument();
    expect(screen.queryByText('Daniel Mensah')).toBeNull();
    expect(screen.queryByText('IT Support Officer')).toBeNull();
  });

  test('shows the officer assigned to work on the ticket', () => {
    seedTickets([
      {
        ...SUBMITTED_TICKET,
        assignee: {
          name: 'Daniel Mensah',
          role: 'IT Support Officer',
          team: 'ICT',
        },
      },
    ]);

    renderTicket();

    const card = screen
      .getByRole('heading', { name: 'Assigned to' })
      .closest('section');
    expect(card).not.toBeNull();
    expect(within(card as HTMLElement).getByText('Daniel Mensah')).toBeInTheDocument();
    expect(
      within(card as HTMLElement).getByText('IT Support Officer')
    ).toBeInTheDocument();
    expect(within(card as HTMLElement).getByText('ICT')).toBeInTheDocument();
    expect(within(card as HTMLElement).getByText('DM')).toBeInTheDocument();
  });

  test('hides the actions this page has no API for', () => {
    renderTicket();

    expect(screen.queryByRole('button', { name: 'Message' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add attachment' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'View all' })).toBeNull();
  });

  test('shows supervisor action reasons and lets the submitter send feedback', async () => {
    addTicketCommunication({
      ticketId: 'INC-20261102-0004',
      author: 'Supervisor',
      type: 'action',
      action: 'Escalated',
      message: 'Escalated because the repair is taking longer than expected.',
    });

    renderTicket();

    expect(
      screen.getByText('Escalated because the repair is taking longer than expected.')
    ).toBeInTheDocument();

    const field = screen.getByTestId('ticket-feedback-message');
    fireEvent.change(field, {
      target: { value: 'Thank you for the update. Please share an ETA.' },
    });
    fireEvent.click(screen.getByTestId('ticket-feedback-submit'));

    await waitFor(() => expect(field).toHaveValue(''));
    expect(
      screen.getAllByText('Thank you for the update. Please share an ETA.').length
    ).toBeGreaterThan(0);
  });

  test('renders the feedback button with the navy brand style', () => {
    renderTicket();

    const button = screen.getByRole('button', { name: 'Send feedback' });

    expect(button).toHaveClass('ticket-feedback__submit');
    expect(button).not.toHaveClass('btn-primary');
    expect(button).toHaveClass('btn');
  });

  test('disables the feedback button until a message is typed', () => {
    renderTicket();

    const button = screen.getByTestId('ticket-feedback-submit');
    const field = screen.getByTestId('ticket-feedback-message');

    expect(button).toBeDisabled();
    expect(field).toHaveValue('');

    fireEvent.change(field, { target: { value: 'Any update?' } });
    expect(button).toBeEnabled();

    fireEvent.change(field, { target: { value: '   ' } });
    expect(button).toBeDisabled();
  });

  test('uses the shared GreenHill page header', () => {
    renderTicket();

    const header = screen.getByTestId('page-header');
    expect(header).toHaveTextContent('Your ticket');
    expect(header).not.toHaveTextContent('GreenHill Schools');
    expect(
      screen.queryByRole('link', { name: 'GreenHill ISMP home' })
    ).not.toBeInTheDocument();
  });

  test('shows an empty state when the ticket cannot be found', () => {
    renderTicket('INC-9999');

    expect(
      screen.getByRole('heading', { name: 'Ticket not found' })
    ).toBeInTheDocument();
    expect(screen.getByText(/INC-9999/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View my requests' })).toBeInTheDocument();
  });
});